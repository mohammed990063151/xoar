"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { activityToItem, gaItemAttr } from "@/lib/analytics/items";
import { HomeSectionHeader, homeFocusRing } from "@/components/home/HomeSectionHeader";
import { revealDelay, useHomeReveal } from "@/components/home/useHomeReveal";
import { MediaImage } from "@/components/ui/MediaImage";
import { toActivityCardData } from "@/lib/activity";
import { cn } from "@/lib/cn";
import type { Locale } from "@/lib/i18n";
import { localizedPath } from "@/lib/i18n";
import { homeSection, siteContainer } from "@/lib/layout";
import type { Activity } from "@/types/api";

export interface EntertainmentSectionCopy {
  readonly title: string;
  readonly subtitle: string;
  readonly eventRequestCta?: string;
}

interface EntertainmentActivitiesSectionProps {
  readonly locale: Locale;
  readonly section: EntertainmentSectionCopy;
  readonly activities: readonly Activity[];
}

const TITLE_ID = "home-activities-title";
const RAIL_ID = "home-activities-rail";

function ActivityTile({
  activity,
  locale,
}: {
  readonly activity: Activity;
  readonly locale: Locale;
}): React.ReactElement {
  const card = toActivityCardData(activity);
  const price = card.price?.trim();
  const wasPrice = card.comparePrice?.trim();

  return (
    <Link
      href={localizedPath(locale, `/activities/${activity.slug}`)}
      data-track="home_activity_tile"
      data-ga-item={gaItemAttr(activityToItem(activity))}
      draggable={false}
      className={cn("group block rounded-2xl", homeFocusRing)}
    >
      <div className="home-shot relative aspect-[4/5] overflow-hidden rounded-2xl rounded-se-[2.5rem] bg-white/[0.04]">
        <span className="absolute inset-0" data-scroll-shift>
          <MediaImage
            src={card.image}
            alt={[activity.title, activity.city].filter(Boolean).join(" — ")}
            fill
            sizes="(min-width: 1280px) 22vw, (min-width: 768px) 30vw, 72vw"
            showLoader={false}
            className="object-cover transition-transform duration-500 ease-out motion-safe:group-hover:scale-[1.04]"
          />
        </span>
        {price ? (
          <span className="absolute bottom-3 start-3 inline-flex items-baseline gap-1.5 rounded-full bg-brand-teal px-3 py-1 text-xs font-bold text-navy sm:text-sm">
            {price}
            {wasPrice && wasPrice !== price ? (
              <s className="text-[0.7rem] font-semibold text-navy/60">{wasPrice}</s>
            ) : null}
          </span>
        ) : null}
      </div>
      <h3 className="mt-3 line-clamp-1 text-sm font-bold leading-snug text-white sm:text-base">
        {activity.title}
      </h3>
    </Link>
  );
}

