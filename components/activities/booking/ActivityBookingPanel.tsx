"use client";
import { BrandCross } from "@/components/brand/BrandCross";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import { BookingDatePicker } from "@/components/activities/booking/BookingDatePicker";
import {
  GiftBookingModal,
  type GiftRecipientDetails,
} from "@/components/activities/booking/GiftBookingModal";
import {
  bookableIsoDaysInRange,
  formatDisplayDate,
  formatMoney,
  parsePriceAmount,
  toIsoDate,
} from "@/lib/booking";
import {
  activityUsesFlexibleDurations,
  calculateGuestBookingTotal,
  durationOptionUnitPrices,
  formatDurationLabel,
  formatTime12h,
  formatTimeRange12h,
  groupSlotsByShifts,
  guestUnitPricesForDate,
  resolveAvailableTimesForDate,
  resolveBookableDays,
  resolveBookableIsoSet,
  resolveDayWindows,
  resolveDurationOptions,
  type LiveBookingSlot,
} from "@/lib/activity-schedule";
import { bookingLabels, giftConfirmedMessage } from "@/lib/booking-labels";
import type { Activity, ActivityBookingSlot, ActivityDurationOption } from "@/types/api";
import type { Locale } from "@/lib/i18n";
import { BookingInvoiceCard } from "@/components/booking/BookingInvoiceCard";
import { normalizeStorageImageUrl } from "@/lib/image-url";
import { bookingPdfUrl } from "@/lib/booking-pdf-url";
import { getApiBaseUrl } from "@/lib/api-base";
import { useDocumentTheme } from "@/hooks/useDocumentTheme";
import { localizedPath } from "@/lib/i18n";
import { customerService } from "@/services/customerService";
import type { Customer } from "@/types/customer";
import { paymentService } from "@/services/paymentService";
import { formProfileDefaults } from "@/lib/form-profile-cookie";
import { couponService, type CouponValidationResult } from "@/services/couponService";
import type { PaymentConfig, PaymentMethodOption } from "@/types/payment";
import { GeideaWordmark, PaymentBrandMark } from "@/components/payment/PaymentBrandMark";
import { TabbySnippet } from "@/components/payment/TabbySnippet";
import { useTabbyUnavailableReason } from "@/hooks/useTabbyEligibility";
import { GeideaPaymentModal, type GeideaPaymentSession } from "@/components/payment/GeideaPaymentModal";

type BookingMode = "self" | "gift";

export interface BookingScheduleSelection {
  dateFrom: string;
  dateTo: string;
  bookingTime: string;
}

interface ActivityBookingPanelProps {
  readonly activity: Activity;
  readonly locale: Locale;
  readonly giftBookingEnabled?: boolean;
  /** When true, this checkout is a paid group booking (invite after payment). */
  readonly forceGroup?: boolean;
  readonly onScheduleChange?: (schedule: BookingScheduleSelection) => void;
  /** Party size shared with group-invite panel (drives booking total). */
  readonly partySize?: number;
  readonly onPartySizeChange?: (count: number) => void;
}

function GuestStepper({
  label,
  value,
  min,
  max,
  onChange,
}: {
  readonly label: string;
  readonly value: number;
  readonly min: number;
  readonly max: number;
  readonly onChange: (n: number) => void;
}): React.ReactElement {
  return (
    <div className="flex items-center justify-between rounded-xl border border-white/10 bg-black/30 px-3 py-2.5">
      <span className="text-sm text-slate-300">{label}</span>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => onChange(Math.max(min, value - 1))}
          className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 text-lg text-white hover:bg-white/10"
          aria-label="-"
        >
          −
        </button>
        <span className="min-w-[2ch] text-center font-semibold text-white">{value}</span>
        <button
          type="button"
          onClick={() => onChange(Math.min(max, value + 1))}
          className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 text-lg text-white hover:bg-white/10"
          aria-label="+"
        >
          +
        </button>
      </div>
    </div>
  );
}

function StepBadge({ n }: { readonly n: number }): React.ReactElement {
  return (
    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-brand-purple/30 text-xs text-purple-ink">
      {n}
    </span>
  );
}

