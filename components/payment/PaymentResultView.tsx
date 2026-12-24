"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams, useParams } from "next/navigation";
import { BookingInvoiceCard } from "@/components/booking/BookingInvoiceCard";
import { paymentService } from "@/services/paymentService";
import type { BookingCheckoutResult } from "@/types/payment";
import type { Locale } from "@/lib/i18n";
import { localizedPath } from "@/lib/i18n";
import { bookingPdfUrl } from "@/lib/booking-pdf-url";
import { normalizeStorageImageUrl } from "@/lib/image-url";
import { giftConfirmedMessage } from "@/lib/booking-labels";
import { useDocumentTheme } from "@/hooks/useDocumentTheme";
import { siteContainer, pageBottom } from "@/lib/layout";
import { ITEM_BRAND } from "@/lib/analytics/items";
import { recallCheckout, safeTrack, track, trackPurchaseOnce } from "@/lib/analytics/track";
import { parsePriceAmount } from "@/lib/booking";

function PaymentSuccessContent(): React.ReactElement {
  const params = useParams();
  const search = useSearchParams();
  const locale = (params?.locale === "en" ? "en" : "ar") as Locale;
  const ar = locale === "ar";
  const code = search.get("code") ?? "";
  const result = search.get("result");
  const theme = useDocumentTheme();
  const [booking, setBooking] = useState<BookingCheckoutResult | null>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    if (!code) return;
    let stopped = false;
    let attempts = 0;

    const tick = (): void => {
      paymentService
        .getBookingStatus(code)
        .then((data) => {
          if (stopped) return;
          setBooking(data);
          setLoaded(true);
          if (data.paymentStatus === "paid" || data.paymentStatus === "failed" || attempts >= 10) return;
          attempts += 1;
          window.setTimeout(tick, 2000);
        })
        .catch(() => {
          if (stopped) return;
          setLoaded(true);
          if (attempts >= 10) return;
          attempts += 1;
          window.setTimeout(tick, 2000);
        });
    };

    tick();
    return () => {
      stopped = true;
    };
  }, [code]);

  const paid = booking?.paymentStatus === "paid";

  // Analytics: `purchase` once per confirmation code (survives refreshes), with the
  // cart remembered before the gateway redirect; falls back to the booking status payload.
  useEffect(() => {
    if (!paid || !booking || !code) return;
    safeTrack(() => {
      const value = parsePriceAmount(booking.totalAmount ?? "");
      const remembered = recallCheckout(code);
      const guests = (booking.adults ?? 0) + (booking.children ?? 0) || undefined;
      trackPurchaseOnce(
        code,
        remembered
          ? { ...remembered, value: value || remembered.value }
          : {
              booking_type: "activity",
              value,
              payment_type: booking.paymentMethod,
              booking_date: booking.bookingDate,
              guests,
              is_gift: booking.isGift,
              is_group: booking.isGroup,
              items: [
                {
                  item_id: booking.activity?.slug ? `activity_${booking.activity.slug}` : `booking_${code}`,
                  item_name: booking.activity?.title || "Booking",
                  item_brand: ITEM_BRAND,
                  item_category: "activity",
                  price: value,
                  quantity: 1,
                  google_business_vertical: "retail",
                },
              ],
            },
        booking.paymentStatus,
      );
    });
  }, [paid, booking, code]);

  const failedFromGateway = booking?.paymentStatus === "failed" || result === "cancel" || result === "failure";
  useEffect(() => {
    if (!loaded || !failedFromGateway || paid) return;
    safeTrack(() =>
      track("checkout_error", {
        booking_type: recallCheckout(code)?.booking_type ?? "activity",
        error_stage: "payment",
        error_message: result === "cancel" ? "payment_cancelled" : booking?.paymentStatus || result || "payment_failed",
      }),
    );
  }, [loaded, failedFromGateway, paid, code, result, booking?.paymentStatus]);

  const failed =
    !paid && (booking?.paymentStatus === "failed" || ((result === "cancel" || result === "failure") && loaded));
  // The gateway can also report the failure without a ?result=, after the title was rendered.
  useEffect(() => {
    if (failed && !result) document.title = ar ? "لم يكتمل الدفع" : "Payment not completed";
  }, [ar, failed, result]);

  const guests = booking ? (booking.adults ?? 0) + (booking.children ?? 0) : undefined;
  const image = booking?.activity?.image ? normalizeStorageImageUrl(booking.activity.image) : undefined;
  const retryHref = booking?.activity?.slug
    ? localizedPath(locale, `/activities/${booking.activity.slug}`)
    : localizedPath(locale, "/activities");

  if (failed) {
    const cancelled = result === "cancel";
    return (
      <div className={siteContainer}>
        <div className={`${pageBottom} mx-auto max-w-lg py-16 text-center`}>
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-red-500/15 text-3xl text-red-300">
            ✕
          </div>
          <h1 className="mt-6 text-2xl font-bold text-white">
            {cancelled ? (ar ? "تم إلغاء الدفع" : "Payment cancelled") : ar ? "لم يكتمل الدفع" : "Payment not completed"}
          </h1>
          <p className="payment-result-message mx-auto mt-3 max-w-md rounded-2xl border border-red-500/25 bg-red-500/10 px-4 py-3 text-sm leading-relaxed text-red-100">
            {cancelled
              ? ar
                ? "لقد ألغيت الدفعة. فضلاً حاول مجددًا أو اختر طريقة دفع أخرى."
                : "You aborted the payment. Please retry or choose another payment method."
              : ar
                ? "نأسف، تابي غير قادرة على الموافقة على هذه العملية. الرجاء استخدام طريقة دفع أخرى."
                : "Sorry, Tabby is unable to approve this purchase. Please use an alternative payment method for your order."}
          </p>
          <Link
            href={retryHref}
            className="mt-6 inline-flex rounded-2xl bg-gradient-to-l from-violet-600 via-blue-500 to-cyan-400 px-6 py-3 text-sm font-bold text-white"
          >
            {ar ? "العودة وإكمال الحجز" : "Back to booking"}
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className={siteContainer}>
      <div className={`${pageBottom} mx-auto max-w-lg py-16 text-center`}>
        <div
          className={
            paid
              ? "mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-teal-500/20 text-3xl text-teal-200"
              : "mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-amber-500/15 text-3xl text-amber-200"
          }
        >
          {paid ? "✓" : "…"}
        </div>
        <h1 className="mt-6 text-2xl font-bold text-white">
          {paid
            ? ar
              ? "تم الحجز بنجاح!"
              : "Booking confirmed!"
            : ar
              ? "جاري تأكيد الدفع"
              : "Confirming your payment"}
        </h1>
        {paid ? (
          <p className="mt-2 text-sm text-slate-400">
            {ar
              ? "تم الدفع وتأكيد حجزك — رمز التأكيد والتذكرة جاهزان."
              : "Payment received and your booking is confirmed — your ticket is ready."}
          </p>
        ) : null}
        {code ? (
          <div className="mx-auto mt-6 max-w-md text-start">
            <BookingInvoiceCard
              locale={locale}
              confirmationCode={code}
              activityTitle={booking?.activity?.title || (ar ? "تأكيد الحجز" : "Booking confirmation")}
              activityImage={image}
              bookingDate={booking?.bookingDate}
              bookingDateTo={booking?.bookingEndDate || booking?.bookingDate}
              bookingTime={booking?.bookingTime}
              guests={guests && guests > 0 ? guests : undefined}
              totalAmount={booking?.totalAmount}
              isGift={booking?.isGift}
              isGroup={booking?.isGroup}
              isPaid={paid}
              paymentMethod={paid ? booking?.paymentMethod : undefined}
              paymentMethodLabel={booking?.paymentMethodLabel}
              paymentGateway={booking?.paymentGateway}
              paymentGatewayLabel={booking?.paymentGatewayLabel}
            />
            {booking?.isGift && booking.giftRecipientName ? (
              <div className="mt-3 space-y-2">
                <p className="text-xs font-medium text-purple-ink">
                  {giftConfirmedMessage(locale, booking.giftRecipientName)}
                </p>
                {paid ? (
                  <p
                    className={
                      booking.giftRecipientNotified
                        ? "rounded-xl border border-brand-teal/30 bg-brand-teal/10 px-3 py-2 text-xs font-medium text-teal-ink"
                        : "rounded-xl border border-brand-purple/30 bg-brand-purple/10 px-3 py-2 text-xs font-medium text-purple-ink"
                    }
                  >
                    {booking.giftRecipientNotified
                      ? ar
                        ? `تم إرسال رسالة الهدية عبر واتساب إلى ${booking.giftRecipientName}.`
                        : `The gift message was sent on WhatsApp to ${booking.giftRecipientName}.`
                      : ar
                        ? `تعذّر إرسال واتساب إلى ${booking.giftRecipientName} الآن. الحجز مؤكد.`
                        : `WhatsApp to ${booking.giftRecipientName} could not be sent yet. The booking is confirmed.`}
                  </p>
                ) : null}
              </div>
            ) : null}
          </div>
        ) : null}
        {loaded && !paid ? (
          <p className="mt-4 text-sm text-amber-200/90">
            {ar
              ? "لم يصل تأكيد الدفع بعد — ستتحدث الصفحة تلقائياً خلال لحظات."
              : "Payment confirmation has not arrived yet — this page refreshes automatically."}
          </p>
        ) : null}
        {code && paid ? (
          <a
            href={bookingPdfUrl(code, theme)}
            target="_blank"
            rel="noopener noreferrer"
            className="booking-success-download mt-6 inline-flex rounded-2xl border border-slate-900 bg-slate-900 px-6 py-3 text-sm font-semibold shadow-md transition hover:bg-slate-800"
          >
            {ar ? "تحميل التذكرة (PDF)" : "Download ticket (PDF)"}
          </a>
        ) : null}
        {paid && booking?.inviteUrl ? (
          <div className="mt-5 space-y-3 rounded-2xl border border-cyan-400/25 bg-cyan-500/10 p-4 text-start">
            <p className="text-sm font-semibold text-cyan-100">
              {ar ? "شارك رابط الدعوة مع أصدقائك" : "Share the invite link with friends"}
            </p>
            <input
              readOnly
              value={booking.inviteUrl}
              className="w-full rounded-lg border border-white/10 bg-black/40 px-3 py-2 text-xs text-white"
              onClick={(e) => e.currentTarget.select()}
            />
            {booking.whatsappUrl ? (
              <a
                href={booking.whatsappUrl}
                data-track="payment_success_share_whatsapp"
                data-track-share="group_invite"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex rounded-full bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white"
              >
                {ar ? "مشاركة واتساب" : "Share on WhatsApp"}
              </a>
            ) : null}
          </div>
        ) : null}
        <div className="mt-8 flex flex-col items-center gap-3 text-sm">
          <Link href={localizedPath(locale, "/account/bookings")} className="text-cyan-300 hover:text-cyan-100">
            {ar ? "حجوزاتي" : "My bookings"}
          </Link>
          <Link href={localizedPath(locale, "/activities")} className="text-violet-300 hover:text-violet-100">
            {ar ? "العودة للأنشطة" : "Back to activities"}
          </Link>
        </div>
      </div>
    </div>
  );
}

export function PaymentResultView(): React.ReactElement {
  return (
    <Suspense
      fallback={
        <div className={siteContainer}>
          <div className={`${pageBottom} mx-auto max-w-lg py-16 text-center text-slate-400`}>
            Loading…
          </div>
        </div>
      }
    >
      <PaymentSuccessContent />
    </Suspense>
  );
}
