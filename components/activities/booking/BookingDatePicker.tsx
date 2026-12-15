"use client";

import { useEffect, useMemo, useState } from "react";
import { cn } from "@/lib/cn";
import { toIsoDate, upcomingBookableDays } from "@/lib/booking";
import type { Locale } from "@/lib/i18n";

interface BookingDatePickerProps {
  readonly locale: Locale;
  /** Inclusive range start (YYYY-MM-DD). */
  readonly dateFrom: string;
  /** Inclusive range end (YYYY-MM-DD). Empty while picking end day. */
  readonly dateTo: string;
  readonly onChange: (next: { dateFrom: string; dateTo: string }) => void;
  readonly daysAhead?: number;
  /** When set, only these ISO dates (YYYY-MM-DD) are selectable. */
  readonly bookableIsoSet?: ReadonlySet<string>;
}

function startOfMonth(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), 1);
}

function parseIso(raw: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(raw)) return null;
  const d = new Date(`${raw}T12:00:00`);
  return Number.isNaN(d.getTime()) ? null : d;
}

export function BookingDatePicker({
  locale,
  dateFrom,
  dateTo,
  onChange,
  daysAhead = 90,
  bookableIsoSet,
}: BookingDatePickerProps): React.ReactElement {
  const bookable = useMemo(() => {
    if (bookableIsoSet && bookableIsoSet.size > 0) {
      return bookableIsoSet;
    }
    // Fallback only when no activity schedule — still block past days via todayIso.
    return new Set(upcomingBookableDays(daysAhead).map((d) => toIsoDate(d)));
  }, [daysAhead, bookableIsoSet]);

  const sortedBookable = useMemo(
    () => Array.from(bookable).sort((a, b) => a.localeCompare(b)),
    [bookable],
  );

  const fromDate = parseIso(dateFrom);
  const [viewMonth, setViewMonth] = useState<Date | null>(() =>
    fromDate ? startOfMonth(fromDate) : null,
  );
  const [todayIso, setTodayIso] = useState<string | null>(null);
  const ar = locale === "ar";

  useEffect(() => {
    const now = new Date();
    setTodayIso(toIsoDate(now));
    const parsed = parseIso(dateFrom);
    if (parsed) {
      setViewMonth(startOfMonth(parsed));
      return;
    }
    const firstBookable = sortedBookable[0] ? parseIso(sortedBookable[0]) : null;
    setViewMonth((prev) => prev ?? startOfMonth(firstBookable ?? now));
  }, [dateFrom, sortedBookable]);

  const monthLabel = viewMonth
    ? viewMonth.toLocaleDateString(ar ? "ar-SA" : "en-US", {
        month: "long",
        year: "numeric",
      })
    : "\u00a0";

  const cells = useMemo(() => {
    if (!viewMonth || !todayIso) return [];
    const first = startOfMonth(viewMonth);
    const startPad = first.getDay();
    const daysInMonth = new Date(viewMonth.getFullYear(), viewMonth.getMonth() + 1, 0).getDate();

    const items: Array<{ date: Date | null; iso: string; available: boolean }> = [];
    for (let i = 0; i < startPad; i++) items.push({ date: null, iso: "", available: false });
    for (let day = 1; day <= daysInMonth; day++) {
      const date = new Date(viewMonth.getFullYear(), viewMonth.getMonth(), day);
      const iso = toIsoDate(date);
      const available = bookable.has(iso) && iso >= todayIso;
      items.push({ date, iso, available });
    }
    return items;
  }, [viewMonth, bookable, todayIso]);

  const weekDays = ar
    ? ["أحد", "إثن", "ثلا", "أرب", "خمي", "جمع", "سبت"]
    : ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

  /** One day only: picking the selected day again clears it. */
  function pick(iso: string): void {
    if (!bookable.has(iso) || (todayIso && iso < todayIso)) return;
    if (iso === dateFrom) onChange({ dateFrom: "", dateTo: "" });
    else onChange({ dateFrom: iso, dateTo: iso });
  }

  function clear(): void {
    onChange({ dateFrom: "", dateTo: "" });
  }

  const canGoPrev = Boolean(
    viewMonth &&
      sortedBookable.some((iso) => {
        const d = parseIso(iso);
        if (!d || !viewMonth) return false;
        return (
          d.getFullYear() < viewMonth.getFullYear() ||
          (d.getFullYear() === viewMonth.getFullYear() && d.getMonth() < viewMonth.getMonth())
        );
      }),
  );

  const canGoNext = Boolean(
    viewMonth &&
      sortedBookable.some((iso) => {
        const d = parseIso(iso);
        if (!d || !viewMonth) return false;
        return (
          d.getFullYear() > viewMonth.getFullYear() ||
          (d.getFullYear() === viewMonth.getFullYear() && d.getMonth() > viewMonth.getMonth())
        );
      }),
  );

  const prettyDate = fromDate
    ? fromDate.toLocaleDateString(ar ? "ar-SA" : "en-US", {
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric",
      })
    : "";

  return (
    <div className="filter-cal filter-cal--flat">
      <p className="mb-3 text-xs text-slate-400">
        {ar ? "اختر يوماً واحداً من الأيام المتاحة" : "Pick one day from the available days"}
      </p>

      <div className="filter-cal__nav">
        <button
          type="button"
          disabled={!viewMonth || !canGoPrev}
          onClick={() => {
            if (!viewMonth) return;
            setViewMonth(new Date(viewMonth.getFullYear(), viewMonth.getMonth() - 1, 1));
          }}
          className="filter-cal__arrow disabled:opacity-30"
          aria-label={ar ? "الشهر السابق" : "Previous month"}
        >
          <span aria-hidden className="rtl:-scale-x-100">‹</span>
        </button>
        <p className="filter-cal__month">{monthLabel}</p>
        <button
          type="button"
          disabled={!viewMonth || !canGoNext}
          onClick={() => {
            if (!viewMonth) return;
            setViewMonth(new Date(viewMonth.getFullYear(), viewMonth.getMonth() + 1, 1));
          }}
          className="filter-cal__arrow disabled:opacity-30"
          aria-label={ar ? "الشهر التالي" : "Next month"}
        >
          <span aria-hidden className="rtl:-scale-x-100">›</span>
        </button>
      </div>

      <div className="filter-cal__grid filter-cal__weekdays">
        {weekDays.map((d) => (
          <span key={d}>{d}</span>
        ))}
      </div>

      <div className="filter-cal__grid min-h-[14.5rem] content-start">
        {cells.length === 0
          ? Array.from({ length: 35 }, (_, i) => (
              <span key={`skel-${i}`} className="aspect-square rounded-lg bg-white/[0.03]" />
            ))
          : cells.map((cell, i) => {
              if (!cell.date) return <span key={`empty-${i}`} />;
              if (!cell.available) {
                return (
                  <span key={cell.iso} aria-hidden className="filter-cal__day" data-off="">
                    {cell.date.getDate()}
                  </span>
                );
              }
              const selected = dateFrom === cell.iso;
              return (
                <button
                  key={cell.iso}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => pick(cell.iso)}
                  className={cn("filter-cal__day", selected ? "is-selected" : "has-event")}
                >
                  {cell.date.getDate()}
                </button>
              );
            })}
      </div>

      {bookable.size === 0 ? (
        <p className="mt-3 text-center text-xs text-purple-ink">
          {ar ? "لا توجد أيام متاحة للحجز حالياً." : "No bookable days available right now."}
        </p>
      ) : (
        <div className={cn("filter-cal__summary", !dateFrom && "is-empty")}>
          <span className="min-w-0 flex-1 truncate">
            {dateFrom ? prettyDate : ar ? "لم تختر يوماً بعد" : "No day selected yet"}
          </span>
          {dateFrom ? (
            <button
              type="button"
              onClick={clear}
              className="filter-cal__clear"
              aria-label={ar ? "مسح اليوم" : "Clear day"}
            >
              ✕
            </button>
          ) : null}
        </div>
      )}
    </div>
  );
}
