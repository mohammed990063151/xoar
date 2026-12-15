"use client";

import { useEffect, useState } from "react";
import type { Locale } from "@/lib/i18n";

interface BookingCountdownProps {
  readonly endsAt?: string | null;
  readonly enabled: boolean;
  readonly locale: Locale;
  readonly compact?: boolean;
}

function parts(ms: number): { d: number; h: number; m: number; s: number } {
  const total = Math.max(0, Math.floor(ms / 1000));
  const d = Math.floor(total / 86400);
  const h = Math.floor((total % 86400) / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  return { d, h, m, s };
}

function formatEndLabel(endsAt: string, locale: Locale): string {
  const end = new Date(endsAt);
  if (Number.isNaN(end.getTime())) return "";
  return end.toLocaleString(locale === "ar" ? "ar-SA" : "en-US", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function BookingCountdown({
  endsAt,
  enabled,
  locale,
  compact = false,
}: BookingCountdownProps): React.ReactElement | null {
  const [left, setLeft] = useState<number | null>(null);

  useEffect(() => {
    if (!enabled || !endsAt) return;
    const end = new Date(endsAt).getTime();
    if (Number.isNaN(end)) return;
    const tick = () => setLeft(end - Date.now());
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [endsAt, enabled]);

  if (!enabled || !endsAt || left === null || left <= 0) return null;

  const { d, h, m, s } = parts(left);
  const ar = locale === "ar";
  const endLabel = formatEndLabel(endsAt, locale);

  if (compact) {
    return (
      <div className="rounded-xl border border-brand-purple/25 bg-brand-purple/10 px-3 py-2 text-center text-xs text-purple-ink">
        <div className="flex items-center justify-center gap-1.5">
          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-brand-purple" aria-hidden />
          <span className="font-medium text-purple-ink">
            {ar ? "ينتهي العرض خلال" : "Offer ends in"}
          </span>
        </div>
        <span className="mt-0.5 block font-bold tabular-nums">
          {d > 0 ? `${d}${ar ? "ي " : "d "}` : ""}
          {String(h).padStart(2, "0")}:{String(m).padStart(2, "0")}:{String(s).padStart(2, "0")}
        </span>
        {endLabel ? (
          <span className="mt-1 block text-[10px] text-purple-ink">
            {ar ? "حتى" : "Until"} {endLabel}
          </span>
        ) : null}
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-brand-purple/30 bg-brand-purple/10 px-4 py-3 text-center text-purple-ink">
      <div className="flex items-center justify-center gap-2">
        <span className="h-2 w-2 animate-pulse rounded-full bg-brand-purple" aria-hidden />
        <p className="text-xs uppercase tracking-wider text-purple-ink">
          {ar ? "العداد التنازلي — ظاهر الآن" : "Countdown — live now"}
        </p>
      </div>
      <p className="mt-1 text-lg font-bold tabular-nums">
        {d > 0 && `${d} ${ar ? "يوم" : "d"} `}
        {h} {ar ? "ساعة" : "h"} {m} {ar ? "دقيقة" : "m"}{" "}
        <span className="text-sm font-semibold text-purple-ink">
          {s} {ar ? "ث" : "s"}
        </span>
      </p>
      {endLabel ? (
        <p className="mt-2 text-xs text-purple-ink">
          {ar ? "ينتهي في" : "Ends at"} {endLabel}
        </p>
      ) : null}
    </div>
  );
}
