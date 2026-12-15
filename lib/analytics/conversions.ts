import type { AnalyticsItem, BookingType, LeadType } from "@/lib/analytics/events";
import { ITEM_BRAND, itemId } from "@/lib/analytics/items";
import {
  ANALYTICS_CURRENCY,
  rememberCheckout,
  safeTrack,
  setHashedUserData,
  track,
  trackPurchaseOnce,
  type PendingCheckout,
} from "@/lib/analytics/track";
import { parsePriceAmount } from "@/lib/booking";
import type { InquiryPayload as CheckoutPayload } from "@/types/api";
import type { BookingCheckoutResult } from "@/types/payment";

/* Conversion tracking called from the service layer (services/*.ts), so every
 * form that submits through them is measured without touching the component. */

interface LeadLike {
  type: string;
  source?: string;
  title?: string;
  event_type?: string;
  event_offering_id?: number;
  event_package_ids?: number[];
  equipment_offering_id?: number;
  equipment_package_ids?: number[];
  activity_id?: number;
  email?: string;
  phone?: string;
}

function leadTypeOf(payload: LeadLike): LeadType {
  const source = (payload.source ?? "").toLowerCase();
  if (source.includes("annual") || source.includes("landing")) return "corporate_landing";
  if (source.includes("partner")) return "partner_application";
  if (payload.equipment_offering_id || source.includes("equipment")) return "equipment_request";
  if (payload.event_offering_id) return "event_package";
  if (payload.type === "service" || payload.type === "event_booking" || source.includes("event")) return "event_request";
  if (payload.activity_id || payload.type === "booking") return "activity_inquiry";
  return "contact";
}

function leadItemId(payload: LeadLike): string | undefined {
  if (payload.equipment_offering_id) return itemId.equipment(payload.equipment_offering_id, payload.equipment_package_ids?.[0]);
  if (payload.event_offering_id) return itemId.event(payload.event_offering_id, payload.event_package_ids?.[0]);
  if (payload.activity_id) return itemId.activity(payload.activity_id);
  return undefined;
}

/** generate_lead for every successful inquiry / request form. */
export function trackLead(payload: LeadLike): void {
  safeTrack(() => {
    const id = leadItemId(payload);
    track("generate_lead", {
      lead_type: leadTypeOf(payload),
      form_id: payload.source || payload.type,
      ...(id ? { item_id: id } : {}),
      ...(payload.title ? { item_name: payload.title } : {}),
      currency: ANALYTICS_CURRENCY,
    });
  });
  void setHashedUserData({ email: payload.email, phone: payload.phone });
}

function checkoutItem(kind: BookingType, payload: CheckoutPayload, result: BookingCheckoutResult, value: number): AnalyticsItem {
  const name =
    result.activity?.title || payload.title || payload.event_slug || `${kind} booking`;
  const id =
    kind === "activity" && payload.activity_id
      ? itemId.activity(payload.activity_id)
      : kind === "event" && payload.event_offering_id
        ? itemId.event(payload.event_offering_id, payload.event_package_ids?.[0])
        : kind === "equipment" && payload.equipment_offering_id
          ? itemId.equipment(payload.equipment_offering_id, payload.equipment_package_ids?.[0])
          : `${kind}_${result.activity?.slug ?? payload.event_slug ?? "unknown"}`;
  return {
    item_id: id,
    item_name: name,
    item_brand: ITEM_BRAND,
    item_category: kind,
    price: value,
    quantity: 1,
    ...(payload.coupon_code ? { coupon: payload.coupon_code } : {}),
    google_business_vertical: "retail",
  };
}

/**
 * After the API accepted a booking: begin_checkout + add_payment_info, then
 *  • gateway redirect / Geidea session → remember cart; /payment/success sends `purchase`
 *  • confirmed immediately            → send `purchase` now
 */
export function trackCheckoutSubmitted(
  kind: BookingType,
  payload: CheckoutPayload,
  result: BookingCheckoutResult,
): void {
  safeTrack(() => {
    const value = parsePriceAmount(result.totalAmount ?? payload.total_amount ?? "");
    const items = [checkoutItem(kind, payload, result, value)];
    const guests = (payload.adults ?? 0) + (payload.children ?? 0) || payload.guests_count || undefined;
    const checkout: PendingCheckout = {
      booking_type: kind,
      items,
      value,
      coupon: payload.coupon_code,
      payment_type: result.paymentMethod ?? payload.payment_method,
      booking_date: payload.booking_date ?? payload.preferred_date,
      guests,
      is_gift: payload.is_gift,
      is_group: payload.is_group,
    };

    track("begin_checkout", {
      ecommerce: { currency: ANALYTICS_CURRENCY, value, items, ...(checkout.coupon ? { coupon: checkout.coupon } : {}) },
      booking_type: kind,
      booking_date: checkout.booking_date,
      guests,
      is_gift: payload.is_gift,
      is_group: payload.is_group,
    });
    if (checkout.payment_type) {
      track("add_payment_info", {
        ecommerce: { currency: ANALYTICS_CURRENCY, value, items, payment_type: checkout.payment_type },
        booking_type: kind,
      });
    }

    const code = result.confirmationCode ?? (result.id ? String(result.id) : "");
    const goesToGateway = Boolean((result.requiresRedirect && result.checkoutUrl) || result.sessionId);
    if (!code) return;
    if (goesToGateway) {
      rememberCheckout(code, checkout);
    } else {
      trackPurchaseOnce(code, checkout, result.paymentStatus);
    }
  });
  void setHashedUserData({ email: payload.email, phone: payload.phone });
}

export function trackCheckoutError(kind: BookingType, error: unknown): void {
  safeTrack(() =>
    track("checkout_error", {
      booking_type: kind,
      error_stage: "submit",
      error_message: (error instanceof Error ? error.message : String(error)).slice(0, 100),
    }),
  );
}
