import type { Metadata } from "next";
import { PaymentResultView } from "@/components/payment/PaymentResultView";
import { isLocale } from "@/lib/i18n";
import { fallbackSeo } from "@/lib/seo";
import { pageMetadata } from "@/lib/seo-service";

const RESULT_TITLES: Record<string, { ar: string; en: string }> = {
  cancel: { ar: "تم إلغاء الدفع", en: "Payment cancelled" },
  failure: { ar: "لم يكتمل الدفع", en: "Payment not completed" },
};

/** Gateways return every outcome to this page, so the tab title follows `?result=`. */
export async function generateMetadata({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const { result } = await searchParams;
  const path = `/${locale}/payment/success`;
  const title = typeof result === "string" ? RESULT_TITLES[result]?.[locale] : undefined;
  if (title) {
    return { ...fallbackSeo(locale, title, title, path), robots: { index: false, follow: false } };
  }
  return pageMetadata("payment.success", locale, path);
}

export default function PaymentSuccessPage(): React.ReactElement {
  return <PaymentResultView />;
}
