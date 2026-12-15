"use client";

import { BrandCross } from "@/components/brand/BrandCross";
import { cn } from "@/lib/cn";
import type { Locale } from "@/lib/i18n";

interface ActivityOfferPeriodProps {
  readonly locale: Locale;
  readonly offerPeriod?: string | null;
  readonly active?: boolean;
  readonly className?: string;
  readonly variant?: "card" | "detail" | "sidebar";
}

export function ActivityOfferPeriod({
  locale,
  offerPeriod,
  active = false,
  className,
  variant = "detail",
}: ActivityOfferPeriodProps): React.ReactElement | null {
  const label = offerPeriod?.trim();
  if (!label) return null;

  const ar = locale === "ar";

  if (variant === "card") {
    return (
      <span
        className={cn(
          "inline-flex items-center gap-1 rounded-full border border-brand-purple/30 bg-black/55 px-2 py-0.5 text-[10px] font-semibold text-purple-ink shadow-sm backdrop-blur-md",
          className,
        )}
      >
        {active ? (
          <span className="h-1.5 w-1.5 shrink-0 animate-pulse rounded-full bg-brand-teal" aria-hidden />
        ) : null}
        {label}
      </span>
    );
  }

  if (variant === "sidebar") {
    return (
      <div
        className={cn(
          "rounded-2xl border border-brand-purple/30 bg-gradient-to-br from-brand-purple/15 to-brand-purple/5 px-4 py-3",
          className,
        )}
      >
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-purple/10" aria-hidden>
            <BrandCross className="h-4 w-4" />
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-purple-ink">
                {ar ? "فترة العرض" : "Offer period"}
              </p>
              {active ? (
                <span className="inline-flex items-center gap-1 rounded-full border border-brand-teal/35 bg-brand-teal/15 px-2 py-0.5 text-[10px] font-semibold text-teal-ink">
                  <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-brand-teal" aria-hidden />
                  {ar ? "ظاهر الآن" : "Live now"}
                </span>
              ) : null}
            </div>
            <p className="mt-1 text-sm font-semibold text-purple-ink">{label}</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className={cn(
        "flex min-w-0 items-center gap-3 rounded-2xl border border-brand-purple/30 bg-brand-purple/10 px-3.5 py-3 min-[400px]:col-span-2",
        className,
      )}
    >
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-purple/10" aria-hidden>
            <BrandCross className="h-4 w-4" />
          </span>
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-purple-ink">
            {ar ? "فترة العرض" : "Offer period"}
          </p>
          {active ? (
            <span className="inline-flex items-center gap-1 rounded-full border border-brand-teal/35 bg-brand-teal/15 px-2 py-0.5 text-[10px] font-semibold text-teal-ink">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-brand-teal" aria-hidden />
              {ar ? "ظاهر الآن" : "Live now"}
            </span>
          ) : null}
        </div>
        <p className="text-sm font-medium text-purple-ink">{label}</p>
      </div>
    </div>
  );
}
