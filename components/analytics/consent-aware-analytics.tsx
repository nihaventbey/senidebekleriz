"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { GoogleAnalytics } from "@/components/analytics/google-analytics";
import {
  GoogleTagManager,
  GoogleTagManagerNoScript,
} from "@/components/analytics/google-tag-manager";
import {
  CONSENT_KEY,
  getCookieConsent,
  type CookieConsentValue,
} from "@/components/layout/cookie-consent";
import {
  GA_MEASUREMENT_ID,
  isAnalyticsExcludedPath,
} from "@/lib/analytics/config";

/**
 * Analytics yalnızca çerez kabulünden sonra ve kamusal rotalarda yüklenir.
 * Yönetim paneli (/yonetim/*) ve embed görünümleri izleme kapsamı dışındadır.
 * AdSense doğrulama scripti layout head'de kalır.
 */
export function ConsentAwareAnalytics() {
  const pathname = usePathname();
  const excluded = isAnalyticsExcludedPath(pathname);
  const [consent, setConsent] = useState<CookieConsentValue | null>(null);

  useEffect(() => {
    function sync() {
      setConsent(getCookieConsent());
    }
    function onStorage(event: StorageEvent) {
      if (event.key === CONSENT_KEY) sync();
    }
    sync();
    window.addEventListener("sdb-cookie-consent-changed", sync);
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener("sdb-cookie-consent-changed", sync);
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  // GA4'un istemci tarafı SPA geçmiş dinleyicisinin /yonetim geçişlerini saymasını engelle
  useEffect(() => {
    (window as unknown as Record<string, unknown>)[
      `ga-disable-${GA_MEASUREMENT_ID}`
    ] = excluded;
  }, [excluded]);

  if (excluded || consent !== "accepted") return null;

  return (
    <>
      <GoogleAnalytics />
      <GoogleTagManager />
      <GoogleTagManagerNoScript />
    </>
  );
}
