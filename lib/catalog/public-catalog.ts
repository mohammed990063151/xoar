import { cache } from "react";
import { normalizeActivityFromApi } from "@/lib/activity";
import type { Locale } from "@/lib/i18n";
import { getBlogPageContent, getServicesPageContent, type BlogPostItem, type ServiceListItem } from "@/lib/site-page";
import { serverFetch } from "@/services/api";
import type { Activity, PaginatedResponse } from "@/types/api";
import type { EquipmentOffering } from "@/types/equipment-offering";
import type { EventOffering, EventOfferingAudience } from "@/types/event-offering";

/*
 * Everything public the platform sells or publishes, loaded once per request
 * (React cache) for the sitemap, the Merchant Center feed and /catalog.json.
 * Every loader degrades to [] when the API is down or during CI builds.
 */

const REVALIDATE = 600;
const MAX_ACTIVITY_PAGES = 20;

export interface PublicCatalog {
  readonly locale: Locale;
  readonly generatedAt: string;
  readonly activities: Activity[];
  readonly events: { readonly individual: EventOffering[]; readonly corporate: EventOffering[] };
  readonly equipment: EquipmentOffering[];
  readonly services: ServiceListItem[];
  readonly blog: BlogPostItem[];
}

async function loadActivities(locale: Locale): Promise<Activity[]> {
  const out: Activity[] = [];
  for (let page = 1; page <= MAX_ACTIVITY_PAGES; page++) {
    const res = await serverFetch<PaginatedResponse<Activity>>(
      `/api/activities/${locale}?per_page=100&page=${page}`,
      { revalidate: REVALIDATE },
    );
    const rows = res?.data ?? [];
    out.push(...rows.map(normalizeActivityFromApi));
    const last = res?.meta?.last_page ?? 1;
    if (!rows.length || page >= last) break;
  }
  // Same activity can appear on two pages if ordering shifts mid-crawl.
  return [...new Map(out.map((a) => [a.id, a])).values()];
}

async function loadEvents(locale: Locale, audience: EventOfferingAudience): Promise<EventOffering[]> {
  const res = await serverFetch<{ data?: EventOffering[] }>(
    `/api/event-offerings/${locale}?audience=${audience}&per_page=100`,
    { revalidate: REVALIDATE },
  );
  return res?.data ?? [];
}

async function loadEquipment(locale: Locale): Promise<EquipmentOffering[]> {
  const res = await serverFetch<{ data?: EquipmentOffering[] }>(
    `/api/equipment-offerings/${locale}?audience=all&per_page=100`,
    { revalidate: REVALIDATE },
  );
  return res?.data ?? [];
}

async function settle<T>(promise: Promise<T>, fallback: T): Promise<T> {
  try {
    return await promise;
  } catch {
    return fallback;
  }
}

export const getPublicCatalog = cache(async (locale: Locale): Promise<PublicCatalog> => {
  const [activities, individual, corporate, equipment, services, blog] = await Promise.all([
    settle(loadActivities(locale), []),
    settle(loadEvents(locale, "individual"), []),
    settle(loadEvents(locale, "corporate"), []),
    settle(loadEquipment(locale), []),
    settle(getServicesPageContent(locale).then((s) => s.items), []),
    settle(getBlogPageContent(locale).then((b) => b.posts), []),
  ]);

  return {
    locale,
    generatedAt: new Date().toISOString(),
    activities: activities.filter((a) => !a.status || a.status === "approved"),
    events: { individual, corporate },
    equipment,
    services,
    blog,
  };
});
