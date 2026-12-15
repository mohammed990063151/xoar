import type { AnalyticsEventName, AnalyticsEventParams, AnalyticsItem, BookingType } from "@/lib/analytics/events";

declare global {
  interface Window {
    dataLayer?: Record<string, unknown>[];
  }
}

export const ANALYTICS_CURRENCY = "SAR";

const DEBUG_KEY = "xora_analytics_debug";
const PURCHASE_KEY = "xora_purchases_sent";
const CHECKOUT_KEY_PREFIX = "xora_checkout:";

function isBrowser(): boolean {
  return typeof window !== "undefined";
}

/**
 * Debug mode: open any page with `?analytics_debug=1` (persists for the tab).
 * Every push is printed to the console as a table.
 */
export function analyticsDebugEnabled(): boolean {
  if (!isBrowser()) return false;
  try {
    const qs = new URLSearchParams(window.location.search).get("analytics_debug");
    if (qs === "1") sessionStorage.setItem(DEBUG_KEY, "1");
    if (qs === "0") sessionStorage.removeItem(DEBUG_KEY);
    return sessionStorage.getItem(DEBUG_KEY) === "1";
  } catch {
    return false;
  }
}

function pushRaw(payload: Record<string, unknown>): void {
  if (!isBrowser()) return;
  window.dataLayer = window.dataLayer ?? [];
  window.dataLayer.push(payload);
}

/** Push one typed event to the GTM dataLayer. Safe to call during SSR (no-op). */
export function track<K extends AnalyticsEventName>(
  event: K,
  params: AnalyticsEventParams[K],
): void {
  if (!isBrowser()) return;
  const payload = params as unknown as Record<string, unknown>;
  // GA4 rule: clear the previous ecommerce object so items never leak between events.
  if ("ecommerce" in payload) pushRaw({ ecommerce: null });
  pushRaw({ event, ...payload });
  if (analyticsDebugEnabled()) {
    console.groupCollapsed(`%c[analytics] ${event}`, "color:#22d3ee;font-weight:bold");
    console.log(payload);
    console.groupEnd();
  }
}

/** Run a tracking call without ever letting analytics break the UI. */
export function safeTrack(fn: () => void): void {
  try {
    fn();
  } catch (error) {
    if (analyticsDebugEnabled()) console.warn("[analytics] failed", error);
  }
}

export function sumItems(items: AnalyticsItem[]): number {
  return Math.round(items.reduce((sum, i) => sum + (i.price ?? 0) * (i.quantity ?? 1), 0) * 100) / 100;
}

/* ─── Enhanced Conversions (Google Ads) ──────────────────────────────────── */

async function sha256(value: string): Promise<string | undefined> {
  if (!isBrowser() || !window.crypto?.subtle) return undefined;
  const bytes = new TextEncoder().encode(value);
  const digest = await window.crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

/** E.164 (+9665…) as Google requires before hashing. */
function normalizePhone(phone: string): string {
  const digits = phone.replace(/[^\d+]/g, "");
  if (digits.startsWith("+")) return digits;
  if (digits.startsWith("00")) return `+${digits.slice(2)}`;
  if (digits.startsWith("05")) return `+966${digits.slice(1)}`;
  if (digits.startsWith("5") && digits.length === 9) return `+966${digits}`;
  return digits ? `+${digits}` : "";
}

/**
 * Push SHA-256 hashed email/phone as `user_data` (never plain text).
 * GTM: Google Ads conversion tag → "Include user-provided data" → {{DLV - user_data}}.
 */
export async function setHashedUserData(input: { email?: string; phone?: string }): Promise<void> {
  if (!isBrowser()) return;
  try {
    const email = input.email ? normalizeEmail(input.email) : "";
    const phone = input.phone ? normalizePhone(input.phone) : "";
    const [sha256_email_address, sha256_phone_number] = await Promise.all([
      email ? sha256(email) : Promise.resolve(undefined),
      phone ? sha256(phone) : Promise.resolve(undefined),
    ]);
    if (!sha256_email_address && !sha256_phone_number) return;
    pushRaw({
      user_data: {
        ...(sha256_email_address ? { sha256_email_address } : {}),
        ...(sha256_phone_number ? { sha256_phone_number } : {}),
      },
    });
  } catch {
    // Hashing is best-effort.
  }
}

/* ─── Purchase de-duplication & checkout hand-off ────────────────────────── */

function readSentPurchases(): string[] {
  try {
    const raw = localStorage.getItem(PURCHASE_KEY);
    const list = raw ? (JSON.parse(raw) as unknown) : [];
    return Array.isArray(list) ? list.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
}

/** True the first time a transaction id is seen on this browser — refreshes never double count. */
export function claimPurchase(transactionId: string): boolean {
  if (!isBrowser() || !transactionId) return false;
  const sent = readSentPurchases();
  if (sent.includes(transactionId)) return false;
  try {
    localStorage.setItem(PURCHASE_KEY, JSON.stringify([...sent, transactionId].slice(-50)));
  } catch {
    // Storage full / disabled — GA4 still de-duplicates on transaction_id.
  }
  return true;
}

export interface PendingCheckout {
  booking_type: BookingType;
  items: AnalyticsItem[];
  value: number;
  coupon?: string;
  payment_type?: string;
  booking_date?: string;
  guests?: number;
  is_gift?: boolean;
  is_group?: boolean;
}

/** Remember what was in the cart so /payment/success can report full items after a gateway redirect. */
export function rememberCheckout(confirmationCode: string, checkout: PendingCheckout): void {
  if (!isBrowser() || !confirmationCode) return;
  try {
    localStorage.setItem(`${CHECKOUT_KEY_PREFIX}${confirmationCode}`, JSON.stringify(checkout));
  } catch {
    // ignore
  }
}

export function recallCheckout(confirmationCode: string): PendingCheckout | null {
  if (!isBrowser() || !confirmationCode) return null;
  try {
    const raw = localStorage.getItem(`${CHECKOUT_KEY_PREFIX}${confirmationCode}`);
    return raw ? (JSON.parse(raw) as PendingCheckout) : null;
  } catch {
    return null;
  }
}

export function forgetCheckout(confirmationCode: string): void {
  if (!isBrowser()) return;
  try {
    localStorage.removeItem(`${CHECKOUT_KEY_PREFIX}${confirmationCode}`);
  } catch {
    // ignore
  }
}

/** Fire `purchase` exactly once per confirmation code. */
export function trackPurchaseOnce(
  transactionId: string,
  checkout: PendingCheckout,
  paymentStatus?: string,
): void {
  if (!claimPurchase(transactionId)) return;
  track("purchase", {
    ecommerce: {
      transaction_id: transactionId,
      currency: ANALYTICS_CURRENCY,
      value: checkout.value,
      items: checkout.items,
      ...(checkout.coupon ? { coupon: checkout.coupon } : {}),
      ...(checkout.payment_type ? { payment_type: checkout.payment_type } : {}),
    },
    booking_type: checkout.booking_type,
    booking_date: checkout.booking_date,
    guests: checkout.guests,
    is_gift: checkout.is_gift,
    is_group: checkout.is_group,
    payment_status: paymentStatus,
  });
  forgetCheckout(transactionId);
}
