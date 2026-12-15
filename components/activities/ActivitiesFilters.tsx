"use client";

import { useEffect, useMemo, useState } from "react";
import { activitiesService, type ActivityFilterOptions } from "@/services/activitiesService";
import { bookingLabels } from "@/lib/booking-labels";
import { cn } from "@/lib/cn";
import { toIsoDate } from "@/lib/booking";
import type { Locale } from "@/lib/i18n";

export interface ActivitiesFilterState {
  city: string;
  dateFrom: string;
  dateTo: string;
  category: string;
}

interface ActivitiesFiltersProps {
  readonly locale: Locale;
  readonly value: ActivitiesFilterState;
  readonly onChange: (next: ActivitiesFilterState) => void;
  readonly fallbackCategories?: string[];
}

function startOfMonth(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), 1);
}

function parseIso(raw: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(raw)) return null;
  const d = new Date(`${raw}T12:00:00`);
  return Number.isNaN(d.getTime()) ? null : d;
}

function FilterSelect({
  label,
  value,
  options,
  placeholder,
  onChange,
}: {
  readonly label: string;
  readonly value: string;
  readonly options: string[];
  readonly placeholder: string;
  readonly onChange: (v: string) => void;
}): React.ReactElement {
  const listId = `${label.replace(/\s/g, "-")}-suggestions`;

  return (
    <label className="block text-sm font-bold text-white">
      {label}
      <input
        list={listId}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="mt-2 w-full rounded-xl border border-white/10 bg-black/40 px-3.5 py-3 text-base text-white outline-none transition focus:border-brand-teal/50 sm:text-sm"
        autoComplete="off"
      />
      <datalist id={listId}>
        {options.map((opt) => (
          <option key={opt} value={opt} />
        ))}
      </datalist>
    </label>
  );
}

function FilterDateCalendar({
  locale,
  dateFrom,
  availableDates,
  onChange,
}: {
  readonly locale: Locale;
  readonly dateFrom: string;
  readonly availableDates: string[];
  readonly onChange: (next: { dateFrom: string; dateTo: string }) => void;
}): React.ReactElement {
  const ar = locale === "ar";
  const bookable = useMemo(
    () => new Set(availableDates.filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d))),
    [availableDates],
  );

  const fromDate = parseIso(dateFrom);
  const [viewMonth, setViewMonth] = useState(() => startOfMonth(fromDate ?? new Date()));

  useEffect(() => {
    const d = parseIso(dateFrom);
    if (d) setViewMonth(startOfMonth(d));
  }, [dateFrom]);

  const monthLabel = viewMonth.toLocaleDateString(ar ? "ar-SA" : "en-US", {
    month: "long",
    year: "numeric",
  });

  const weekDays = ar
    ? ["أحد", "إثن", "ثلا", "أرب", "خمي", "جمع", "سبت"]
    : ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

  const todayIso = toIsoDate(new Date());

  const cells = useMemo(() => {
    const first = startOfMonth(viewMonth);
    const startPad = first.getDay();
    const daysInMonth = new Date(viewMonth.getFullYear(), viewMonth.getMonth() + 1, 0).getDate();
    const items: Array<{ date: Date | null; iso: string; disabled: boolean; hasEvent: boolean }> = [];
    for (let i = 0; i < startPad; i++) {
      items.push({ date: null, iso: "", disabled: true, hasEvent: false });
    }
    for (let day = 1; day <= daysInMonth; day++) {
      const date = new Date(viewMonth.getFullYear(), viewMonth.getMonth(), day);
      const iso = toIsoDate(date);
      items.push({ date, iso, disabled: iso < todayIso, hasEvent: bookable.has(iso) });
    }
    return items;
  }, [viewMonth, bookable, todayIso]);

  /** One day only: picking the selected day again clears it. */
  function pick(iso: string): void {
    if (iso === dateFrom) onChange({ dateFrom: "", dateTo: "" });
    else onChange({ dateFrom: iso, dateTo: iso });
  }

  const prettyDate = fromDate
    ? fromDate.toLocaleDateString(ar ? "ar-SA" : "en-US", {
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric",
      })
    : "";

  return (
    <div className="space-y-2">
      <p className="text-sm font-bold text-white">{ar ? "اليوم" : "Day"}</p>

      <div className="filter-cal">
        <div className="filter-cal__nav">
          <button
            type="button"
            onClick={() =>
              setViewMonth(new Date(viewMonth.getFullYear(), viewMonth.getMonth() - 1, 1))
            }
            className="filter-cal__arrow"
            aria-label={ar ? "الشهر السابق" : "Previous month"}
          >
            <span aria-hidden className="rtl:-scale-x-100">‹</span>
          </button>
          <p className="filter-cal__month">{monthLabel}</p>
          <button
            type="button"
            onClick={() =>
              setViewMonth(new Date(viewMonth.getFullYear(), viewMonth.getMonth() + 1, 1))
            }
            className="filter-cal__arrow"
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

        <div className="filter-cal__grid">
          {cells.map((cell, i) => {
            if (!cell.date) return <span key={`empty-${i}`} />;
            const selected = dateFrom === cell.iso;
            return (
              <button
                key={cell.iso}
                type="button"
                disabled={cell.disabled}
                aria-pressed={selected}
                onClick={() => pick(cell.iso)}
                className={cn(
                  "filter-cal__day",
                  selected && "is-selected",
                  !selected && cell.hasEvent && "has-event",
                  cell.iso === todayIso && "is-today",
                )}
              >
                {cell.date.getDate()}
              </button>
            );
          })}
        </div>

        <div className="filter-cal__legend">
          <span>
            <i className="filter-cal__dot" aria-hidden />
            {ar ? "توجد أنشطة" : "Has activities"}
          </span>
          <span>
            <i className="filter-cal__dot filter-cal__dot--today" aria-hidden />
            {ar ? "اليوم" : "Today"}
          </span>
        </div>

        <div className={cn("filter-cal__summary", !dateFrom && "is-empty")}>
          <span className="min-w-0 flex-1 truncate">
            {dateFrom ? prettyDate : ar ? "اختر يوماً لعرض أنشطته" : "Pick a day to see its activities"}
          </span>
          {dateFrom ? (
            <button
              type="button"
              onClick={() => onChange({ dateFrom: "", dateTo: "" })}
              className="filter-cal__clear"
              aria-label={ar ? "مسح اليوم" : "Clear day"}
            >
              ✕
            </button>
          ) : null}
        </div>
      </div>
    </div>
  );
}

