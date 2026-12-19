import type { Metadata } from "next";
import localFont from "next/font/local";
import { notFound } from "next/navigation";
import { Footer } from "@/components/layout/Footer";
import { Header } from "@/components/layout/Header";
import { DeferredClientWidgets } from "@/components/layout/DeferredClientWidgets";
import { LocaleAttributes } from "@/components/providers/LocaleAttributes";
import { SmoothScrollProvider } from "@/components/providers/SmoothScrollProvider";
import { ScrollToTopOnNavigate } from "@/components/providers/ScrollToTopOnNavigate";
import { BookingModalProvider } from "@/components/providers/BookingModalProvider";
import { getSiteContent } from "@/services/contentService";
import type { Locale } from "@/lib/i18n";
import { isLocale } from "@/lib/i18n";
import { siteIconMetadata } from "@/lib/site-icons";
import { AnalyticsRuntime } from "@/components/analytics/AnalyticsRuntime";
import { JsonLd } from "@/components/seo/JsonLd";
import { graph, organizationSchema, websiteSchema } from "@/lib/seo/structured-data";

// Bundled locally so `next build` does not download Google Fonts CSS.
const tajawal = localFont({
  src: [
    { path: "../fonts/Tajawal-Regular.ttf", weight: "400", style: "normal" },
    { path: "../fonts/Tajawal-Medium.ttf", weight: "500", style: "normal" },
    { path: "../fonts/Tajawal-Bold.ttf", weight: "700", style: "normal" },
  ],
  variable: "--font-tajawal",
  preload: false,
  display: "swap",
});

const outfit = localFont({
  src: "../fonts/outfit-latin.woff2",
  variable: "--font-outfit",
  weight: "400 700",
  preload: false,
  display: "swap",
});

// CMS pages — ISR via layout revalidate; API responses cached per request + 60s data cache.
export const revalidate = 60;
export const dynamicParams = true;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale: loc } = await params;
  const locale = isLocale(loc) ? loc : "ar";
  const dict = await getSiteContent(locale);
  return {
    title: dict.brand.name,
    description: dict.hero.subtitle,
    icons: siteIconMetadata(dict.settings?.favicon, dict.settings?.logo),
    alternates: {
      languages: {
        ar: "/ar",
        en: "/en",
      },
    },
  };
}

export default async function LocaleLayout({
  children,
  params,
}: Readonly<{
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}>): Promise<React.ReactElement> {
  const { locale: loc } = await params;
  if (!isLocale(loc)) notFound();
  const locale = loc;
  const dict = await getSiteContent(locale);

  const fontClass =
    locale === "ar"
      ? "font-[family-name:var(--font-tajawal)]"
      : "font-[family-name:var(--font-outfit)]";

  return (
    <LocaleAttributes locale={locale}>
      <SmoothScrollProvider>
        <ScrollToTopOnNavigate />
        <BookingModalProvider locale={locale} labels={dict.inquiryForm}>
          <div
            className={`${locale === "ar" ? tajawal.variable : outfit.variable} ${fontClass} flex min-h-screen min-w-0 flex-col overflow-x-clip`}
          >
            <JsonLd
              data={graph(
                organizationSchema(locale, dict.settings?.companyName?.trim() || dict.brand.name, dict.settings),
                websiteSchema(locale, dict.brand.name),
              )}
            />
            <AnalyticsRuntime />
            <Header locale={locale} nav={dict.nav} settings={dict.settings} />
            <main className="flex-1 min-w-0 overflow-x-clip pb-[5.5rem] sm:pb-[4.5rem]">{children}</main>
            <Footer
              locale={locale}
              footer={dict.footer}
              nav={dict.nav}
              settings={dict.settings}
            />
            <DeferredClientWidgets
              locale={locale}
              inquiryFab={dict.inquiryFab}
              whatsapp={dict.settings?.whatsapp}
            />
          </div>
        </BookingModalProvider>
      </SmoothScrollProvider>
    </LocaleAttributes>
  );
}
