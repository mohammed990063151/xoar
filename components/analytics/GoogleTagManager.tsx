import Script from "next/script";
import { GTM_ID } from "@/lib/gtm";

/**
 * Consent Mode v2 defaults — must run BEFORE the GTM container.
 * Saudi visitors (PDPL) are granted by default; EEA/UK/CH visitors start denied
 * until a consent banner updates them, as Google Ads requires for those regions.
 */
const EEA_REGIONS = [
  "AT", "BE", "BG", "HR", "CY", "CZ", "DK", "EE", "FI", "FR", "DE", "GR", "HU", "IS", "IE", "IT",
  "LV", "LI", "LT", "LU", "MT", "NL", "NO", "PL", "PT", "RO", "SK", "SI", "ES", "SE", "GB", "CH",
];

const CONSENT_BOOTSTRAP = `window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}
gtag('consent','default',{ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied',analytics_storage:'denied',region:${JSON.stringify(EEA_REGIONS)},wait_for_update:500});
gtag('consent','default',{ad_storage:'granted',ad_user_data:'granted',ad_personalization:'granted',analytics_storage:'granted',functionality_storage:'granted',security_storage:'granted'});
gtag('set','url_passthrough',true);gtag('set','ads_data_redaction',false);`;

const GTM_SNIPPET = (id: string): string =>
  `(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':
new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],
j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src=
'https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);
})(window,document,'script','dataLayer','${id}');`;

/**
 * GTM init. `afterInteractive` (not lazyOnload) so visitors who leave quickly
 * from an Ads click are still counted and gclid is captured on landing.
 */
export function GoogleTagManager(): React.ReactElement | null {
  if (!GTM_ID) return null;

  return (
    <>
      <Script
        id="google-consent-default"
        strategy="beforeInteractive"
        dangerouslySetInnerHTML={{ __html: CONSENT_BOOTSTRAP }}
      />
      <Script
        id="google-tag-manager"
        strategy="afterInteractive"
        dangerouslySetInnerHTML={{ __html: GTM_SNIPPET(GTM_ID) }}
      />
    </>
  );
}

/** GTM noscript fallback — immediately after opening <body>. */
export function GoogleTagManagerNoscript(): React.ReactElement | null {
  if (!GTM_ID) return null;

  return (
    <noscript>
      <iframe
        src={`https://www.googletagmanager.com/ns.html?id=${GTM_ID}`}
        height="0"
        width="0"
        style={{ display: "none", visibility: "hidden" }}
        title="Google Tag Manager"
      />
    </noscript>
  );
}
