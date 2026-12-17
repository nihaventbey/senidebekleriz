import Script from "next/script";
import { GA_MEASUREMENT_ID } from "@/lib/analytics/config";

export function GoogleAnalytics() {
  return (
    <>
      <Script
        async
        src={`https://www.googletagmanager.com/gtag/js?id=${GA_MEASUREMENT_ID}`}
        strategy="afterInteractive"
      />
      <Script id="google-analytics" strategy="afterInteractive">
        {`
          (function () {
            var p = window.location.pathname || '';
            var isExcluded = p === '/yonetim' || p.indexOf('/yonetim/') === 0 || p === '/embed' || p.indexOf('/embed/') === 0;
            if (isExcluded) {
              window['ga-disable-${GA_MEASUREMENT_ID}'] = true;
              return;
            }
            window.dataLayer = window.dataLayer || [];
            function gtag(){dataLayer.push(arguments);}
            gtag('js', new Date());
            gtag('config', '${GA_MEASUREMENT_ID}');
          })();
        `}
      </Script>
    </>
  );
}
