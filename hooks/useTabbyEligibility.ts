"use client";

import { useEffect, useState } from "react";
import type { Locale } from "@/lib/i18n";
import { isNonSaudiPhone, isSaudiMobile } from "@/lib/phone";
import { paymentService } from "@/services/paymentService";

interface TabbyEligibilityInput {
  readonly offered: boolean;
  readonly amount: number;
  readonly phone: string;
  readonly email: string;
  readonly locale: Locale;
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/**
 * Text explaining why Tabby cannot be used, or null while it is available.
 * Non-Saudi numbers are caught at once; complete details go through Tabby's pre-scoring.
 */
export function useTabbyUnavailableReason({
  offered,
  amount,
  phone,
  email,
  locale,
}: TabbyEligibilityInput): string | null {
  const [rejection, setRejection] = useState<{ key: string; message: string } | null>(null);
  const nonSaudi = offered && isNonSaudiPhone(phone);
  const canCheck = offered && amount > 0 && isSaudiMobile(phone) && EMAIL.test(email.trim());
  const key = [amount, phone, email.trim(), locale].join("|");

  useEffect(() => {
    if (!canCheck) return;
    let active = true;
    const timer = window.setTimeout(() => {
      void paymentService.checkTabbyEligibility({ amount, phone, email: email.trim(), locale }).then((message) => {
        if (active) setRejection(message ? { key, message } : null);
      });
    }, 600);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [amount, canCheck, email, key, locale, phone]);

  if (nonSaudi) {
    return locale === "ar"
      ? "تابي غير متاحة لهذا الرقم — استخدم رقمًا سعوديًا (+966) أو طريقة دفع أخرى"
      : "Tabby unavailable — use a Saudi mobile (+966) or another payment method";
  }
  return canCheck && rejection?.key === key ? rejection.message : null;
}
