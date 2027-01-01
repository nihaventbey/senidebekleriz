"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { usePathname, useRouter } from "next/navigation";
import { getTurkeyDayStartMs } from "@/lib/dates/extract-turkish-dates";
import type { SiteDuplicateMatch } from "@/lib/discovery/duplicate-guard";
import { toast } from "@/lib/toast";

export type ImportTargetType = "news" | "event" | "article" | "multi";

export type ImportJobStatus =
  | "queued"
  | "running"
  | "done"
  | "error"
  | "duplicate_blocked";

export type ImportJob = {
  id: string;
  discoveryId: string;
  title: string;
  targetType: ImportTargetType;
  status: ImportJobStatus;
  force?: boolean;
  publish?: boolean;
  createdAt: number;
  updatedAt: number;
  entityId?: string;
  entityType?: "news" | "event" | "article" | "multi";
  slug?: string;
  generatedTitle?: string;
  editUrl?: string;
  extractedCount?: number;
  alreadyImported?: boolean;
  isPublished?: boolean;
  publishedAt?: string | null;
  publicUrl?: string;
  hasCover?: boolean;
  targetDeleted?: boolean;
  source?: "session" | "today_db";
  error?: string;
  duplicate?: SiteDuplicateMatch;
};

export type EnqueueImportInput = {
  discoveryId: string;
  title: string;
  targetType: ImportTargetType;
  force?: boolean;
  publish?: boolean;
};

export type EnqueueImportResult = "enqueued" | "duplicate_job";

type ImportQueueContextValue = {
  jobs: ImportJob[];
  activeCount: number;
  completedRevision: number;
  isRefreshing: boolean;
  refreshStatuses: () => Promise<void>;
  enqueueImport: (input: EnqueueImportInput) => EnqueueImportResult;
  retryJob: (
    jobId: string,
    options?: { force?: boolean; targetType?: ImportTargetType }
  ) => void;
  dismissJob: (jobId: string) => void;
  clearErrors: () => void;
  clearFinished: () => void;
  getJobForDiscovery: (discoveryId: string) => ImportJob | undefined;
};

const STORAGE_KEY = "sdb_admin_import_queue_v1";
const DISMISSED_STORAGE_KEY = "sdb_admin_import_queue_dismissed_v1";
const MAX_CONCURRENCY = 2;
const MAX_STORED_JOBS = 50;
const MAX_DISMISSED_IDS = 200;
const MAX_STATUS_QUERY_IDS = 50;
const POLL_INTERVAL_MS = 4000;
const POLL_MAX_DURATION_MS = 90000;
const REFRESH_THROTTLE_MS = 3000;

const BLOCKING_STATUSES = new Set<ImportJobStatus>(["queued", "running", "done"]);

type ResolvedDiscoveryStatusPayload = {
  status: string;
  entityId?: string;
  entityType?: "news" | "event" | "article";
  slug?: string;
  title?: string;
  editUrl?: string;
  publicUrl?: string;
  isPublished?: boolean;
  publishedAt?: string | null;
  hasCover?: boolean;
  targetDeleted?: boolean;
  updatedAt?: string;
};

function getTurkeyDayKey(): string {
  return String(getTurkeyDayStartMs());
}

function readDismissedIds(): Set<string> {
  if (typeof window === "undefined") return new Set();
  try {
    const raw = window.sessionStorage.getItem(DISMISSED_STORAGE_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw) as { dayKey?: unknown; ids?: unknown };
    if (
      !parsed ||
      typeof parsed !== "object" ||
      parsed.dayKey !== getTurkeyDayKey() ||
      !Array.isArray(parsed.ids)
    ) {
      return new Set();
    }
    return new Set(parsed.ids.filter((id): id is string => typeof id === "string"));
  } catch {
    return new Set();
  }
}

function writeDismissedIds(ids: Set<string>) {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(
      DISMISSED_STORAGE_KEY,
      JSON.stringify({
        dayKey: getTurkeyDayKey(),
        ids: Array.from(ids).slice(-MAX_DISMISSED_IDS),
      })
    );
  } catch {
    // Ignore storage quota or private mode errors
  }
}

