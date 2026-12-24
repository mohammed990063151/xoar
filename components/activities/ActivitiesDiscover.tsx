"use client";

import { useEffect, useMemo, useState } from "react";
import { ActivitiesFilters, type ActivitiesFilterState } from "@/components/activities/ActivitiesFilters";
import { ActivityCardGrid } from "@/components/activities/ActivityCardGrid";
import { normalizeActivityFromApi } from "@/lib/activity";
import { activityBookableOnIso } from "@/lib/activity-schedule";
import { bookingLabels } from "@/lib/booking-labels";
import { scheduleScrollToTop } from "@/lib/scroll-to";
import type { ActivitiesListingContent } from "@/lib/site-page";
import { activitiesService } from "@/services/activitiesService";
import { safeTrack, track } from "@/lib/analytics/track";
import { cn } from "@/lib/cn";
import { BrandCross } from "@/components/brand/BrandCross";
import {
  gridCards3,
  pageBottom,
  sectionBlockTight,
  siteContainer,
} from "@/lib/layout";
import type { Locale } from "@/lib/i18n";
import { ActivitiesLocationsMap } from "@/components/features/ActivitiesLocationsMap";
import { useActivityRecommendations } from "@/hooks/useActivityRecommendations";
import { usePlatformFeatures } from "@/hooks/usePlatformFeatures";
import type { Activity } from "@/types/api";

interface ActivitiesDiscoverProps {
  readonly locale: Locale;
  readonly page: ActivitiesListingContent;
  readonly initialActivities?: Activity[];
}

function ActivityCardSkeleton(): React.ReactElement {
  return (
    <div className="animate-pulse overflow-hidden rounded-2xl border border-white/10 bg-slate-950/80">
      <div className="min-h-[240px] bg-white/5" />
      <div className="space-y-3 p-5">
        <div className="h-5 w-2/3 rounded bg-white/10" />
        <div className="h-10 rounded-full bg-white/10" />
      </div>
    </div>
  );
}

