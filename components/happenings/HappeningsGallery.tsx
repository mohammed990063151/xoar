"use client";

import { useMemo, useState } from "react";
import { MediaImage as Image } from "@/components/ui/MediaImage";
import { BrandCross } from "@/components/brand/BrandCross";
import { AboutSection } from "@/components/about/AboutSection";
import { revealDelay } from "@/components/about/reveal-delay";
import { HomeArrow, HomeSectionHeader, homePrimaryButton } from "@/components/home/HomeSectionHeader";
import { localizedPath } from "@/lib/i18n";
import Link from "next/link";
import { normalizeStorageImageUrl } from "@/lib/image-url";
import { HappeningCard } from "@/components/ui/HappeningCard";
import { cn } from "@/lib/cn";
import type { Locale } from "@/lib/i18n";
import { gridCards3, homeSection, homeSectionTitle, pageBottom, siteContainer } from "@/lib/layout";
import type { HappeningItem } from "@/services/contentService";

interface HappeningsGalleryProps {
  readonly locale: Locale;
  readonly title: string;
  readonly intro: string;
  readonly items: readonly HappeningItem[];
  readonly viewDetailsLabel: string;
}

type FilterId = "all" | "individual" | "exhibitions" | "entertainment";

export function HappeningsGallery({
  locale,
  title,
  intro,
  items,
  viewDetailsLabel,
}: HappeningsGalleryProps): React.ReactElement {
  const ar = locale === "ar";
  const [filter, setFilter] = useState<FilterId>("all");

  const tabs = useMemo(
    () =>
      [
        { id: "all" as const, label: ar ? "الكل" : "All" },
        { id: "individual" as const, label: ar ? "أفراد" : "Individuals" },
        { id: "exhibitions" as const, label: ar ? "معارض" : "Exhibitions" },
        { id: "entertainment" as const, label: ar ? "ترفيه" : "Entertainment" },
      ] as const,
    [ar],
  );

  const filtered = useMemo(() => {
    if (filter === "all") return items;
    return items.filter((item) => (item.category || "") === filter);
  }, [filter, items]);

  const heroImage = normalizeStorageImageUrl(items.find((i) => i.image)?.image ?? "");

  return (
    <div className={cn(pageBottom, "about-page home-page relative overflow-x-hidden")}>
      {/* Hero: same layout as About — copy on one side, a framed photo on the other. */}
      <AboutSection className={cn(homeSection, "pt-8 sm:pt-12 lg:pt-16")}>
        <div className={cn(siteContainer, "grid items-center gap-10 lg:grid-cols-[1.05fr_0.95fr] lg:gap-14 xl:gap-20")}>
          <div>
            <p className="reveal mb-4 flex items-center gap-2.5 text-sm font-bold text-teal-ink">
              <BrandCross className="reveal-mark h-4 w-4 shrink-0" />
              <span>{ar ? "فعاليات للحجز" : "Bookable events"}</span>
            </p>
            <h1
              className="reveal text-balance text-[clamp(2rem,6vw,3.75rem)] font-bold leading-[1.1] tracking-tight text-white"
              style={revealDelay(1)}
            >
              {title}
            </h1>
            <p
              className="reveal mt-5 max-w-xl text-base leading-relaxed text-slate-400 sm:text-lg"
              style={revealDelay(2)}
            >
              {intro}
            </p>
            <div className="reveal mt-8" style={revealDelay(3)}>
              <Link href={localizedPath(locale, "/contact")} className={homePrimaryButton}>
                {ar ? "تواصل معنا" : "Contact us"}
                <HomeArrow />
              </Link>
            </div>
          </div>

          <div className="reveal relative" style={revealDelay(2)}>
            <div className="relative isolate overflow-hidden rounded-[1.75rem] rounded-se-[5rem] bg-brand-purple p-3 sm:rounded-se-[7rem] sm:p-4">
              {heroImage ? (
                <div className="relative aspect-[4/5] overflow-hidden rounded-[1.25rem] sm:aspect-[5/4]">
                  <Image
                    src={heroImage}
                    alt={title}
                    fill
                    sizes="(max-width: 1024px) 100vw, 560px"
                    className="object-cover"
                  />
                </div>
              ) : (
                <div className="flex aspect-[5/4] items-center justify-center">
                  <BrandCross variant="outline" tone="snow" className="h-40 w-40 sm:h-52 sm:w-52" />
                </div>
              )}
            </div>
          </div>
        </div>
      </AboutSection>

      <AboutSection className={cn(homeSection, "border-y border-white/5")}>
        <div className={siteContainer}>
          <HomeSectionHeader
            eyebrow={ar ? "اكتشف" : "Discover"}
            title={ar ? "فعالياتنا" : "Our events"}
            className="mb-6 sm:mb-8"
          />
          <div
            className="mb-8 flex flex-wrap gap-2"
            role="tablist"
            aria-label={ar ? "تصفية الفعاليات" : "Filter events"}
          >
            {tabs.map((tab) => {
              const active = filter === tab.id;
              const count =
                tab.id === "all"
                  ? items.length
                  : items.filter((item) => item.category === tab.id).length;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setFilter(tab.id)}
                  className={cn("cat-chip inline-flex items-center gap-2", active && "is-active")}
                >
                  {tab.label}
                  <span className="text-[11px] tabular-nums opacity-70">{count}</span>
                </button>
              );
            })}
          </div>

          {filtered.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-white/15 bg-white/[0.03] px-6 py-14 text-center text-slate-400">
              {ar ? "لا توجد فعاليات في هذا التصنيف حالياً." : "No events in this category right now."}
            </p>
          ) : (
            <div className={gridCards3}>
              {filtered.map((item, index) => (
                <div key={item.slug || item.id} className="reveal" style={revealDelay(index % 3)}>
                  <HappeningCard locale={locale} item={item} cta={viewDetailsLabel} />
                </div>
              ))}
            </div>
          )}
        </div>
      </AboutSection>

      <AboutSection className={cn(siteContainer, "pt-12 sm:pt-14 lg:pt-16")}>
        <div className="reveal relative isolate overflow-hidden rounded-[1.75rem] rounded-se-[5rem] bg-brand-purple px-6 py-10 text-center sm:rounded-se-[7rem] sm:px-10 sm:py-14">
          <BrandCross
            variant="outline"
            tone="snow"
            className="pointer-events-none absolute -start-12 -top-12 h-56 w-56 opacity-15"
            aria-hidden
          />
          <h2 className={cn(homeSectionTitle, "relative mx-auto max-w-2xl text-balance text-snow")}>
            {ar ? "تبحث عن فعالية خاصة بك؟ نصممها معك." : "Looking for your own event? We design it with you."}
          </h2>
          <Link
            href={localizedPath(locale, "/request-event")}
            className={cn(homePrimaryButton, "relative mt-7 bg-snow text-navy")}
          >
            {ar ? "اطلب فعاليتك" : "Request your event"}
            <HomeArrow />
          </Link>
        </div>
      </AboutSection>
    </div>
  );
}