function addDismissedId(discoveryId: string) {
  if (!discoveryId) return;
  const current = readDismissedIds();
  if (current.has(discoveryId)) return;
  current.add(discoveryId);
  writeDismissedIds(current);
}

function removeDismissedId(discoveryId: string) {
  if (!discoveryId) return;
  const current = readDismissedIds();
  if (!current.has(discoveryId)) return;
  current.delete(discoveryId);
  writeDismissedIds(current);
}

function mapEntityTypeToTargetType(
  entityType: "news" | "event" | "article" | undefined
): "news" | "event" | "article" {
  if (entityType === "event" || entityType === "article" || entityType === "news") {
    return entityType;
  }
  return "news";
}

export function buildImportEditorUrl(
  editUrl: string,
  targetType: ImportTargetType
): string {
  if (targetType === "multi") return editUrl;
  if (!editUrl) return editUrl;
  if (editUrl.includes("triage=")) return editUrl;
  return editUrl.includes("?") ? `${editUrl}&triage=1` : `${editUrl}?triage=1`;
}

function createJobId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `job_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}

function isValidStoredJob(value: unknown): value is ImportJob {
  if (!value || typeof value !== "object") return false;
  const v = value as Record<string, unknown>;
  return (
    typeof v.id === "string" &&
    typeof v.discoveryId === "string" &&
    typeof v.title === "string" &&
    (v.targetType === "news" ||
      v.targetType === "event" ||
      v.targetType === "article" ||
      v.targetType === "multi") &&
    (v.status === "queued" ||
      v.status === "running" ||
      v.status === "done" ||
      v.status === "error" ||
      v.status === "duplicate_blocked")
  );
}

function readStoredJobs(): ImportJob[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isValidStoredJob).slice(-MAX_STORED_JOBS);
  } catch {
    return [];
  }
}

function writeStoredJobs(jobs: ImportJob[]) {
  if (typeof window === "undefined") return;
  try {
    const sessionJobs = jobs.filter((j) => j.source !== "today_db");
    const active = sessionJobs.filter(
      (j) => j.status === "queued" || j.status === "running"
    );
    const inactive = sessionJobs.filter(
      (j) => j.status !== "queued" && j.status !== "running"
    );
    const keepInactiveCount = Math.max(0, MAX_STORED_JOBS - active.length);
    const trimmed = [...active, ...inactive.slice(-keepInactiveCount)].sort(
      (a, b) => a.createdAt - b.createdAt
    );
    window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(trimmed));
  } catch {
    // Ignore storage quota or private mode errors
  }
}

function rebuildBlockingIds(jobs: ImportJob[]): Set<string> {
  const next = new Set<string>();
  for (const job of jobs) {
    if (BLOCKING_STATUSES.has(job.status)) {
      next.add(job.discoveryId);
    }
  }
  return next;
}

const ImportQueueContext = createContext<ImportQueueContextValue | null>(null);

export function ImportQueueProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [jobs, setJobs] = useState<ImportJob[]>([]);
  const [completedRevision, setCompletedRevision] = useState(0);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const jobsRef = useRef<ImportJob[]>([]);
  const blockingIdsRef = useRef<Set<string>>(new Set());
  const activeRequestsRef = useRef(0);
  const haltedAuthRef = useRef(false);
  const authToastShownRef = useRef(false);
  const hydratedRef = useRef(false);
  const unmountedRef = useRef(false);
  const refreshInFlightRef = useRef(false);
  const lastRefreshAtRef = useRef(0);
  const prevPathnameRef = useRef<string | null>(null);
  const pathnameRef = useRef(pathname);
  const pollTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const retryJobRef = useRef<(jobId: string, options?: { force?: boolean }) => void>(
    () => {}
  );
  const drainQueueRef = useRef<() => void>(() => {});
  const runRefreshRef = useRef<(options?: { force?: boolean }) => Promise<void>>(
    async () => {}
  );
  const routerRef = useRef(router);

  useEffect(() => {
    routerRef.current = router;
  }, [router]);

  useEffect(() => {
    pathnameRef.current = pathname;
  }, [pathname]);

  const commitJobs = useCallback((nextJobs: ImportJob[]) => {
    jobsRef.current = nextJobs;
    blockingIdsRef.current = rebuildBlockingIds(nextJobs);
    if (!unmountedRef.current) {
      setJobs(nextJobs);
    }
    if (hydratedRef.current) {
      writeStoredJobs(nextJobs);
    }
  }, []);

  const updateJob = useCallback(
    (jobId: string, updater: (job: ImportJob) => ImportJob) => {
      const next = jobsRef.current.map((job) =>
        job.id === jobId ? updater(job) : job
      );
      commitJobs(next);
    },
    [commitJobs]
  );

  const showAuthExpiredToast = useCallback(() => {
    if (authToastShownRef.current) return;
    authToastShownRef.current = true;
    toast.error("Oturum süresi doldu", {
      description: "Kuyruk durduruldu. Devam etmek için yeniden giriş yapın.",
      duration: 20000,
      action: {
        label: "Giriş Yap",
        onClick: () => routerRef.current.push("/yonetim/giris"),
      },
    });
  }, []);

  const showCompletionToast = useCallback((job: ImportJob, editUrl: string) => {
    const targetUrl = buildImportEditorUrl(editUrl, job.targetType);
    const displayTitle = job.generatedTitle || job.title;
    const toastTitle =
      job.targetType === "multi"
        ? "Etkinlikler ayrıştırıldı"
        : job.alreadyImported
        ? "Mevcut taslak hazır"
        : "Taslak hazır";

    toast.success(toastTitle, {
      description: displayTitle,
      duration: 20000,
      action: {
        label: "Düzenle →",
        onClick: () => routerRef.current.push(targetUrl),
      },
      cancel: {
        label: "Yeni Sekme ↗",
        onClick: () => {
          window.open(targetUrl, "_blank", "noopener,noreferrer");
        },
      },
    });
  }, []);

  const showDuplicateToast = useCallback(
    (jobId: string, duplicate: SiteDuplicateMatch | undefined, message: string) => {
      const existingUrl = duplicate?.editUrl || duplicate?.publicUrl;
      toast.warning("Benzer içerik zaten var", {
        description: duplicate?.title || message,
        duration: 15000,
        action: {
          label: "Yine de Üret",
          onClick: () => retryJobRef.current(jobId, { force: true }),
        },
        ...(existingUrl
          ? {
              cancel: {
                label: "Mevcut İçeriği Aç",
                onClick: () => routerRef.current.push(existingUrl),
              },
            }
          : {}),
      });
    },
    []
  );

  const showErrorToast = useCallback((job: ImportJob, message: string) => {
    toast.error("Hazırlama başarısız", {
      description: `${job.title} — ${message}`,
      duration: 15000,
      action: {
        label: "Tekrar Dene",
        onClick: () => retryJobRef.current(job.id),
      },
    });
  }, []);

  const executeJob = useCallback(
    async (job: ImportJob) => {
      try {
        const res = await fetch("/api/admin/discovery/import", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            id: job.discoveryId,
            targetType: job.targetType,
            force: Boolean(job.force),
            publish: Boolean(job.publish),
          }),
        });

        if (res.status === 401) {
          haltedAuthRef.current = true;
          const now = Date.now();
          const pausedJobs = jobsRef.current.map((current) => {
            if (current.id === job.id || current.status === "queued") {
              return {
                ...current,
                status: "error" as const,
                error: "Oturum süresi doldu",
                updatedAt: now,
              };
            }
            return current;
          });
          commitJobs(pausedJobs);
          showAuthExpiredToast();
          return;
        }

        let payload: {
          ok?: boolean;
          code?: string;
          duplicateWarning?: boolean;
          duplicate?: SiteDuplicateMatch;
          entityId?: string;
          entityType?: "news" | "event" | "article" | "multi";
          slug?: string;
          title?: string;
          editUrl?: string;
          publicUrl?: string;
          isPublished?: boolean;
          extractedCount?: number;
          alreadyImported?: boolean;
          error?: string;
        } = {};

        try {
          payload = (await res.json()) as typeof payload;
        } catch {
          payload = {};
        }

        if (
          res.status === 409 &&
          (payload.code === "DUPLICATE_WARNING" || payload.duplicateWarning)
        ) {
          const message =
            payload.error || "Sitede buna benzer bir içerik zaten bulunuyor.";
          updateJob(job.id, (current) => ({
            ...current,
            status: "duplicate_blocked",
            duplicate: payload.duplicate,
            error: message,
            updatedAt: Date.now(),
          }));
          showDuplicateToast(job.id, payload.duplicate, message);
          return;
        }

        if (!res.ok || !payload.ok) {
          const message =
            payload.error || `Sunucu hatası (HTTP ${res.status}).`;
          updateJob(job.id, (current) => ({
            ...current,
            status: "error",
            error: message,
            updatedAt: Date.now(),
          }));
          showErrorToast(job, message);
          return;
        }

        const editUrl =
          payload.editUrl ||
          (job.targetType === "multi"
            ? "/yonetim/etkinlikler?durum=pending_review"
            : "");
        const updatedJob: ImportJob = {
          ...job,
          status: "done",
          entityId: payload.entityId,
          entityType: payload.entityType || job.targetType,
          slug: payload.slug,
          generatedTitle: payload.title || job.title,
          editUrl,
          publicUrl: payload.publicUrl,
          isPublished:
            payload.isPublished !== undefined
              ? payload.isPublished
              : payload.alreadyImported
              ? undefined
              : Boolean(job.publish),
          hasCover: undefined,
          targetDeleted: false,
          source: "session",
          extractedCount: payload.extractedCount,
          alreadyImported: Boolean(payload.alreadyImported),
          error: undefined,
          duplicate: undefined,
          updatedAt: Date.now(),
        };

        updateJob(job.id, () => updatedJob);
        if (!unmountedRef.current) {
          setCompletedRevision((rev) => rev + 1);
        }
        if (editUrl) {
          showCompletionToast(updatedJob, editUrl);
        }
        void runRefreshRef.current({ force: true });
      } catch (err) {
        const message =
          err instanceof Error
            ? err.message
            : "Ağ hatası nedeniyle işlem tamamlanamadı.";
        updateJob(job.id, (current) => ({
          ...current,
          status: "error",
          error: message,
          updatedAt: Date.now(),
        }));
        showErrorToast(job, message);
      } finally {
        activeRequestsRef.current = Math.max(0, activeRequestsRef.current - 1);
        drainQueueRef.current();
      }
    },
    [
      commitJobs,
      showAuthExpiredToast,
      showCompletionToast,
      showDuplicateToast,
      showErrorToast,
      updateJob,
    ]
  );

  const drainQueue = useCallback(() => {
    if (unmountedRef.current || haltedAuthRef.current) return;

    while (activeRequestsRef.current < MAX_CONCURRENCY) {
      const nextJob = jobsRef.current.find((job) => job.status === "queued");
      if (!nextJob) break;

      const startedJob: ImportJob = {
        ...nextJob,
        status: "running",
        error: undefined,
        updatedAt: Date.now(),
      };

      const nextList = jobsRef.current.map((job) =>
        job.id === startedJob.id ? startedJob : job
      );
      commitJobs(nextList);
      activeRequestsRef.current += 1;
      void executeJob(startedJob);
    }
  }, [commitJobs, executeJob]);

  useEffect(() => {
    drainQueueRef.current = drainQueue;
  }, [drainQueue]);

  const enqueueImport = useCallback(
    (input: EnqueueImportInput): EnqueueImportResult => {
      const isForce = Boolean(input.force);

      if (!isForce && blockingIdsRef.current.has(input.discoveryId)) {
        return "duplicate_job";
      }

      if (isForce) {
        const hasInFlight = jobsRef.current.some(
          (j) =>
            j.discoveryId === input.discoveryId &&
            (j.status === "queued" || j.status === "running")
        );
        if (hasInFlight) {
          return "duplicate_job";
        }
      }

      haltedAuthRef.current = false;
      authToastShownRef.current = false;
      removeDismissedId(input.discoveryId);

      const now = Date.now();
      const newJob: ImportJob = {
        id: createJobId(),
        discoveryId: input.discoveryId,
        title: input.title,
        targetType: input.targetType,
        status: "queued",
        force: isForce,
        publish: Boolean(input.publish),
        source: "session",
        createdAt: now,
        updatedAt: now,
      };

      // Synchronously clear prior error/duplicate_blocked jobs for this item (and done when forcing)
      const filteredExisting = jobsRef.current.filter(
        (j) =>
          !(
            j.discoveryId === input.discoveryId &&
            (j.status === "duplicate_blocked" ||
              j.status === "error" ||
              (isForce && j.status === "done"))
          )
      );

      commitJobs([...filteredExisting, newJob]);

      toast.info("Kuyruğa eklendi", {
        description: input.title,
        duration: 3000,
      });

      drainQueue();
      return "enqueued";
    },
    [commitJobs, drainQueue]
  );

  const retryJob = useCallback(
    (
      jobId: string,
      options?: { force?: boolean; targetType?: ImportTargetType }
    ) => {
      const target = jobsRef.current.find((j) => j.id === jobId);
      if (!target) return;
      if (target.status === "queued" || target.status === "running") return;

      haltedAuthRef.current = false;
      authToastShownRef.current = false;
      removeDismissedId(target.discoveryId);

      const nextList = jobsRef.current.map((job) =>
        job.id === jobId
          ? {
              ...job,
              status: "queued" as const,
              targetType: options?.targetType ?? job.targetType,
              force: options?.force ?? job.force,
              error: undefined,
              duplicate: undefined,
              updatedAt: Date.now(),
            }
          : job
      );

      commitJobs(nextList);
      drainQueue();
    },
    [commitJobs, drainQueue]
  );

  useEffect(() => {
    retryJobRef.current = retryJob;
  }, [retryJob]);

  const dismissJob = useCallback(
    (jobId: string) => {
      const target = jobsRef.current.find((job) => job.id === jobId);
      if (target && target.status === "done") {
        addDismissedId(target.discoveryId);
      }
      const nextList = jobsRef.current.filter((job) => job.id !== jobId);
      commitJobs(nextList);
    },
    [commitJobs]
  );

  const clearErrors = useCallback(() => {
    const removedJobs = jobsRef.current.filter(
      (job) =>
        job.status === "error" ||
        job.status === "duplicate_blocked" ||
        job.targetDeleted === true
    );
    if (removedJobs.length === 0) return;
    for (const job of removedJobs) {
      if (job.targetDeleted === true) {
        addDismissedId(job.discoveryId);
      }
    }
    const nextList = jobsRef.current.filter(
      (job) =>
        job.status !== "error" &&
        job.status !== "duplicate_blocked" &&
        job.targetDeleted !== true
    );
    commitJobs(nextList);
  }, [commitJobs]);

  const clearFinished = useCallback(() => {
    const nextList = jobsRef.current.filter(
      (job) => job.status === "queued" || job.status === "running"
    );
    commitJobs(nextList);
  }, [commitJobs]);

  const runRefresh = useCallback(
    async (options?: { force?: boolean }) => {
      if (unmountedRef.current) return;
      if (haltedAuthRef.current) return;
      if (pathnameRef.current === "/yonetim/giris") return;
      if (refreshInFlightRef.current) return;

      const now = Date.now();
      if (!options?.force && now - lastRefreshAtRef.current < REFRESH_THROTTLE_MS) {
        return;
      }

      refreshInFlightRef.current = true;
      lastRefreshAtRef.current = now;
      if (!unmountedRef.current) {
        setIsRefreshing(true);
      }

      try {
        const sessionIds = Array.from(
          new Set(
            jobsRef.current
              .filter(
                (job) => job.status === "done" || job.status === "running"
              )
              .map((job) => job.discoveryId)
          )
        ).slice(0, MAX_STATUS_QUERY_IDS);

        const params = new URLSearchParams({ today: "1" });
        if (sessionIds.length > 0) {
          params.set("ids", sessionIds.join(","));
        }

        const res = await fetch(
          `/api/admin/discovery/import?${params.toString()}`,
          { cache: "no-store" }
        );

        if (res.status === 401) {
          haltedAuthRef.current = true;
          const authNow = Date.now();
          let authChanged = false;
          const pausedJobs = jobsRef.current.map((job) => {
            if (job.status === "running" || job.status === "queued") {
              authChanged = true;
              return {
                ...job,
                status: "error" as const,
                error: "Oturum süresi doldu.",
                updatedAt: authNow,
              };
            }
            return job;
          });
          if (authChanged) {
            commitJobs(pausedJobs);
          }
          showAuthExpiredToast();
          return;
        }

        if (!res.ok) return;

        const data = (await res.json()) as {
          ok?: boolean;
          statuses?: Record<string, ResolvedDiscoveryStatusPayload>;
          todayIds?: string[];
        };

        if (!data.ok || !data.statuses) return;

        const statuses = data.statuses;
        const todayIds = Array.isArray(data.todayIds) ? data.todayIds : [];
        const dismissedIds = readDismissedIds();
        const canReconcileRunning = activeRequestsRef.current === 0;
        let changed = false;

        const mergedJobs = jobsRef.current.map((job) => {
          const info = statuses[job.discoveryId];
          if (!info) return job;

          if (job.status === "running") {
            if (canReconcileRunning && info.status === "imported") {
              changed = true;
              const editUrl =
                info.editUrl ||
                (job.targetType === "multi"
                  ? "/yonetim/etkinlikler?durum=pending_review"
                  : job.editUrl);
              return {
                ...job,
                status: "done" as const,
                entityId: info.entityId ?? job.entityId,
                entityType: info.entityType ?? job.entityType ?? job.targetType,
                slug: info.slug ?? job.slug,
                generatedTitle: info.title || job.generatedTitle || job.title,
                editUrl,
                publicUrl: info.publicUrl ?? job.publicUrl,
                isPublished: info.isPublished ?? job.isPublished,
                publishedAt:
                  info.publishedAt !== undefined
                    ? info.publishedAt
                    : job.publishedAt,
                hasCover: info.hasCover ?? job.hasCover,
                targetDeleted: Boolean(info.targetDeleted),
                error: undefined,
                updatedAt: Date.now(),
              };
            }
            return job;
          }

          if (job.status !== "done") {
            return job;
          }

          const nextEntityId = info.entityId ?? job.entityId;
          const nextEntityType = info.entityType ?? job.entityType;
          const nextSlug = info.slug ?? job.slug;
          const nextGeneratedTitle = info.title || job.generatedTitle;
          const nextEditUrl = info.editUrl || job.editUrl;
          const nextPublicUrl =
            info.publicUrl !== undefined ? info.publicUrl : job.publicUrl;
          const nextIsPublished =
            info.isPublished !== undefined ? info.isPublished : job.isPublished;
          const nextPublishedAt =
            info.publishedAt !== undefined ? info.publishedAt : job.publishedAt;
          const nextHasCover =
            info.hasCover !== undefined ? info.hasCover : job.hasCover;
          const nextTargetDeleted = Boolean(info.targetDeleted);

          if (
            nextEntityId === job.entityId &&
            nextEntityType === job.entityType &&
            nextSlug === job.slug &&
            nextGeneratedTitle === job.generatedTitle &&
            nextEditUrl === job.editUrl &&
            nextPublicUrl === job.publicUrl &&
            nextIsPublished === job.isPublished &&
            nextPublishedAt === job.publishedAt &&
            nextHasCover === job.hasCover &&
            nextTargetDeleted === Boolean(job.targetDeleted)
          ) {
            return job;
          }

          changed = true;
          return {
            ...job,
            entityId: nextEntityId,
            entityType: nextEntityType,
            slug: nextSlug,
            generatedTitle: nextGeneratedTitle,
            editUrl: nextEditUrl,
            publicUrl: nextPublicUrl,
            isPublished: nextIsPublished,
            publishedAt: nextPublishedAt,
            hasCover: nextHasCover,
            targetDeleted: nextTargetDeleted,
          };
        });

        const existingDiscoveryIds = new Set(
          mergedJobs.map((job) => job.discoveryId)
        );
        const appendedJobs: ImportJob[] = [];

        for (const discoveryId of todayIds) {
          if (
            existingDiscoveryIds.has(discoveryId) ||
            dismissedIds.has(discoveryId)
          ) {
            continue;
          }
          const info = statuses[discoveryId];
          if (!info || info.status !== "imported") continue;

          const targetType = mapEntityTypeToTargetType(info.entityType);
          const parsedTs = info.updatedAt
            ? Date.parse(info.updatedAt)
            : info.publishedAt
            ? Date.parse(info.publishedAt)
            : NaN;
          const validTs = Number.isFinite(parsedTs) ? parsedTs : Date.now();

          appendedJobs.push({
            id: `today_${discoveryId}`,
            discoveryId,
            title: info.title || "İçerik",
            targetType,
            status: "done",
            createdAt: validTs,
            updatedAt: validTs,
            entityId: info.entityId,
            entityType: info.entityType || targetType,
            slug: info.slug,
            generatedTitle: info.title,
            editUrl: info.editUrl,
            publicUrl: info.publicUrl,
            isPublished: info.isPublished,
            publishedAt: info.publishedAt,
            hasCover: info.hasCover,
            targetDeleted: Boolean(info.targetDeleted),
            source: "today_db",
          });
          existingDiscoveryIds.add(discoveryId);
        }

        if (changed || appendedJobs.length > 0) {
          commitJobs([...mergedJobs, ...appendedJobs]);
        }
      } catch {
        // Ignore transient network errors during background refresh
      } finally {
        refreshInFlightRef.current = false;
        if (!unmountedRef.current) {
          setIsRefreshing(false);
        }
      }
    },
    [commitJobs, showAuthExpiredToast]
  );

  useEffect(() => {
    runRefreshRef.current = runRefresh;
  }, [runRefresh]);

  const refreshStatuses = useCallback(async () => {
    await runRefresh({ force: true });
  }, [runRefresh]);

  const getJobForDiscovery = useCallback(
    (discoveryId: string): ImportJob | undefined => {
      for (let i = jobs.length - 1; i >= 0; i--) {
        if (jobs[i].discoveryId === discoveryId) {
          return jobs[i];
        }
      }
      return undefined;
    },
    [jobs]
  );

  // Hydrate from sessionStorage & reconcile previously running jobs via GET polling
  useEffect(() => {
    unmountedRef.current = false;
    const stored = readStoredJobs();
    hydratedRef.current = true;

    const now = Date.now();
    const reconcileDiscoveryIds: string[] = [];

    if (stored.length > 0) {
      const restored = stored.map((job) => {
        if (job.status === "running") {
          reconcileDiscoveryIds.push(job.discoveryId);
          return job;
        }
        if (job.status === "queued") {
          return {
            ...job,
            status: "error" as const,
            error: "Sayfa yenilendiği için sıradaki işlem duraklatıldı.",
            updatedAt: now,
          };
        }
        return job;
      });

      commitJobs(restored);
    }

    if (pathnameRef.current !== "/yonetim/giris") {
      void runRefreshRef.current({ force: true });
    }

    if (reconcileDiscoveryIds.length === 0) {
      return () => {
        unmountedRef.current = true;
      };
    }

    const startedAt = Date.now();
    let pendingIds = Array.from(new Set(reconcileDiscoveryIds));

    const poll = async () => {
      if (unmountedRef.current || pendingIds.length === 0) return;

      try {
        const res = await fetch(
          `/api/admin/discovery/import?ids=${encodeURIComponent(
            pendingIds.join(",")
          )}`,
          { cache: "no-store" }
        );

        if (res.status === 401) {
          haltedAuthRef.current = true;
          const next = jobsRef.current.map((job) =>
            job.status === "running" && pendingIds.includes(job.discoveryId)
              ? {
                  ...job,
                  status: "error" as const,
                  error: "Oturum süresi doldu.",
                  updatedAt: Date.now(),
                }
              : job
          );
          commitJobs(next);
          showAuthExpiredToast();
          return;
        }

        if (res.ok) {
          const data = (await res.json()) as {
            ok?: boolean;
            statuses?: Record<string, ResolvedDiscoveryStatusPayload>;
          };

          const statuses = data.statuses || {};
          const stillPending: string[] = [];
          const newlyCompleted: ImportJob[] = [];
          let changed = false;
          const currentNow = Date.now();

          const nextJobs = jobsRef.current.map((job) => {
            if (job.status !== "running" || !pendingIds.includes(job.discoveryId)) {
              return job;
            }
            const info = statuses[job.discoveryId];
            if (!info) {
              changed = true;
              return {
                ...job,
                status: "error" as const,
                error: "Kayıt durumu doğrulanamadı.",
                updatedAt: currentNow,
              };
            }
            if (info.status === "imported") {
              changed = true;
              const editUrl =
                info.editUrl ||
                (job.targetType === "multi"
                  ? "/yonetim/etkinlikler?durum=pending_review"
                  : "");
              const doneJob: ImportJob = {
                ...job,
                status: "done",
                entityId: info.entityId,
                entityType: info.entityType || job.targetType,
                slug: info.slug,
                generatedTitle: info.title || job.title,
                editUrl,
                publicUrl: info.publicUrl,
                isPublished: info.isPublished,
                publishedAt: info.publishedAt,
                hasCover: info.hasCover,
                targetDeleted: Boolean(info.targetDeleted),
                error: undefined,
                updatedAt: currentNow,
              };
              newlyCompleted.push(doneJob);
              return doneJob;
            }
            if (info.status === "rejected") {
              changed = true;
              return {
                ...job,
                status: "error" as const,
                error: "Kayıt reddedilmiş durumda.",
                updatedAt: currentNow,
              };
            }

            stillPending.push(job.discoveryId);
            return job;
          });

          if (changed) {
            commitJobs(nextJobs);
          }

          if (newlyCompleted.length > 0 && !unmountedRef.current) {
            setCompletedRevision((rev) => rev + 1);
            for (const doneJob of newlyCompleted) {
              if (doneJob.editUrl) {
                showCompletionToast(doneJob, doneJob.editUrl);
              }
            }
          }

          pendingIds = stillPending;
        }
      } catch {
        // Keep polling until max duration on transient network hiccups
      }

      if (unmountedRef.current || pendingIds.length === 0) return;

      if (Date.now() - startedAt >= POLL_MAX_DURATION_MS) {
        const timedOutIds = new Set(pendingIds);
        const nextJobs = jobsRef.current.map((job) =>
          job.status === "running" && timedOutIds.has(job.discoveryId)
            ? {
                ...job,
                status: "error" as const,
                error:
                  "Sayfa yenileme sonrası durum yanıtı zaman aşımına uğradı.",
                updatedAt: Date.now(),
              }
            : job
        );
        commitJobs(nextJobs);
        return;
      }

      pollTimerRef.current = setTimeout(() => {
        void poll();
      }, POLL_INTERVAL_MS);
    };

    void poll();

    return () => {
      unmountedRef.current = true;
      if (pollTimerRef.current) {
        clearTimeout(pollTimerRef.current);
        pollTimerRef.current = null;
      }
    };
  }, [commitJobs, showAuthExpiredToast, showCompletionToast]);

  // Auto-refresh on route changes (throttled)
  useEffect(() => {
    if (prevPathnameRef.current === null) {
      prevPathnameRef.current = pathname;
      return;
    }
    if (prevPathnameRef.current !== pathname) {
      prevPathnameRef.current = pathname;
      if (pathname !== "/yonetim/giris") {
        void runRefreshRef.current({ force: false });
      }
    }
  }, [pathname]);

  // Auto-refresh when window regains focus (throttled)
  useEffect(() => {
    const onFocus = () => {
      if (pathnameRef.current === "/yonetim/giris") return;
      void runRefreshRef.current({ force: false });
    };
    window.addEventListener("focus", onFocus);
    return () => {
      window.removeEventListener("focus", onFocus);
    };
  }, []);

  const activeCount = useMemo(
    () =>
      jobs.filter((job) => job.status === "queued" || job.status === "running")
        .length,
    [jobs]
  );

  const value = useMemo<ImportQueueContextValue>(
    () => ({
      jobs,
      activeCount,
      completedRevision,
      isRefreshing,
      refreshStatuses,
      enqueueImport,
      retryJob,
      dismissJob,
      clearErrors,
      clearFinished,
      getJobForDiscovery,
    }),
    [
      jobs,
      activeCount,
      completedRevision,
      isRefreshing,
      refreshStatuses,
      enqueueImport,
      retryJob,
      dismissJob,
      clearErrors,
      clearFinished,
      getJobForDiscovery,
    ]
  );

  return (
    <ImportQueueContext.Provider value={value}>
      {children}
    </ImportQueueContext.Provider>
  );
}

export function useImportQueue(): ImportQueueContextValue {
  const ctx = useContext(ImportQueueContext);
  if (!ctx) {
    throw new Error("useImportQueue must be used within ImportQueueProvider");
  }
  return ctx;
}