export function ActivitiesDiscover({
  locale,
  page,
  initialActivities = [],
}: ActivitiesDiscoverProps): React.ReactElement {
  const labels = bookingLabels(locale);
  const { isEnabled, loading: featuresLoading } = usePlatformFeatures(locale);
  const mapEnabled = featuresLoading || isEnabled("map_discovery");
  const recommendationsEnabled = isEnabled("ai_recommendations");
  const { highlightedSlugs, getHighlight } = useActivityRecommendations(
    locale,
    recommendationsEnabled,
  );
  const [activities, setActivities] = useState<Activity[]>(initialActivities);
  const [search, setSearch] = useState("");
  const [geoFilters, setGeoFilters] = useState<ActivitiesFilterState>({
    city: "",
    dateFrom: "",
    dateTo: "",
    category: "",
  });
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const query = new URLSearchParams(window.location.search).get("search");
    if (query) setSearch(query);
    if (window.location.hash.length > 1) {
      return;
    }
    scheduleScrollToTop();
  }, []);

  const categories = useMemo(() => {
    const set = new Set<string>();
    initialActivities.forEach((a) => {
      const label = a.short_label ?? (a as Activity & { shortLabel?: string }).shortLabel;
      if (label) set.add(label);
    });
    return Array.from(set);
  }, [initialActivities]);

  useEffect(() => {
    const dateFrom = geoFilters.dateFrom;
    const dateTo = geoFilters.dateTo || dateFrom;
    const hasFilters =
      search ||
      geoFilters.city ||
      dateFrom ||
      geoFilters.category;
    if (initialActivities.length > 0 && !hasFilters) {
      setActivities(initialActivities);
      return;
    }

    setLoading(true);
    activitiesService
      .list(locale, {
        search: search || undefined,
        city: geoFilters.city || undefined,
        date_from: dateFrom || undefined,
        date_to: dateFrom ? dateTo : undefined,
        category: geoFilters.category || undefined,
        per_page: 24,
      })
      .then((json) => setActivities((json.data ?? []).map(normalizeActivityFromApi)))
      .catch(() => {
        const fallback = initialActivities.filter((activity) => {
          if (!dateFrom) return true;
          const end = dateTo || dateFrom;
          const start = dateFrom <= end ? dateFrom : end;
          const stop = dateFrom <= end ? end : dateFrom;
          let cursor = start;
          while (cursor <= stop) {
            if (activityBookableOnIso(activity, cursor)) return true;
            const next = new Date(`${cursor}T12:00:00`);
            next.setDate(next.getDate() + 1);
            cursor = `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, "0")}-${String(next.getDate()).padStart(2, "0")}`;
          }
          return false;
        });
        setActivities(fallback);
      })
      .finally(() => setLoading(false));
  }, [locale, search, geoFilters, initialActivities]);

  // Analytics: one `search` event once the visitor stops typing / changing filters.
  useEffect(() => {
    const filters = [
      geoFilters.city && `city:${geoFilters.city}`,
      geoFilters.category && `category:${geoFilters.category}`,
      geoFilters.dateFrom && `date:${geoFilters.dateFrom}${geoFilters.dateTo ? `..${geoFilters.dateTo}` : ""}`,
    ].filter(Boolean);
    if (!search.trim() && filters.length === 0) return;
    const id = window.setTimeout(() => {
      safeTrack(() =>
        track("search", {
          search_term: search.trim() || "(filters only)",
          ...(filters.length ? { search_filters: filters.join("|") } : {}),
        }),
      );
    }, 1500);
    return () => window.clearTimeout(id);
  }, [search, geoFilters]);

  const resultLabel =
    locale === "ar"
      ? geoFilters.dateFrom
        ? `${activities.length} نشاط في هذا اليوم`
        : `${activities.length} نشاط متاح`
      : geoFilters.dateFrom
        ? `${activities.length} activities on this day`
        : `${activities.length} activities available`;

  const hasActiveFilters =
    search ||
    geoFilters.city ||
    geoFilters.dateFrom ||
    geoFilters.category;

  const sortedActivities = useMemo(() => {
    if (hasActiveFilters || highlightedSlugs.size === 0) return activities;
    const highlighted: Activity[] = [];
    const rest: Activity[] = [];
    for (const a of activities) {
      if (highlightedSlugs.has(a.slug)) highlighted.push(a);
      else rest.push(a);
    }
    return [...highlighted, ...rest];
  }, [activities, highlightedSlugs, hasActiveFilters]);

  return (
    <div className={pageBottom}>
      <section className="relative overflow-hidden pb-6 pt-8 sm:pt-12 lg:pt-16">
        <div className={cn(siteContainer, "relative")}>
          <div className="mx-auto max-w-3xl text-center">
           <br />
            <h1 className="text-balance text-[clamp(2rem,6vw,3.5rem)] font-bold leading-[1.1] tracking-tight text-white">
              {locale === "ar" ? "الأنشطة الترفيهية" : page.title}
            </h1>
            <p className="mx-auto mt-5 max-w-xl text-base leading-relaxed text-slate-400 sm:text-lg">
              {locale === "ar" ? "اختر نشاطك واحجزه." : "Pick your activity. Book it."}
            </p>
          </div>

          <div className="relative mx-auto mt-8 max-w-2xl">
            <input
              type="search"
              placeholder={labels.search}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full rounded-2xl border border-white/12 bg-slate-950/90 py-3.5 pe-4 ps-11 text-base text-white sm:text-sm shadow-[0_12px_40px_rgba(0,0,0,0.35)] outline-none transition focus:border-brand-teal/50 focus:ring-2 focus:ring-brand-teal/20"
            />
            <span
              className="pointer-events-none absolute start-4 top-1/2 -translate-y-1/2 text-slate-500"
              aria-hidden
            >
              <svg viewBox="0 0 20 20" fill="none" className="h-5 w-5" stroke="currentColor" strokeWidth="1.6">
                <circle cx="9" cy="9" r="5.5" />
                <path d="M14 14l3 3" strokeLinecap="round" />
              </svg>
            </span>
          </div>
        </div>
      </section>

      <section className={sectionBlockTight}>
        <div className="grid gap-8 lg:grid-cols-[minmax(0,240px)_1fr] xl:grid-cols-[minmax(0,280px)_1fr] lg:gap-10">
          <aside className="order-2 h-fit lg:order-1 lg:sticky lg:top-24">
            <div className="gradient-border">
              <div className="inner p-5 sm:p-6">
                <ActivitiesFilters
                  locale={locale}
                  value={geoFilters}
                  onChange={setGeoFilters}
                  fallbackCategories={categories}
                />

                {hasActiveFilters ? (
                  <button
                    type="button"
                    onClick={() => {
                      setSearch("");
                      setGeoFilters({
                        city: "",
                        dateFrom: "",
                        dateTo: "",
                        category: "",
                      });
                    }}
                    className="mt-5 w-full rounded-xl border border-white/10 py-2 text-xs text-slate-400 transition hover:border-white/20 hover:text-white"
                  >
                    {locale === "ar" ? "مسح التصفية" : "Clear filters"}
                  </button>
                ) : null}
              </div>
            </div>
          </aside>

          <div className="order-1 min-w-0 lg:order-2" id="activities-grid">
            <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm text-slate-500">{resultLabel}</p>
              {loading ? (
                <span className="text-xs text-teal-ink">{labels.loading}</span>
              ) : null}
            </div>

            {loading ? (
              <div className={gridCards3}>
                {Array.from({ length: 6 }).map((_, i) => (
                  <ActivityCardSkeleton key={i} />
                ))}
              </div>
            ) : sortedActivities.length > 0 ? (
              <ActivityCardGrid
                locale={locale}
                activities={sortedActivities}
                listId="activities_catalog"
                listName="Activities catalog"
                getHighlight={getHighlight}
                showSocialProof={isEnabled("social_proof")}
                showCountdown={isEnabled("countdown")}
                compact
              />
            ) : (
              <div className="rounded-2xl border border-dashed border-white/15 bg-white/[0.03] px-6 py-16 text-center">
                <p className="text-lg font-medium text-slate-300">{labels.noResults}</p>
                <p className="mt-2 text-sm text-slate-500">
                  {locale === "ar" ? "جرّب فلتراً آخر." : "Try another filter."}
                </p>
              </div>
            )}
          </div>
        </div>
      </section>

      {mapEnabled ? (
        <div className={`${siteContainer} mt-12 pb-4`}>
          <ActivitiesLocationsMap
            locale={locale}
            activities={sortedActivities}
            enabled={mapEnabled}
          />
        </div>
      ) : null}
    </div>
  );
}
