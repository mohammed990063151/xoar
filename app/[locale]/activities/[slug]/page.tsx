import type { Metadata } from "next";
import { ActivityDetailView } from "@/components/activities/ActivityDetailView";
import { normalizeActivityFromApi } from "@/lib/activity";
import { isLocale } from "@/lib/i18n";
import { pageMetadata } from "@/lib/seo-service";
import { serverFetch } from "@/services/api";
import type { PlatformFeature } from "@/services/featureService";
import type { Activity } from "@/types/api";
import { notFound } from "next/navigation";
import { TrackEvent } from "@/components/analytics/TrackEvent";
import { JsonLd } from "@/components/seo/JsonLd";
import { activityToItem } from "@/lib/analytics/items";
import {
  activityProductSchema,
  breadcrumbSchema,
  faqSchema,
  graph,
} from "@/lib/seo/structured-data";

export const dynamic = "force-dynamic";

async function fetchActivityDetail(locale: string, slug: string) {
  return serverFetch<{ data: Activity }>(`/api/activities/${locale}/${slug}`, {
    cache: "no-store",
  });
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}): Promise<Metadata> {
  const { locale: loc, slug } = await params;
  if (!isLocale(loc)) return {};
  const detailRes = await fetchActivityDetail(loc, slug);
  const raw = detailRes?.data;
  if (!raw) return {};
  const activity = normalizeActivityFromApi(raw);
  return pageMetadata("activities.detail", loc, `/${loc}/activities/${slug}`, {
    title: activity.title,
    description: activity.description,
  });
}

export default async function ActivityDetailPage({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}): Promise<React.ReactElement> {
  const { locale: loc, slug } = await params;
  if (!isLocale(loc)) notFound();

  const [detailRes, listRes, featuresRes] = await Promise.all([
    fetchActivityDetail(loc, slug),
    serverFetch<{ data: Activity[] }>(`/api/activities/${loc}?per_page=3`, {
      cache: "no-store",
    }),
    serverFetch<{ data: PlatformFeature[] }>(`/api/site/${loc}/features`, {
      cache: "no-store",
    }),
  ]);

  const raw = detailRes?.data;
  if (!raw) notFound();

  const activity = normalizeActivityFromApi(raw);
  const related = (listRes?.data ?? [])
    .map(normalizeActivityFromApi)
    .filter((a) => a.slug !== slug)
    .slice(0, 2);

  const ar = loc === "ar";
  const item = activityToItem(activity);

  return (
    <>
      <JsonLd
        data={graph(
          activityProductSchema(activity, loc),
          faqSchema(activity.faq),
          breadcrumbSchema([
            { name: ar ? "الرئيسية" : "Home", path: `/${loc}` },
            { name: ar ? "الأنشطة الترفيهية" : "Activities", path: `/${loc}/activities` },
            { name: activity.title, path: `/${loc}/activities/${activity.slug}` },
          ]),
        )}
      />
      <TrackEvent
        event="view_item"
        dedupeKey={item.item_id}
        params={{
          ecommerce: { currency: "SAR", value: item.price ?? 0, items: [item] },
          booking_type: "activity",
        }}
      />
      <ActivityDetailView
        activity={activity}
        locale={loc}
        related={related}
        initialFeatures={featuresRes?.data}
      />
    </>
  );
}
