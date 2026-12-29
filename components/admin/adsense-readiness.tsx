import Link from "next/link";
import { CheckCircle2, Circle, ExternalLink } from "lucide-react";
import type { ContentReadinessStats } from "@/lib/data/admin-stats";

type Props = {
  stats: ContentReadinessStats;
  newsPublished?: number;
  eventsPublished?: number;
};

type MetricCheckItem = {
  label: string;
  current: number;
  target: number;
  passed: boolean;
  href?: string;
  tooltip?: string;
};

type StatusCheckItem = {
  label: string;
  passed: boolean;
  statusText: string;
  href?: string;
};

export function AdSenseReadiness({
  stats,
  newsPublished = 0,
  eventsPublished = 0,
}: Props) {
  const metricChecks: MetricCheckItem[] = [
    {
      label: "Kültür & Gezi Rehberi",
      current: stats.publishedArticles,
      target: 30,
      passed: stats.publishedArticles >= 30,
      href: "/yonetim/yazilar",
    },
    {
      label: "Kültür Haberleri",
      current: newsPublished,
      target: 10,
      passed: newsPublished >= 10,
      href: "/yonetim/haberler",
    },
    {
      label: "Aktif Etkinlikler",
      current: eventsPublished,
      target: 20,
      passed: eventsPublished >= 20,
      href: "/yonetim/etkinlikler",
    },
    {
      label: "Rehberli İl",
      current: stats.citiesWithGuide,
      target: 30,
      passed: stats.citiesWithGuide >= 30,
      href: "/yonetim/yazilar/yeni",
      tooltip: "81 ilden en az 30 ilde yayında rehber",
    },
  ];

  const statusChecks: StatusCheckItem[] = [
    {
      label: "Çerez bildirimi",
      passed: stats.hasCookieConsent,
      statusText: stats.hasCookieConsent ? "Aktif" : "Eksik",
    },
    {
      label: "Gizlilik politikası",
      passed: stats.hasPrivacyPage,
      statusText: stats.hasPrivacyPage ? "Yayında" : "Eksik",
      href: "/yonetim/sayfalar",
    },
    {
      label: "Hakkımızda / künye",
      passed: stats.hasAboutPage,
      statusText: stats.hasAboutPage ? "Yayında" : "Eksik",
      href: "/yonetim/sayfalar",
    },
    {
      label: "ads.txt",
      passed: stats.hasAdsTxt,
      statusText: stats.hasAdsTxt ? "Tanımlı" : "Eksik",
    },
    {
      label: "Site haritası & şema",
      passed: stats.sitemapExcludesThinPlaces,
      statusText: stats.sitemapExcludesThinPlaces ? "Aktif" : "Eksik",
    },
    {
      label: "Search Console",
      passed: stats.hasSiteVerification,
      statusText: stats.hasSiteVerification ? "Doğrulandı" : "Bekliyor",
    },
  ];

  const totalCount = metricChecks.length + statusChecks.length;
  const passedCount =
    metricChecks.filter((c) => c.passed).length +
    statusChecks.filter((c) => c.passed).length;
  const percentage = Math.round((passedCount / totalCount) * 100);
  const ready = percentage >= 80;

  return (
    <section className="rounded-xl border border-border bg-card overflow-hidden">
      <div className="px-4 py-3 border-b border-border/70 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-medium text-foreground">
            Yayın Hazırlığı
          </h2>
          <div className="flex items-center gap-2 shrink-0">
            <span className="text-xs tabular-nums text-muted-foreground">
              {passedCount}/{totalCount}
            </span>
            <span
              className={`inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-medium ${
                ready
                  ? "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300"
                  : "bg-amber-500/12 text-amber-800 dark:text-amber-300"
              }`}
            >
              {ready ? "Başvuruya Uygun" : "Geliştiriliyor"}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <div
            className="h-[3px] flex-1 rounded-full bg-muted overflow-hidden"
            role="progressbar"
            aria-valuenow={percentage}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Yayın hazırlığı"
          >
            <div
              className={`h-full rounded-full transition-all duration-300 ${
                ready
                  ? "bg-emerald-600 dark:bg-emerald-500"
                  : percentage >= 50
                  ? "bg-foreground/70"
                  : "bg-amber-500"
              }`}
              style={{ width: `${percentage}%` }}
            />
          </div>
          <span className="text-[11px] font-medium tabular-nums text-foreground shrink-0">
            %{percentage}
          </span>
        </div>
      </div>

      <div className="divide-y divide-border/60">
        {metricChecks.map((check) => {
          const ratio = Math.min(
            100,
            Math.max(0, Math.round((check.current / check.target) * 100))
          );

          return (
            <div
              key={check.label}
              title={check.tooltip}
              className="px-4 py-2.5 hover:bg-muted/30 transition-colors"
            >
              <div className="flex items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2 min-w-0">
                  {check.passed ? (
                    <CheckCircle2
                      className="h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400"
                      aria-hidden="true"
                    />
                  ) : (
                    <Circle
                      className="h-3.5 w-3.5 shrink-0 text-muted-foreground/50"
                      aria-hidden="true"
                    />
                  )}
                  <span className="truncate font-medium text-foreground">
                    {check.label}
                  </span>
                </div>

                <div className="flex items-center gap-2 shrink-0 tabular-nums">
                  <span className="text-foreground font-medium">
                    {check.current.toLocaleString("tr-TR")}
                    <span className="text-muted-foreground font-normal">
                      {" "}
                      / {check.target}
                    </span>
                  </span>
                  {!check.passed && check.href && (
                    <Link
                      href={check.href}
                      className="text-muted-foreground hover:text-foreground transition-colors"
                      title="Düzenle"
                      aria-label={`${check.label} tamamla`}
                    >
                      <ExternalLink className="h-3 w-3" aria-hidden="true" />
                    </Link>
                  )}
                </div>
              </div>

              <div className="mt-1.5 h-[3px] w-full rounded-full bg-muted overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${
                    check.passed
                      ? "bg-emerald-600 dark:bg-emerald-500"
                      : "bg-foreground/55"
                  }`}
                  style={{ width: `${ratio}%` }}
                />
              </div>
            </div>
          );
        })}

        {statusChecks.map((check) => (
          <div
            key={check.label}
            className="flex items-center justify-between gap-2 px-4 py-2 text-xs hover:bg-muted/30 transition-colors"
          >
            <div className="flex items-center gap-2 min-w-0">
              {check.passed ? (
                <CheckCircle2
                  className="h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400"
                  aria-hidden="true"
                />
              ) : (
                <Circle
                  className="h-3.5 w-3.5 shrink-0 text-amber-500"
                  aria-hidden="true"
                />
              )}
              <span className="truncate text-foreground/90">{check.label}</span>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <span
                className={`text-[11px] font-medium ${
                  check.passed
                    ? "text-muted-foreground"
                    : "text-amber-700 dark:text-amber-400"
                }`}
              >
                {check.statusText}
              </span>
              {!check.passed && check.href && (
                <Link
                  href={check.href}
                  className="text-muted-foreground hover:text-foreground transition-colors"
                  aria-label={`${check.label} düzenle`}
                >
                  <ExternalLink className="h-3 w-3" aria-hidden="true" />
                </Link>
              )}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
