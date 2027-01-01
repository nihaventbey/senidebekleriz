import type { Metadata } from "next";
import { IBM_Plex_Mono, Newsreader, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import { Header } from "@/components/layout/header";
import { Footer } from "@/components/layout/footer";
import { SearchProvider } from "@/components/layout/search-provider";
import { AppToaster } from "@/components/ui/sonner";
import { AdSenseScript } from "@/components/ads/adsense-script";
import { ConsentAwareAnalytics } from "@/components/analytics/consent-aware-analytics";
import { CookieConsent } from "@/components/layout/cookie-consent";
import { WebMcpTools } from "@/components/agents/webmcp-tools";
import { getBrandSettings, getAppearanceSettings } from "@/lib/data/site-settings";
import { buildBrandMetadata } from "@/lib/metadata/brand-metadata";
import { getActiveAdSlotMap } from "@/lib/data/ad-placements";
import { AdPlacementsProvider } from "@/components/ads/ad-placements-provider";
import { SitePreferencesProvider } from "@/components/layout/site-preferences-provider";
import { getSitePreferencesInitScript } from "@/lib/accessibility/site-preferences";

import { getSiteUrl } from "@/lib/agents/site";

const jakarta = Plus_Jakarta_Sans({
  variable: "--font-jakarta",
  subsets: ["latin", "latin-ext"],
});

const newsreader = Newsreader({
  variable: "--font-newsreader",
  subsets: ["latin", "latin-ext"],
  weight: ["400", "500", "600", "700"],
  style: ["normal", "italic"],
  display: "swap",
});

const plexMono = IBM_Plex_Mono({
  variable: "--font-plex-mono",
  subsets: ["latin", "latin-ext"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

const siteUrl = getSiteUrl();

const BASE_METADATA: Metadata = {
  metadataBase: new URL(siteUrl),
  alternates: {
    canonical: "/",
  },
  title: {
    default: "Seni de Bekleriz | Kültür, Sanat ve Şehir Ajandası",
    template: "%s | Seni de Bekleriz",
  },
  description:
    "Türkiye'nin güncel kültür ve sanat haberleri, tiyatro, konser, sergi ve festival etkinlik takvimi.",
  keywords: [
    "kültür sanat",
    "etkinlik takvimi",
    "tiyatro biletleri",
    "konser takvimi",
    "sergiler",
    "festivaller",
    "kültür haberleri",
    "arkeoloji haberleri",
    "İstanbul etkinlikleri",
    "Ankara etkinlikleri",
    "İzmir etkinlikleri",
  ],
  openGraph: {
    type: "website",
    locale: "tr_TR",
    url: siteUrl,
    siteName: "Seni de Bekleriz",
    title: "Seni de Bekleriz | Kültür, Sanat ve Şehir Ajandası",
    description:
      "Türkiye'nin güncel kültür ve sanat haberleri, canlı etkinlik takvimi, kültür dosyaları ve 81 il şehir ajandası.",
  },
  twitter: {
    card: "summary_large_image",
    title: "Seni de Bekleriz | Kültür, Sanat ve Şehir Ajandası",
    description:
      "Türkiye'nin güncel kültür ve sanat haberleri, canlı etkinlik takvimi, kültür dosyaları ve 81 il şehir ajandası.",
  },
  icons: {
    icon: [
      { url: "/icon.svg", type: "image/svg+xml" },
      { url: "/favicon.ico" },
    ],
    shortcut: "/icon.svg",
    apple: "/icon.svg",
  },
  verification: {
    google: process.env.GOOGLE_SITE_VERIFICATION || "a4LojGVvce1ZqWaOA-v7vrTrPWGafr09UL2xkZiE-zw",
  },
};

export async function generateMetadata(): Promise<Metadata> {
  const brand = await getBrandSettings();
  return buildBrandMetadata(brand, BASE_METADATA);
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const [brand, adSlots, appearance] = await Promise.all([
    getBrandSettings(),
    getActiveAdSlotMap(),
    getAppearanceSettings(),
  ]);
  const initThemeScript = getSitePreferencesInitScript(appearance);

  return (
    <html
      lang="tr"
      className={`${jakarta.variable} ${newsreader.variable} ${plexMono.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <head>
        <meta name="color-scheme" content="light dark" />
        <AdSenseScript />
        {brand.faviconUrl ? (
          <>
            <link rel="icon" href={brand.faviconUrl} key="dynamic-favicon" />
            <link rel="shortcut icon" href={brand.faviconUrl} key="dynamic-shortcut-favicon" />
          </>
        ) : (
          <>
            <link rel="icon" href="/icon.svg" type="image/svg+xml" />
            <link rel="shortcut icon" href="/icon.svg" />
          </>
        )}
        {brand.appleTouchIconUrl && (
          <link rel="apple-touch-icon" href={brand.appleTouchIconUrl} key="dynamic-apple-icon" />
        )}
      </head>
      <body className="min-h-full flex flex-col bg-background text-foreground">
        <script
          id="sdb-theme-init"
          suppressHydrationWarning
          dangerouslySetInnerHTML={{ __html: initThemeScript }}
        />
        <SitePreferencesProvider serverDefaults={appearance}>
          <ConsentAwareAnalytics />
          <SearchProvider>
            <AdPlacementsProvider slots={adSlots}>
              <Header brand={brand} />
              <main className="flex-1">{children}</main>
              <Footer brand={brand} />
              <CookieConsent />
            </AdPlacementsProvider>
          </SearchProvider>
          <div id="search-portal" />
          <AppToaster />
          <WebMcpTools />
        </SitePreferencesProvider>
      </body>
    </html>
  );
}