export function ActivityBookingPanel({
  activity,
  locale,
  giftBookingEnabled = true,
  forceGroup = false,
  onScheduleChange,
  partySize,
  onPartySizeChange,
}: ActivityBookingPanelProps): React.ReactElement {
  const labels = bookingLabels(locale);
  const ar = locale === "ar";
  const theme = useDocumentTheme();
  const bookableDays = useMemo(() => resolveBookableDays(activity, 90), [activity]);
  const bookableIsoSet = useMemo(() => resolveBookableIsoSet(activity, 90), [activity]);
  const [bookingMode, setBookingMode] = useState<BookingMode>("self");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  useEffect(() => {
    if (bookableDays.length === 0) {
      if (dateFrom || dateTo) {
        setDateFrom("");
        setDateTo("");
      }
      return;
    }
    const firstIso = toIsoDate(bookableDays[0]);
    if (!dateFrom || !bookableIsoSet.has(dateFrom)) {
      setDateFrom(firstIso);
      setDateTo(firstIso);
      return;
    }
    if (dateTo && !bookableIsoSet.has(dateTo)) {
      setDateTo(dateFrom);
    }
  }, [bookableDays, bookableIsoSet, dateFrom, dateTo]);
  const selectedDate = useMemo(() => {
    const iso = dateFrom || (bookableDays[0] ? toIsoDate(bookableDays[0]) : toIsoDate(new Date()));
    return new Date(`${iso}T12:00:00`);
  }, [dateFrom, bookableDays]);
  const selectedDays = useMemo(
    () => bookableIsoDaysInRange(dateFrom, dateTo || dateFrom, bookableIsoSet),
    [dateFrom, dateTo, bookableIsoSet],
  );
  const dayCount = Math.max(1, selectedDays.length);
  const [adults, setAdults] = useState(1);
  const [children, setChildren] = useState(0);

  useEffect(() => {
    if (typeof partySize === "number" && partySize >= 1 && partySize !== adults) {
      setAdults(partySize);
    }
  }, [partySize, adults]);

  const localTimes = useMemo(
    () => resolveAvailableTimesForDate(activity, selectedDate),
    [activity, selectedDate],
  );
  const staticDurationOptions = useMemo(() => resolveDurationOptions(activity), [activity]);
  const isFlexibleBooking = useMemo(() => activityUsesFlexibleDurations(activity), [activity]);
  const [liveSlots, setLiveSlots] = useState<LiveBookingSlot[] | null>(null);
  const [liveWindows, setLiveWindows] = useState<unknown[] | null>(null);
  const [liveDurationOptions, setLiveDurationOptions] = useState<ActivityDurationOption[] | null>(null);
  const [slotsLoading, setSlotsLoading] = useState(false);
  const [selectedDuration, setSelectedDuration] = useState<number | null>(
    () => staticDurationOptions[0]?.minutes ?? null,
  );

  const durationOptions = liveDurationOptions?.length ? liveDurationOptions : staticDurationOptions;

  useEffect(() => {
    if (!isFlexibleBooking) {
      setSelectedDuration(null);
      return;
    }
    setSelectedDuration((current) => {
      if (current !== null && durationOptions.some((o) => o.minutes === current)) {
        return current;
      }
      return durationOptions[0]?.minutes ?? null;
    });
  }, [durationOptions, isFlexibleBooking]);

  useEffect(() => {
    const iso = dateFrom;
    if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) {
      setLiveSlots(null);
      setLiveWindows(null);
      setLiveDurationOptions(null);
      return;
    }

    let cancelled = false;
    setSlotsLoading(true);
    const url = `${getApiBaseUrl()}/api/activities/${locale}/${encodeURIComponent(activity.slug)}/slots?date=${iso}`;
    fetch(url)
      .then(async (res) => {
        if (!res.ok) throw new Error("slots");
        return (await res.json()) as {
          data?: {
            slots?: ActivityBookingSlot[];
            windows?: unknown[];
            day_windows?: unknown[];
            durationOptions?: ActivityDurationOption[];
            duration_options?: ActivityDurationOption[];
            bookingMode?: string;
            booking_mode?: string;
          };
        };
      })
      .then((json) => {
        if (cancelled) return;
        const slots = (json.data?.slots ?? []).map((slot) => ({
          ...slot,
          time: String(slot.time ?? "").slice(0, 5),
        }));
        setLiveSlots(slots);
        setLiveWindows(json.data?.windows ?? json.data?.day_windows ?? null);
        const apiOptions = json.data?.durationOptions ?? json.data?.duration_options ?? null;
        setLiveDurationOptions(Array.isArray(apiOptions) && apiOptions.length > 0 ? apiOptions : null);
      })
      .catch(() => {
        if (!cancelled) {
          setLiveSlots(null);
          setLiveWindows(null);
          setLiveDurationOptions(null);
        }
      })
      .finally(() => {
        if (!cancelled) setSlotsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [activity.slug, dateFrom, locale]);

  const allSlotOptions = useMemo((): LiveBookingSlot[] => {
    if (liveSlots && liveSlots.length > 0) return liveSlots;
    return localTimes.map((time) => ({
      time,
      available: true,
      seatsLeft: null,
      capacity: null,
      adultPrice: "",
      childPrice: "",
      adultPriceAmount: undefined,
      childPriceAmount: undefined,
    }));
  }, [liveSlots, localTimes]);

  const slotOptions = useMemo((): LiveBookingSlot[] => {
    if (!isFlexibleBooking || selectedDuration === null) return allSlotOptions;
    return allSlotOptions
      .map((slot) => {
        const availableList = Array.isArray(slot.availableDurations) ? slot.availableDurations : null;
        const ok =
          availableList === null
            ? slot.available !== false
            : availableList.includes(selectedDuration);
        return {
          ...slot,
          available: ok,
          seatsLeft: ok ? slot.seatsLeft : 0,
        };
      })
      .filter((slot) => {
        // Keep unavailable starts visible as disabled when they exist in the day,
        // but drop starts that never support this duration if API provided lists.
        if (!Array.isArray(slot.availableDurations) && !Array.isArray(slot.blockedDurations)) {
          return true;
        }
        const availableList = slot.availableDurations ?? [];
        const blockedList = slot.blockedDurations ?? [];
        return availableList.includes(selectedDuration) || blockedList.includes(selectedDuration);
      });
  }, [allSlotOptions, isFlexibleBooking, selectedDuration]);

  const shiftGroups = useMemo(() => {
    const windows = liveWindows ?? resolveDayWindows(activity);
    return groupSlotsByShifts(slotOptions, windows);
  }, [activity, liveWindows, slotOptions]);

  const showShiftGroups = shiftGroups.length > 1;

  const [selectedTime, setSelectedTime] = useState("");
  useEffect(() => {
    const firstOpen = slotOptions.find((s) => s.available !== false)?.time ?? slotOptions[0]?.time ?? "";
    setSelectedTime((current) => {
      const stillValid = slotOptions.some((s) => s.time === current && s.available !== false);
      return stillValid ? current : firstOpen;
    });
  }, [slotOptions]);

  const selectedSlot = useMemo(
    () => slotOptions.find((s) => s.time === selectedTime) ?? null,
    [slotOptions, selectedTime],
  );

  const selectedDurationOption = useMemo(
    () =>
      selectedDuration === null
        ? null
        : durationOptions.find((o) => o.minutes === selectedDuration) ?? null,
    [durationOptions, selectedDuration],
  );

  const dayPrices = useMemo(() => guestUnitPricesForDate(activity, selectedDate), [activity, selectedDate]);
  const durationPrices = selectedDurationOption
    ? durationOptionUnitPrices(selectedDurationOption)
    : null;
  const adultUnit =
    durationPrices && durationPrices.adult > 0
      ? durationPrices.adult
      : typeof selectedSlot?.adultPriceAmount === "number" && selectedSlot.adultPriceAmount > 0
        ? selectedSlot.adultPriceAmount
        : dayPrices.adult;
  const childUnit =
    durationPrices && durationPrices.adult > 0
      ? durationPrices.child
      : typeof selectedSlot?.childPriceAmount === "number" && selectedSlot.childPriceAmount >= 0
        ? selectedSlot.childPriceAmount
        : dayPrices.child;
  const unitPrice = adultUnit > 0 ? adultUnit : parsePriceAmount(activity.displayPrice ?? activity.price);

  const seatsLeft = selectedSlot?.seatsLeft ?? null;
  const maxParty =
    seatsLeft !== null && seatsLeft !== undefined ? Math.max(1, seatsLeft) : 30;

  useEffect(() => {
    if (adults + children > maxParty) {
      const nextAdults = Math.min(adults, maxParty);
      const nextChildren = Math.max(0, maxParty - nextAdults);
      if (nextAdults !== adults) setAdults(nextAdults);
      if (nextChildren !== children) setChildren(nextChildren);
    }
  }, [maxParty, adults, children]);

  const [giftDetails, setGiftDetails] = useState<GiftRecipientDetails | null>(null);
  const [giftModalOpen, setGiftModalOpen] = useState(false);
  const [paymentConfig, setPaymentConfig] = useState<PaymentConfig | null>(null);
  const [paymentMethod, setPaymentMethod] = useState("");
  const [checkoutPhone, setCheckoutPhone] = useState("");
  const [checkoutEmail, setCheckoutEmail] = useState("");
  const [tamaraEligible, setTamaraEligible] = useState(true);
  const [geideaSession, setGeideaSession] = useState<GeideaPaymentSession | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);
  const [confirmationCode, setConfirmationCode] = useState("");
  const [pdfUrl, setPdfUrl] = useState("");
  const [groupInviteUrl, setGroupInviteUrl] = useState<string | null>(null);
  const [groupWhatsappUrl, setGroupWhatsappUrl] = useState<string | null>(null);
  const [couponInput, setCouponInput] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState<CouponValidationResult | null>(null);
  const [couponError, setCouponError] = useState("");
  const [couponLoading, setCouponLoading] = useState(false);
  const [customer, setCustomer] = useState<Customer | null>(null);
  const [authChecking, setAuthChecking] = useState(true);

  const loginReturnPath = localizedPath(locale, `/activities/${activity.slug}#book`);
  const loginHref = `${localizedPath(locale, "/account/login")}?returnTo=${encodeURIComponent(loginReturnPath)}`;
  const registerHref = `${localizedPath(locale, "/account/login")}?mode=register&returnTo=${encodeURIComponent(loginReturnPath)}`;

  const isGift = bookingMode === "gift";
  const giftReady = isGift && giftDetails !== null;
  const showBookingSteps = bookingMode === "self" || giftReady;
  const dateStepNum = isGift ? 2 : 1;
  const checkoutStepNum = isGift ? 3 : 2;
  const isGroupParty = forceGroup || adults >= 2;

  const [serverQuote, setServerQuote] = useState<{ key: string; total: number; discount: number } | null>(null);
  const quoteCode = appliedCoupon?.valid ? appliedCoupon.code : "";
  const quoteKey = `${dateFrom}|${dateTo || dateFrom}|${adults}|${children}|${quoteCode}|${selectedTime}|${selectedDuration ?? ""}`;

  useEffect(() => {
    if (!dateFrom || !/^\d{4}-\d{2}-\d{2}$/.test(dateFrom)) return;
    if (isFlexibleBooking && !selectedDuration) return;
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      const params = new URLSearchParams({
        from: dateFrom,
        to: dateTo || dateFrom,
        adults: String(adults),
        children: String(children),
      });
      if (quoteCode) params.set("code", quoteCode);
      if (selectedTime) params.set("time", selectedTime);
      if (selectedDuration) params.set("duration_minutes", String(selectedDuration));
      fetch(
        `${getApiBaseUrl()}/api/activities/${locale}/${encodeURIComponent(activity.slug)}/quote?${params.toString()}`,
        { headers: { Accept: "application/json" }, signal: controller.signal },
      )
        .then(async (res) => {
          if (!res.ok) throw new Error("quote");
          return (await res.json()) as { data?: { total?: number; discount?: number } };
        })
        .then((json) => {
          if (typeof json.data?.total === "number") {
            setServerQuote({ key: quoteKey, total: json.data.total, discount: json.data.discount ?? 0 });
          }
        })
        .catch(() => undefined);
    }, 250);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [
    activity.slug,
    adults,
    children,
    dateFrom,
    dateTo,
    isFlexibleBooking,
    locale,
    quoteCode,
    quoteKey,
    selectedDuration,
    selectedTime,
  ]);

  const quoteReady = serverQuote !== null && serverQuote.key === quoteKey;
  const subtotal = calculateGuestBookingTotal(adultUnit || unitPrice, childUnit, adults, children, dayCount);
  const discountAmount = quoteReady
    ? serverQuote.discount
    : appliedCoupon?.valid && typeof appliedCoupon.discount === "number"
      ? appliedCoupon.discount
      : 0;
  const total = quoteReady
    ? serverQuote.total
    : appliedCoupon?.valid && typeof appliedCoupon.total === "number"
      ? appliedCoupon.total
      : subtotal;
  const totalLabel =
    quoteReady || unitPrice > 0
      ? formatMoney(total, locale)
      : (activity.displayPrice ?? activity.price ?? "—");

  const paymentMethods: PaymentMethodOption[] = paymentConfig?.methods ?? [];
  const livePayments = paymentConfig?.liveMode ?? false;
  const guestDefaults = formProfileDefaults({
    name: customer?.name,
    email: customer?.email,
    phone: customer?.phone ?? undefined,
    city: customer?.city ?? undefined,
  });

  useEffect(() => {
    onScheduleChange?.({
      dateFrom,
      dateTo: dateTo || dateFrom,
      bookingTime: selectedTime,
    });
  }, [dateFrom, dateTo, selectedTime, onScheduleChange]);

  useEffect(() => {
    paymentService.getConfig(locale).then((config) => {
      setPaymentConfig(config);
      if (config.methods[0]) {
        setPaymentMethod(config.methods[0].id);
      }
    });
  }, [locale]);

  useEffect(() => {
    setCheckoutPhone(guestDefaults.phone || "");
    setCheckoutEmail(guestDefaults.email || "");
  }, [guestDefaults.email, guestDefaults.phone]);

  const offersTamara = paymentMethods.some((method) => method.id === "tamara");

  useEffect(() => {
    if (!offersTamara || total <= 0) {
      setTamaraEligible(true);
      return;
    }
    const timer = window.setTimeout(() => {
      void paymentService
        .checkTamaraEligibility({
          amount: total,
          currency: paymentConfig?.currency || "SAR",
          phone: checkoutPhone,
          email: checkoutEmail,
        })
        .then(setTamaraEligible);
    }, 280);
    return () => window.clearTimeout(timer);
  }, [checkoutEmail, checkoutPhone, offersTamara, paymentConfig?.currency, total]);

  const tabbyUnavailable = useTabbyUnavailableReason({
    offered: paymentMethods.some((method) => method.id === "tabby"),
    amount: total,
    phone: checkoutPhone,
    email: checkoutEmail,
    locale,
  });

  /** Why a method cannot be chosen right now, or null when it can. */
  function unavailableReason(methodId: string): string | null {
    if (methodId === "tabby") return tabbyUnavailable;
    if (methodId === "tamara" && !tamaraEligible) {
      return ar
        ? "تمارا غير متاحة لهذا الطلب — استخدم رقمًا سعوديًا (+966) أو طريقة دفع أخرى"
        : "Tamara unavailable — use a Saudi mobile (+966) or another payment method";
    }
    return null;
  }

  useEffect(() => {
    const blocked = (id: string): boolean =>
      (id === "tamara" && !tamaraEligible) || (id === "tabby" && tabbyUnavailable !== null);
    if (blocked(paymentMethod)) {
      const fallback = paymentMethods.find((method) => !blocked(method.id));
      if (fallback) setPaymentMethod(fallback.id);
    }
  }, [paymentMethod, paymentMethods, tabbyUnavailable, tamaraEligible]);

  useEffect(() => {
    let active = true;
    void customerService.me().then((profile) => {
      if (active) {
        setCustomer(profile);
        setAuthChecking(false);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const refreshAuth = () => {
      void customerService.me().then(setCustomer);
    };
    window.addEventListener("focus", refreshAuth);
    return () => window.removeEventListener("focus", refreshAuth);
  }, []);

  useEffect(() => {
    const code = activity.activeCoupon?.code;
    if (!code) return;
    setCouponInput(code);
    setCouponLoading(true);
    couponService
      .validate(locale, activity.slug, code, adults, children, dayCount)
      .then((result) => {
        if (result.valid) {
          setAppliedCoupon(result);
          setCouponError("");
        }
      })
      .catch(() => {
        setAppliedCoupon(null);
      })
      .finally(() => setCouponLoading(false));
  }, [activity.slug, activity.activeCoupon?.code, locale, adults, children, dayCount]);

  async function applyCouponCode(): Promise<void> {
    setCouponError("");
    setCouponLoading(true);
    try {
      const result = await couponService.validate(
        locale,
        activity.slug,
        couponInput,
        adults,
        children,
        dayCount,
      );
      if (!result.valid) {
        setAppliedCoupon(null);
        setCouponError(result.message ?? (ar ? "كود غير صالح" : "Invalid code"));
        return;
      }
      setAppliedCoupon(result);
    } catch {
      setAppliedCoupon(null);
      setCouponError(ar ? "تعذّر التحقق" : "Could not validate");
    } finally {
      setCouponLoading(false);
    }
  }
  function clearCoupon(): void {
    setCouponInput("");
    setAppliedCoupon(null);
    setCouponError("");
  }
  function selectSelfBooking(): void {
    setBookingMode("self");
    setGiftDetails(null);
    setGiftModalOpen(false);
    setError("");
  }
  function setPartyAdults(count: number): void {
    const min = forceGroup ? 2 : 1;
    const n = Math.max(min, Math.min(20, count));
    setAdults(n);
    onPartySizeChange?.(n);
  }
  function selectGiftBooking(): void {
    setBookingMode("gift");
    setGiftModalOpen(true);
    setError("");
  }
  function handleGiftModalClose(): void {
    setGiftModalOpen(false);
    if (!giftDetails) {
      setBookingMode("self");
    }
  }
  function handleGiftSaved(details: GiftRecipientDetails): void {
    setGiftDetails(details);
    setBookingMode("gift");
    setGiftModalOpen(false);
    setError("");
  }
  async function handleSubmit(e: React.FormEvent<HTMLFormElement>): Promise<void> {
    e.preventDefault();
    setError("");
    if (isGift && !giftDetails?.name.trim()) {
      setError(labels.giftRequiredOnSubmit);
      setGiftModalOpen(true);
      return;
    }
    if (!paymentMethod) {
      setError(ar ? "اختر طريقة الدفع." : "Choose a payment method.");
      return;
    }
    if (!dateFrom) {
      setError(ar ? "اختر فترة الحجز." : "Select dates.");
      return;
    }
    if (selectedDays.length < 1) {
      setError(ar ? "لا أيام متاحة." : "No bookable days.");
      return;
    }
    if (isFlexibleBooking && !selectedDuration) {
      setError(ar ? "اختر مدة الحجز." : "Please select a booking duration.");
      return;
    }
    if (isFlexibleBooking && !selectedTime) {
      setError(ar ? "اختر وقت البداية." : "Please select a start time.");
      return;
    }
    setLoading(true);
    const fd = new FormData(e.currentTarget);
    try {
      const result = await paymentService.submitBooking({
        type: "booking",
        activity_id: activity.id,
        locale,
        source: "activity-detail",
        name: String(fd.get("name")),
        email: String(fd.get("email")),
        phone: String(fd.get("phone") || ""),
        booking_date: dateFrom || toIsoDate(selectedDate),
        booking_end_date: (dateTo || dateFrom) || toIsoDate(selectedDate),
        booking_time: selectedTime || undefined,
        duration_minutes: selectedDuration ?? undefined,
        is_gift: isGift,
        gift_recipient_name: isGift ? giftDetails?.name : undefined,
        gift_recipient_phone: isGift ? giftDetails?.phone : undefined,
        gift_recipient_email: isGift ? giftDetails?.email || undefined : undefined,
        gift_message: isGift ? giftDetails?.message || undefined : undefined,
        is_group: isGroupParty,
        adults,
        children,
        total_amount: totalLabel,
        coupon_code: appliedCoupon?.valid ? appliedCoupon.code : undefined,
        payment_method: paymentMethod,
        message: [
          isGift && giftDetails
            ? `${labels.giftBooking}: ${giftDetails.name} (${giftDetails.phone})`
            : null,
          isGift && giftDetails?.message ? `${labels.giftMessage}: ${giftDetails.message}` : null,
          isGroupParty ? `${labels.groupBadge}: ${adults} ${ar ? "أشخاص" : "people"}` : null,
          `${labels.adults}: ${adults}`,
          `${labels.children}: ${children}`,
          `${ar ? "الفترة" : "Period"}: ${dateFrom}${(dateTo || dateFrom) !== dateFrom ? ` → ${dateTo || dateFrom}` : ""} (${dayCount} ${ar ? "يوم" : "day(s)"})`,
          selectedDuration
            ? `${labels.selectDuration}: ${formatDurationLabel(selectedDuration, locale, selectedDurationOption?.label)}`
            : null,
          selectedTime ? `${labels.selectTime}: ${formatTime12h(selectedTime)}` : "",
        ]
          .filter(Boolean)
          .join(" · "),
      });
      if (result.sessionId && result.confirmationCode) {
        const charged = parsePriceAmount(result.totalAmount ?? "");
        setGeideaSession({
          sessionId: result.sessionId,
          confirmationCode: result.confirmationCode,
          checkoutUrl: result.checkoutUrl,
          amountLabel: charged > 0 ? formatMoney(charged, locale) : totalLabel,
        });
        return;
      }
      if (result.requiresRedirect && result.checkoutUrl) {
        window.location.href = result.checkoutUrl;
        return;
      }
      const code = result.confirmationCode ?? `XRA${result.id}`;
      setConfirmationCode(code);
      setPdfUrl(result.pdfUrl ?? bookingPdfUrl(code, theme));
      setGroupInviteUrl(result.inviteUrl ?? null);
      setGroupWhatsappUrl(result.whatsappUrl ?? null);
      setSuccess(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : ar ? "تعذّر إتمام الحجز" : "Booking failed");
    } finally {
      setLoading(false);
    }
  }
  if (success) {
    const heroImage = activity.image_url ? normalizeStorageImageUrl(activity.image_url) : undefined;
    return (
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        className="booking-success-panel rounded-3xl border border-brand-teal/30 bg-gradient-to-b from-brand-teal/40 to-slate-950 p-4 text-center sm:p-6"
      >
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-brand-teal/20 text-2xl text-teal-ink">
          ✓
        </div>
        <h2 className="mt-4 text-xl font-bold text-white">{labels.successTitle}</h2>
        <p className="mt-2 text-sm text-slate-400">
          {giftReady ? labels.successGiftSubtitle : labels.successSubtitle}
        </p>
        <div className="mx-auto mt-6 max-w-md">
          <BookingInvoiceCard
            locale={locale}
            confirmationCode={confirmationCode}
            activityTitle={activity.title}
            activityImage={heroImage}
            bookingDate={dateFrom}
            bookingDateTo={dateTo || dateFrom}
            bookingTime={selectedTime || undefined}
            guests={adults + children}
            totalAmount={totalLabel}
            isGift={giftReady}
            isGroup={isGroupParty}
            isPaid
          />
          {giftReady && giftDetails ? (
            <p className="mt-3 text-start text-xs font-medium text-purple-ink">
              {giftConfirmedMessage(locale, giftDetails.name)}
            </p>
          ) : null}
        </div>
        {confirmationCode ? (
          <a
            href={bookingPdfUrl(confirmationCode, theme)}
            download
            target="_blank"
            rel="noopener noreferrer"
            className="booking-success-download mt-6 inline-flex w-full max-w-md items-center justify-center gap-2 rounded-2xl border border-slate-900 bg-slate-900 py-3.5 text-sm font-semibold shadow-md transition hover:bg-slate-800"
          >
            <span aria-hidden>⬇</span>
            {labels.downloadPdf}
          </a>
        ) : null}
        {groupInviteUrl ? (
          <div className="mt-5 space-y-3 rounded-2xl border border-brand-teal/25 bg-brand-teal/10 p-4 text-start">
            <p className="text-sm font-semibold text-teal-ink">
              {ar
                ? "تم الدفع — شارك رابط الدعوة مع أصدقائك"
                : "Paid — share the invite link with friends"}
            </p>
            <input
              readOnly
              value={groupInviteUrl}
              className="w-full rounded-lg border border-white/10 bg-black/40 px-3 py-2 text-xs text-white"
              onClick={(e) => e.currentTarget.select()}
            />
            {groupWhatsappUrl ? (
              <a
                href={groupWhatsappUrl}
                data-track="booking_success_share_whatsapp"
                data-track-share="group_invite"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex rounded-full bg-brand-teal px-4 py-2.5 text-sm font-semibold text-white"
              >
                {ar ? "مشاركة واتساب" : "Share on WhatsApp"}
              </a>
            ) : null}
          </div>
        ) : isGroupParty ? (
          <p className="mt-5 text-xs text-purple-ink">
            {ar
              ? "رابط الدعوة يظهر بعد تأكيد الدفع. إن لم يظهر، راجع مجموعاتك في الحساب."
              : "The invite link appears after payment is confirmed. Otherwise check My Groups in your account."}
          </p>
        ) : null}
      </motion.div>
    );
  }
  return (
    <div
      id="book"
      className="booking-panel scroll-mt-24 rounded-3xl border border-brand-purple/20 bg-gradient-to-b from-slate-900/95 via-slate-950/98 to-slate-950 p-4 shadow-2xl shadow-black/40 ring-1 ring-white/5 sm:p-6"
    >
      <div className="flex flex-col gap-3 border-b border-white/10 pb-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0 space-y-2">
          <p className="line-clamp-2 text-sm font-semibold text-white sm:text-base">{activity.title}</p>
          <p className="text-xs font-medium uppercase tracking-wider text-teal-ink">
            {ar ? "احجز تجربتك" : "Book your experience"}
          </p>
        </div>
        <span className="inline-flex w-fit shrink-0 self-start rounded-full border border-brand-teal/30 bg-brand-teal/10 px-2.5 py-1 text-[10px] font-medium text-teal-ink">
          {labels.securePayment}
        </span>
      </div>
      {authChecking ? (
        <div className="mt-5 rounded-xl border border-white/10 bg-white/[0.02] px-4 py-2.5 text-center text-xs text-slate-500">
          {ar ? "جاري التحقق…" : "Checking…"}
        </div>
      ) : null}
      <form data-track-form="activity_booking" className="mt-5 space-y-5" onSubmit={(e) => void handleSubmit(e)}>
        {!authChecking && customer ? (
        <div className="rounded-xl border border-brand-teal/25 bg-brand-teal/10 px-4 py-3 text-sm text-teal-ink">
          {ar ? "مسجّل الدخول كـ" : "Signed in as"}{" "}
          <strong className="text-white">{customer.name}</strong>
          <span className="mx-1.5 text-teal-ink" aria-hidden>
            ·
          </span>
          <span className="text-teal-ink">{customer.email}</span>
        </div>
        ) : !authChecking ? (
        <div className="rounded-xl border border-brand-purple/25 bg-brand-purple/10 px-4 py-3 text-sm text-purple-ink">
          <p>
            {ar
              ? "يمكنك إتمام الحجز مباشرة بدون حساب. تسجيل الدخول اختياري لمتابعة حجوزاتك."
              : "Complete your booking as a guest. Sign in optionally to track your bookings."}
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Link
              href={loginHref}
              className="inline-flex items-center justify-center rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-xs font-semibold text-slate-200 hover:bg-white/10"
            >
              {ar ? "تسجيل الدخول (اختياري)" : "Sign in (optional)"}
            </Link>
            <Link
              href={registerHref}
              className="inline-flex items-center justify-center rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-xs font-semibold text-slate-200 hover:bg-white/10"
            >
              {ar ? "إنشاء حساب (اختياري)" : "Create account (optional)"}
            </Link>
          </div>
        </div>
        ) : null}
        {giftBookingEnabled ? (
          <section className="rounded-2xl border border-white/10 bg-white/[0.02] p-4">
            <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold text-white">
              <StepBadge n={1} />
              {giftReady
                ? ar
                  ? "تم الإهداء"
                  : "Gift completed"
                : labels.giftBookingType}
            </h3>
            {!giftReady ? (
              <>
                <div className="grid gap-2 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={selectSelfBooking}
                    className={
                      bookingMode === "self"
                        ? "rounded-xl border border-brand-teal/50 bg-brand-teal/15 px-4 py-3 text-start"
                        : "rounded-xl border border-white/10 bg-black/30 px-4 py-3 text-start hover:border-white/20"
                    }
                  >
                    <span className="block text-sm font-semibold text-white">{labels.giftModeSelf}</span>
                    <span className="mt-0.5 block text-xs text-slate-400">{labels.giftModeSelfHint}</span>
                  </button>
                  {giftBookingEnabled ? (
                    <button
                      type="button"
                      onClick={selectGiftBooking}
                      className={
                        isGift
                          ? "rounded-xl border border-brand-purple/50 bg-brand-purple/15 px-4 py-3 text-start"
                          : "rounded-xl border border-white/10 bg-black/30 px-4 py-3 text-start hover:border-white/20"
                      }
                    >
                      <span className="block text-sm font-semibold text-white">
                        {labels.giftModeGift}
                      </span>
                      <span className="mt-0.5 block text-xs text-slate-400">
                        {labels.giftModeGiftHint}
                      </span>
                    </button>
                  ) : null}
                </div>
                {isGift && !giftDetails ? (
                  <div className="mt-4 rounded-xl border border-brand-purple/30 bg-brand-purple/10 px-4 py-4 text-center">
                    <p className="text-sm text-purple-ink">{labels.giftCompleteHint}</p>
                    <button
                      type="button"
                      onClick={() => setGiftModalOpen(true)}
                      className="mt-3 rounded-full bg-brand-purple px-5 py-2.5 text-sm font-bold text-snow"
                    >
                      {labels.giftModalTitle}
                    </button>
                  </div>
                ) : null}
              </>
            ) : giftDetails ? (
              <motion.div
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                className="rounded-xl border border-brand-purple/40 bg-gradient-to-br from-brand-purple/20 to-brand-purple/10 px-4 py-4"
              >
                <p className="text-sm font-semibold leading-relaxed text-purple-ink">
                  {giftConfirmedMessage(locale, giftDetails.name)}
                </p>
                <p className="mt-1 text-xs leading-relaxed text-slate-400">
                  {labels.giftWhatsappHint}
                </p>
                <button
                  type="button"
                  onClick={() => setGiftModalOpen(true)}
                  className="mt-3 text-xs font-medium text-purple-ink underline-offset-2 hover:text-purple-ink hover:underline"
                >
                  {labels.giftEdit}
                </button>
              </motion.div>
            ) : null}
          </section>
        ) : null}
        <AnimatePresence mode="wait">
          {showBookingSteps ? (
            <motion.div
              key="booking-steps"
              initial={false}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              className="space-y-5 overflow-hidden"
            >
              <section>
                <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold text-white">
                  <StepBadge n={giftBookingEnabled ? dateStepNum : 1} />
                  {labels.selectDate}
                </h3>
                <BookingDatePicker
                  locale={locale}
                  dateFrom={dateFrom}
                  dateTo={dateTo}
                  onChange={({ dateFrom: nextFrom, dateTo: nextTo }) => {
                    setDateFrom(nextFrom);
                    setDateTo(nextTo);
                  }}
                  bookableIsoSet={bookableIsoSet}
                />
                {isFlexibleBooking && durationOptions.length > 0 ? (
                  <div className="mt-4" role="group" aria-labelledby="booking-duration-label">
                    <p id="booking-duration-label" className="mb-3 text-xs font-medium text-slate-400">
                      {labels.selectDuration}
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {durationOptions.map((option) => {
                        const active = selectedDuration === option.minutes;
                        const prices = durationOptionUnitPrices(option);
                        return (
                          <button
                            key={option.minutes}
                            type="button"
                            onClick={() => setSelectedDuration(option.minutes)}
                            className={
                              active
                                ? "min-w-[6.5rem] rounded-xl border border-brand-teal/50 bg-brand-teal/15 px-3 py-2.5 text-xs font-semibold text-teal-ink shadow-[0_0_0_1px_rgba(34,211,238,0.15)]"
                                : "min-w-[6.5rem] rounded-xl border border-white/10 bg-white/5 px-3 py-2.5 text-xs text-slate-300 hover:border-white/25 hover:bg-white/[0.08]"
                            }
                          >
                            <span className="block text-sm font-semibold">
                              {formatDurationLabel(option.minutes, locale, option.label)}
                            </span>
                            {prices.adult > 0 ? (
                              <span className="mt-0.5 block text-[10px] opacity-80">
                                {formatMoney(prices.adult, locale)}
                              </span>
                            ) : null}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ) : null}
                {slotOptions.length > 0 ? (
                  <div className="mt-4" role="group" aria-labelledby="booking-time-label">
                    <p id="booking-time-label" className="mb-3 text-xs font-medium text-slate-400">
                      {labels.selectTime}
                      <span className="mx-1 text-slate-600">·</span>
                      <span className="text-slate-500">{formatDisplayDate(selectedDate, locale)}</span>
                      {slotsLoading ? (
                        <span className="ms-2 text-slate-500">{ar ? "تحديث المقاعد…" : "Updating seats…"}</span>
                      ) : null}
                    </p>
                    {isFlexibleBooking &&
                    selectedDuration !== null &&
                    !slotOptions.some((s) => s.available !== false) ? (
                      <p className="mb-3 text-xs text-purple-ink">{labels.noTimesForDuration}</p>
                    ) : null}
                    <div className={showShiftGroups ? "space-y-3" : undefined}>
                      {shiftGroups.map((group) => {
                        const shiftTitle =
                          group.labelKey === "morning"
                            ? labels.morningShift
                            : group.labelKey === "afternoon"
                              ? labels.afternoonShift
                              : group.labelKey === "evening"
                                ? labels.eveningShift
                                : `${labels.shiftLabel} ${group.labelIndex}`;
                        const groupAdult =
                          typeof group.adultPriceAmount === "number" && group.adultPriceAmount > 0
                            ? group.adultPriceAmount
                            : undefined;
                        const groupChild =
                          typeof group.childPriceAmount === "number" && group.childPriceAmount >= 0
                            ? group.childPriceAmount
                            : undefined;

                        return (
                          <div
                            key={group.id}
                            className={
                              showShiftGroups
                                ? "rounded-2xl border border-white/10 bg-white/[0.03] p-3"
                                : undefined
                            }
                          >
                            {showShiftGroups ? (
                              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                                <div>
                                  <p className="text-xs font-semibold text-white">{shiftTitle}</p>
                                  <p className="text-[10px] text-slate-500" dir="ltr">
                                    {formatTimeRange12h(group.start, group.end)}
                                  </p>
                                </div>
                                {groupAdult ? (
                                  <p className="text-[10px] text-slate-400">
                                    {ar ? "بالغ" : "Adult"} {formatMoney(groupAdult, locale)}
                                    {typeof groupChild === "number"
                                      ? ` · ${ar ? "طفل" : "Child"} ${formatMoney(groupChild, locale)}`
                                      : ""}
                                  </p>
                                ) : null}
                              </div>
                            ) : null}
                            <div className="flex flex-wrap gap-2">
                              {group.slots.map((slot) => {
                                const full = slot.available === false;
                                const active = selectedTime === slot.time;
                                const seats = typeof slot.seatsLeft === "number" ? slot.seatsLeft : null;
                                return (
                                  <button
                                    key={`${group.id}-${slot.time}`}
                                    type="button"
                                    disabled={full}
                                    onClick={() => setSelectedTime(slot.time)}
                                    className={
                                      full
                                        ? "min-w-[4.5rem] cursor-not-allowed rounded-xl border border-white/5 bg-white/[0.03] px-3 py-2 text-xs text-slate-600 line-through"
                                        : active
                                          ? "min-w-[4.5rem] rounded-xl border border-brand-teal/50 bg-brand-teal/15 px-3 py-2 text-xs font-semibold text-teal-ink shadow-[0_0_0_1px_rgba(34,211,238,0.15)]"
                                          : "min-w-[4.5rem] rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs text-slate-300 hover:border-white/25 hover:bg-white/[0.08]"
                                    }
                                  >
                                    <span className="block text-sm font-semibold tracking-wide" dir="ltr">
                                      {formatTime12h(slot.time)}
                                    </span>
                                    {seats !== null ? (
                                      <span className="mt-0.5 block text-[10px] opacity-80">
                                        {full
                                          ? labels.fullSlot
                                          : `${seats} ${seats === 1 ? labels.seatLeft : labels.seatsLeft}`}
                                      </span>
                                    ) : null}
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                    {adultUnit > 0 ? (
                      <p className="mt-3 text-[11px] text-slate-500">
                        {ar ? "السعر للوقت المحدد" : "Price for selected time"}
                        {": "}
                        {ar ? "بالغ" : "Adult"} {formatMoney(adultUnit, locale)}
                        {" · "}
                        {ar ? "طفل" : "Child"} {formatMoney(childUnit, locale)}
                      </p>
                    ) : null}
                  </div>
                ) : null}
              </section>
              <section className="grid gap-3 sm:grid-cols-2">
                <GuestStepper
                  label={labels.adults}
                  value={adults}
                  min={forceGroup ? 2 : 1}
                  max={Math.max(forceGroup ? 2 : 1, Math.min(20, maxParty))}
                  onChange={setPartyAdults}
                />
                <GuestStepper
                  label={labels.children}
                  value={children}
                  min={0}
                  max={Math.max(0, Math.min(10, maxParty - adults))}
                  onChange={setChildren}
                />
              </section>
              {isGroupParty ? (
                <p className="rounded-xl border border-brand-teal/25 bg-brand-teal/10 px-3 py-2 text-xs text-teal-ink">
                  {labels.groupBadge}: {adults} {ar ? "أشخاص" : "people"} · {labels.total}{" "}
                  {totalLabel}
                </p>
              ) : null}
              <section className="rounded-2xl border border-white/10 bg-white/[0.02] p-4">
                <h3 className="mb-3 text-sm font-semibold text-white">
                  {ar ? "كود خصم" : "Coupon code"}
                </h3>
                <div className="flex flex-wrap gap-2">
                  <input
                    type="text"
                    value={couponInput}
                    onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                    placeholder={ar ? "أدخل الكود" : "Enter code"}
                    className="min-w-[140px] flex-1 rounded-xl border border-white/10 bg-slate-950 px-3 py-2.5 text-sm text-white"
                  />
                  <button
                    type="button"
                    onClick={() => void applyCouponCode()}
                    disabled={couponLoading || !couponInput.trim()}
                    className="rounded-xl bg-brand-purple px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
                  >
                    {couponLoading ? "…" : ar ? "تطبيق" : "Apply"}
                  </button>
                  {appliedCoupon?.valid ? (
                    <button
                      type="button"
                      onClick={clearCoupon}
                      className="rounded-xl border border-white/15 px-4 py-2.5 text-sm text-slate-300"
                    >
                      {ar ? "إزالة" : "Remove"}
                    </button>
                  ) : null}
                </div>
                {couponError ? (
                  <p className="mt-2 text-xs text-purple-ink">{couponError}</p>
                ) : null}
                {appliedCoupon?.valid ? (
                  <p className="mt-2 text-xs text-teal-ink">
                    {ar ? "تم تطبيق الكود" : "Coupon applied"}: {appliedCoupon.code}
                    {appliedCoupon.label ? ` — ${appliedCoupon.label}` : ""}
                  </p>
                ) : null}
              </section>
              <motion.div
                className="booking-total-card relative overflow-hidden rounded-2xl border border-brand-teal/40 bg-gradient-to-br from-brand-teal/15 via-brand-purple/10 to-slate-950 px-4 py-4 shadow-[0_10px_40px_rgba(34,211,238,0.18)]"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ type: "spring", stiffness: 260, damping: 24 }}
              >
                <span
                  className="pointer-events-none absolute inset-y-0 -left-1/2 w-1/2 animate-[booking-total-shine_3.2s_ease-in-out_infinite] bg-gradient-to-r from-transparent via-white/10 to-transparent"
                  aria-hidden
                />
                <div className="relative">
                  <span className="block text-xs font-semibold text-teal-ink">{labels.total}</span>
                  <div className="mt-1 min-h-[2.75rem] overflow-hidden">
                    <AnimatePresence mode="wait" initial={false}>
                      <motion.p
                        key={totalLabel}
                        className="booking-total-amount text-3xl font-extrabold leading-tight tracking-tight text-white drop-shadow-[0_0_14px_rgba(34,211,238,0.45)] sm:text-4xl"
                        initial={{ opacity: 0, y: 12 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -12 }}
                        transition={{ duration: 0.25, ease: "easeOut" }}
                      >
                        {totalLabel}
                      </motion.p>
                    </AnimatePresence>
                  </div>
                </div>
                {discountAmount > 0 ? (
                  <p className="mt-1 text-xs text-teal-ink">
                    {ar ? "خصم" : "Discount"}: −{formatMoney(discountAmount, locale)}
                  </p>
                ) : null}
                <p className="mt-1 text-xs text-slate-500">
                  {dateFrom}
                  {(dateTo || dateFrom) !== dateFrom ? ` → ${dateTo || dateFrom}` : ""}
                  {` · ${dayCount} ${ar ? "يوم" : "days"} · `}
                  {adults + children}{" "}
                  {ar ? "مشارك" : "guests"}
                </p>
              </motion.div>
              <section>
                <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold text-white">
                  <StepBadge n={giftBookingEnabled ? checkoutStepNum : 2} />
                  {labels.checkout}
                  {giftReady ? (
                    <span className="text-xs font-normal text-slate-500">
                      ({ar ? "بيانات المُهدي" : "Giver details"})
                    </span>
                  ) : null}
                </h3>
                <div className="space-y-3">
                  <input
                    name="name"
                    required
                    defaultValue={guestDefaults.name}
                    key={`booking-name-${customer?.id ?? "guest"}-${guestDefaults.name}`}
                    placeholder={
                      giftReady
                        ? ar
                          ? "اسمك أنت (المُهدي) *"
                          : "Your name (gift giver) *"
                        : ar
                          ? "الاسم الكامل *"
                          : "Full name *"
                    }
                    className="w-full rounded-xl border border-white/10 bg-black/40 px-4 py-3 text-sm text-white outline-none placeholder:text-slate-600 focus:border-brand-teal/50"
                  />
                  <input
                    name="email"
                    type="email"
                    required
                    value={checkoutEmail}
                    onChange={(event) => setCheckoutEmail(event.target.value)}
                    key={`booking-email-${customer?.id ?? "guest"}`}
                    placeholder={ar ? "البريد الإلكتروني *" : "Email *"}
                    className="w-full rounded-xl border border-white/10 bg-black/40 px-4 py-3 text-sm text-white outline-none placeholder:text-slate-600 focus:border-brand-teal/50"
                  />
                  <input
                    name="phone"
                    type="tel"
                    required
                    value={checkoutPhone}
                    onChange={(event) => setCheckoutPhone(event.target.value)}
                    key={`booking-phone-${customer?.id ?? "guest"}`}
                    placeholder={ar ? "رقم الجوال *" : "Phone *"}
                    className="w-full rounded-xl border border-white/10 bg-black/40 px-4 py-3 text-sm text-white outline-none placeholder:text-slate-600 focus:border-brand-teal/50"
                  />
                </div>
              </section>
              <section>
                <p className="mb-2 text-xs text-slate-500">
                  {ar ? "بوابة الدفع" : "Payment gateway"}
                </p>
                {!livePayments ? (
                  <p className="mb-3 rounded-xl border border-brand-purple/25 bg-brand-purple/10 px-3 py-2 text-[11px] text-purple-ink">
                    {ar
                      ? "وضع تجريبي — أضف مفاتيح البوابة في الإعدادات لتفعيل الدفع الحقيقي."
                      : "Demo mode — add gateway keys in .env to enable live payments."}
                  </p>
                ) : null}
                {paymentConfig?.driver === "geidea" && paymentConfig.configured === false ? (
                  <p className="mb-3 rounded-xl border border-brand-purple/25 bg-brand-purple/10 px-3 py-2 text-[11px] text-purple-ink">
                    {ar
                      ? "مفاتيح Geidea غير مكتملة على الخادم. الصق المفتاح العام وكلمة سر API ثم أعد المحاولة."
                      : "Geidea keys are missing on the server. Add the public key and API password, then try again."}
                  </p>
                ) : null}
                {paymentConfig?.driver === "geidea" ? (
                  <div className="space-y-2">
                    {paymentMethods.map((method) => {
                      const unavailable = unavailableReason(method.id);
                      return (
                      <div key={method.id}>
                      <button
                        type="button"
                        disabled={unavailable !== null}
                        onClick={() => {
                          if (unavailable === null) setPaymentMethod(method.id);
                        }}
                        className={
                          unavailable !== null
                            ? "w-full cursor-not-allowed rounded-xl border border-white/5 bg-white/[0.03] px-3 py-3 text-start opacity-45"
                            : paymentMethod === method.id
                              ? "w-full rounded-xl border border-brand-teal/50 bg-brand-teal/10 px-3 py-3 text-start"
                              : "w-full rounded-xl border border-white/10 bg-white/5 px-3 py-3 text-start hover:border-white/20"
                        }
                      >
                        {method.id === "tabby" || method.id === "tamara" ? (
                          <>
                            <span className="flex items-center justify-between gap-2">
                              <PaymentBrandMark
                                id={method.id}
                                className={method.id === "tamara" ? "h-9 !w-[6rem]" : "h-8 w-[4.5rem]"}
                              />
                              <span className="text-[11px] font-semibold text-slate-200">{method.label}</span>
                            </span>
                            {unavailable !== null ? (
                              <span className="mt-2 block text-[11px] leading-relaxed text-slate-500">
                                {unavailable}
                              </span>
                            ) : method.id === "tamara" && total > 0 ? (
                              <span className="mt-2 block text-[11px] leading-relaxed text-slate-400">
                                {ar
                                  ? `قسّطها على 3 دفعات من ${formatMoney(total / 3, locale)}`
                                  : `Split into 3 payments of ${formatMoney(total / 3, locale)}`}
                              </span>
                            ) : null}
                          </>
                        ) : (
                          <>
                            <span className="flex items-center justify-between gap-2">
                              <GeideaWordmark />
                              <span className="text-[11px] font-semibold text-slate-200">{method.label}</span>
                            </span>
                            <span className="mt-2.5 flex flex-wrap items-center gap-1.5">
                              {(method.brands ?? []).map((brand) => (
                                <PaymentBrandMark key={brand} id={brand} className="h-8 w-16" />
                              ))}
                            </span>
                          </>
                        )}
                      </button>
                      {method.id === "tabby" && paymentMethod === "tabby" && unavailable === null ? (
                        <TabbySnippet
                          kind="checkout"
                          locale={locale}
                          amount={total}
                          currency={paymentConfig.currency}
                          publicKey={paymentConfig.tabbyPublicKey}
                          merchantCode={paymentConfig.tabbyMerchantCode}
                          className="mt-2"
                        />
                      ) : null}
                      </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-2">
                    {paymentMethods.map((method) => (
                      <button
                        key={method.id}
                        type="button"
                        onClick={() => setPaymentMethod(method.id)}
                        className={
                          paymentMethod === method.id
                            ? "flex flex-col items-center gap-2 rounded-xl border border-brand-teal/50 bg-brand-teal/15 px-2 py-3 text-xs font-semibold text-teal-ink"
                            : "flex flex-col items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-2 py-3 text-xs text-slate-300 hover:border-white/20"
                        }
                      >
                        <PaymentBrandMark id={method.id} />
                        {method.label}
                      </button>
                    ))}
                  </div>
                )}
                <p className="mt-3 flex items-center justify-center gap-2 text-center text-[11px] text-slate-500">
                  <BrandCross className="h-3 w-3" />
                  {labels.securePayment}
                </p>
              </section>
              {error ? (
                <p className="rounded-xl border border-brand-purple/30 bg-brand-purple/10 px-3 py-2 text-sm text-purple-ink">
                  {error}
                </p>
              ) : null}
              <button
                type="submit" data-track="activity_booking_submit"
                disabled={loading}
                className="w-full rounded-2xl bg-gradient-to-l from-brand-purple via-brand-purple to-brand-teal py-4 text-base font-bold text-white shadow-[0_12px_40px_rgba(59,130,246,0.35)] transition hover:brightness-110 disabled:opacity-60"
              >
                {loading
                  ? ar
                    ? "جاري المعالجة..."
                    : "Processing..."
                  : giftReady
                    ? labels.proceedGift
                    : labels.proceed}
              </button>
            </motion.div>
          ) : null}
        </AnimatePresence>
      </form>
      <GiftBookingModal
        open={giftModalOpen}
        locale={locale}
        activityTitle={activity.title}
        initial={giftDetails}
        onClose={handleGiftModalClose}
        onSave={handleGiftSaved}
      />
      {geideaSession ? (
        <GeideaPaymentModal
          session={geideaSession}
          locale={locale}
          scriptUrl={paymentConfig?.hppScriptUrl}
          onClose={() => {
            setGeideaSession(null);
            setError(ar ? "تم إلغاء الدفع." : "Payment cancelled.");
          }}
          onError={(message) => {
            setGeideaSession(null);
            setError(message);
          }}
        />
      ) : null}
    </div>
  );
}