export function ActivitiesFilters({
  locale,
  value,
  onChange,
  fallbackCategories = [],
}: ActivitiesFiltersProps): React.ReactElement {
  const labels = bookingLabels(locale);
  const ar = locale === "ar";
  const [options, setOptions] = useState<ActivityFilterOptions>({
    cities: [],
    categories: fallbackCategories,
    dates: [],
    badges: [],
  });

  useEffect(() => {
    activitiesService
      .filterOptions(locale)
      .then(setOptions)
      .catch(() => undefined);
  }, [locale]);

  const categories =
    options.categories.length > 0 ? options.categories : fallbackCategories;

  return (
    <div className="space-y-5">
      <p className="flex items-center gap-2 text-sm font-semibold text-white">
        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-teal/15 text-teal-ink">
          <svg
            viewBox="0 0 20 20"
            fill="none"
            className="h-4 w-4"
            stroke="currentColor"
            strokeWidth="1.5"
            aria-hidden
          >
            <path d="M3 5h14M5 5V3h10v2M6 9h2M6 13h2M12 9h2M12 13h2" />
          </svg>
        </span>
        {ar ? "تصفية" : "Filters"}
      </p>

      <FilterSelect
        label={ar ? "المدينة" : "City"}
        value={value.city}
        options={options.cities}
        placeholder={ar ? "اختر أو اكتب المدينة" : "Select or type city"}
        onChange={(city) => onChange({ ...value, city })}
      />

      <FilterDateCalendar
        locale={locale}
        dateFrom={value.dateFrom}
        availableDates={options.dates}
        onChange={({ dateFrom, dateTo }) => onChange({ ...value, dateFrom, dateTo })}
      />

      <div>
        <p className="text-sm font-bold text-white">{labels.filterCategory}</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => onChange({ ...value, category: "" })}
            className={cn("cat-chip", !value.category && "is-active")}
          >
            {labels.all}
          </button>
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => onChange({ ...value, category: cat })}
              className={cn("cat-chip", value.category === cat && "is-active")}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
