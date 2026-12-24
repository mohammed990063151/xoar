import { getApiBaseUrl } from "@/lib/api-base";
import type { Locale } from "@/lib/i18n";
import { saveFormProfile } from "@/lib/form-profile-cookie";
import type { BookingCheckoutResult, PaymentConfig } from "@/types/payment";
import type { InquiryPayload } from "@/types/api";
import { getCustomerToken } from "@/services/customerService";
import { parseApiError } from "@/lib/parse-api-error";
import type { BookingType } from "@/lib/analytics/events";
import { trackCheckoutError, trackCheckoutSubmitted } from "@/lib/analytics/conversions";

async function parseJson<T>(res: Response, locale: Locale = "ar"): Promise<T> {
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    const fallback =
      locale === "ar" ? "تعذّر إتمام الحجز. حاول مرة أخرى." : "Booking failed. Please try again.";
    throw new Error(parseApiError(err, fallback, fallback, locale));
  }
  return res.json() as Promise<T>;
}

/** POST a paid booking to Laravel and report it to analytics (begin_checkout → purchase). */
async function submitCheckout(
  type: "booking" | "equipment_booking" | "event_booking",
  kind: BookingType,
  payload: InquiryPayload,
): Promise<BookingCheckoutResult> {
  const token = getCustomerToken();
  const headers: HeadersInit = {
    Accept: "application/json",
    "Content-Type": "application/json",
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const locale = (payload.locale === "en" ? "en" : "ar") as Locale;
  try {
    const res = await fetch(`${getApiBaseUrl()}/api/inquiries`, {
      method: "POST",
      headers,
      body: JSON.stringify({ ...payload, type }),
    });
    const json = await parseJson<{ data: BookingCheckoutResult }>(res, locale);

    saveFormProfile({
      name: payload.name,
      email: payload.email,
      phone: payload.phone,
    });

    trackCheckoutSubmitted(kind, payload, json.data);
    return json.data;
  } catch (error) {
    trackCheckoutError(kind, error);
    throw error;
  }
}

export const paymentService = {
  async getConfig(locale: Locale): Promise<PaymentConfig> {
    const res = await fetch(`${getApiBaseUrl()}/api/payments/${locale}/config`, {
      headers: { Accept: "application/json" },
      cache: "no-store",
    });
    const json = await parseJson<{ data: PaymentConfig }>(res, locale);
    return json.data;
  },

  /** Pre-checkout eligibility — grey out Tamara when false; timeout defaults to eligible. */
  async checkTamaraEligibility(input: {
    amount: number;
    currency?: string;
    phone?: string;
    email?: string;
  }): Promise<boolean> {
    try {
      const res = await fetch(`${getApiBaseUrl()}/api/payments/tamara/eligibility`, {
        method: "POST",
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json",
        },
        body: JSON.stringify(input),
        cache: "no-store",
      });
      if (!res.ok) return true;
      const json = (await res.json()) as { data?: { eligible?: boolean } };
      return json.data?.eligible !== false;
    } catch {
      return true;
    }
  },

  /** Tabby background pre-scoring: the reason Tabby is unavailable, or null (also on any error). */
  async checkTabbyEligibility(input: {
    amount: number;
    phone: string;
    email: string;
    locale: Locale;
  }): Promise<string | null> {
    try {
      const res = await fetch(`${getApiBaseUrl()}/api/payments/tabby/eligibility`, {
        method: "POST",
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json",
        },
        body: JSON.stringify(input),
        cache: "no-store",
      });
      if (!res.ok) return null;
      const json = (await res.json()) as { data?: { eligible?: boolean; message?: string | null } };
      return json.data?.eligible === false ? (json.data.message ?? null) : null;
    } catch {
      return null;
    }
  },

  async submitBooking(payload: InquiryPayload): Promise<BookingCheckoutResult> {
    return submitCheckout("booking", "activity", payload);
  },

  async submitEquipmentBooking(payload: InquiryPayload): Promise<BookingCheckoutResult> {
    return submitCheckout("equipment_booking", "equipment", payload);
  },

  async submitEventBooking(payload: InquiryPayload): Promise<BookingCheckoutResult> {
    return submitCheckout("event_booking", "event", payload);
  },

  async getBookingStatus(code: string): Promise<BookingCheckoutResult> {
    const res = await fetch(
      `${getApiBaseUrl()}/api/bookings/${encodeURIComponent(code)}`,
      { headers: { Accept: "application/json" }, cache: "no-store" },
    );
    const json = await parseJson<{ data: BookingCheckoutResult }>(res);
    return json.data;
  },
};