export function EntertainmentActivitiesSection({
  locale,
  section,
  activities,
}: EntertainmentActivitiesSectionProps): React.ReactElement {
  void section;
  const ar = locale === "ar";
  const revealRef = useHomeReveal<HTMLElement>();
  const railRef = useRef<HTMLUListElement>(null);
  const dragRef = useRef<{ pointerId: number; startX: number; startScroll: number; moved: boolean } | null>(null);
  const suppressClickRef = useRef(false);
  const [canPrev, setCanPrev] = useState(false);
  const [canNext, setCanNext] = useState(false);

  const updateEdges = useCallback((): void => {
    const rail = railRef.current;
    if (!rail) return;
    const max = rail.scrollWidth - rail.clientWidth;
    const offset = Math.abs(rail.scrollLeft);
    setCanPrev(offset > 8);
    setCanNext(max - offset > 8);
  }, []);

  useEffect(() => {
    const rail = railRef.current;
    if (!rail) return;
    updateEdges();
    rail.addEventListener("scroll", updateEdges, { passive: true });
    const observer = new ResizeObserver(updateEdges);
    observer.observe(rail);
    return () => {
      rail.removeEventListener("scroll", updateEdges);
      observer.disconnect();
    };
  }, [activities.length, updateEdges]);

  const scrollRail = (direction: -1 | 1): void => {
    const rail = railRef.current;
    const card = rail?.querySelector("li");
    if (!rail || !card) return;
    const gap = Number.parseFloat(getComputedStyle(rail).columnGap || "0") || 0;
    const amount = card.getBoundingClientRect().width + gap;
    const rtl = getComputedStyle(rail).direction === "rtl";
    rail.scrollBy({ left: (rtl ? -direction : direction) * amount, behavior: "smooth" });
  };

  return (
    <section
      ref={revealRef}
      data-reveal
      id="entertainment-activities"
      data-home-section="activities"
      aria-labelledby={TITLE_ID}
      className={homeSection}
    >
      <div className={siteContainer}>
        <HomeSectionHeader
          titleId={TITLE_ID}
          title={ar ? "أنشطة" : "Activities"}
          action={{
            href: localizedPath(locale, "/activities"),
            label: ar ? "الكل" : "All",
          }}
        />

        {activities.length === 0 ? (
          <p className="mt-10 text-slate-400">
            {ar ? "لا أنشطة" : "No activities"}
          </p>
        ) : (
          <div className="relative mt-8 sm:mt-10">
            {activities.length > 1 ? (
              <div className="mb-3 flex items-center justify-end gap-2">
                <button
                  type="button"
                  className={cn(
                    "grid h-10 w-10 place-items-center rounded-full border border-white/15 text-lg text-white transition hover:border-brand-teal/50 disabled:opacity-35",
                    homeFocusRing,
                  )}
                  aria-label={ar ? "الأنشطة السابقة" : "Previous activities"}
                  aria-controls={RAIL_ID}
                  disabled={!canPrev}
                  onClick={() => scrollRail(-1)}
                >
                  <span aria-hidden className="rtl:-scale-x-100">‹</span>
                </button>
                <button
                  type="button"
                  className={cn(
                    "grid h-10 w-10 place-items-center rounded-full border border-white/15 text-lg text-white transition hover:border-brand-teal/50 disabled:opacity-35",
                    homeFocusRing,
                  )}
                  aria-label={ar ? "الأنشطة التالية" : "Next activities"}
                  aria-controls={RAIL_ID}
                  disabled={!canNext}
                  onClick={() => scrollRail(1)}
                >
                  <span aria-hidden className="rtl:-scale-x-100">›</span>
                </button>
              </div>
            ) : null}

            <ul
              ref={railRef}
              id={RAIL_ID}
              data-reveal-rail
              role="list"
              data-ga-list="home_activities"
              data-ga-list-name="Home — activities"
              className="flex snap-x snap-mandatory gap-3 overflow-x-auto overscroll-x-contain pb-2 sm:gap-5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
              onPointerDown={(event) => {
                if (event.pointerType !== "mouse" || event.button !== 0) return;
                const rail = railRef.current;
                if (!rail) return;
                dragRef.current = {
                  pointerId: event.pointerId,
                  startX: event.clientX,
                  startScroll: rail.scrollLeft,
                  moved: false,
                };
              }}
              onPointerMove={(event) => {
                const drag = dragRef.current;
                const rail = railRef.current;
                if (!drag || !rail || drag.pointerId !== event.pointerId) return;
                const dx = event.clientX - drag.startX;
                if (Math.abs(dx) < 6 && !drag.moved) return;
                drag.moved = true;
                rail.scrollLeft = drag.startScroll - dx;
              }}
              onPointerUp={(event) => {
                if (dragRef.current?.pointerId !== event.pointerId) return;
                suppressClickRef.current = dragRef.current.moved;
                dragRef.current = null;
              }}
              onPointerCancel={() => {
                dragRef.current = null;
              }}
              onClickCapture={(event) => {
                if (!suppressClickRef.current) return;
                event.preventDefault();
                event.stopPropagation();
                suppressClickRef.current = false;
              }}
            >
              {activities.map((activity, index) => (
                <li
                  key={activity.slug}
                  className="reveal w-[72%] shrink-0 snap-start sm:w-[46%] md:w-[31%] xl:w-[23%]"
                  style={revealDelay(index + 1)}
                >
                  <ActivityTile activity={activity} locale={locale} />
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </section>
  );
}
