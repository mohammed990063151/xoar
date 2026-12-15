import catalogEvents from "@/lib/analytics/catalog.json";
import { activityToItem, eventOfferingToItem, equipmentToItem } from "@/lib/analytics/items";
import { activityImageUrl } from "@/lib/activity";
import { getPublicCatalog } from "@/lib/catalog/public-catalog";
import { isLocale, type Locale } from "@/lib/i18n";
import { parsePriceAmount } from "@/lib/booking";
import { absoluteUrl } from "@/lib/seo";
import { absoluteImage, plainText } from "@/lib/seo/structured-data";

/*
 * Machine-readable snapshot of the whole public platform:
 *   GET /catalog.json?locale=ar|en
 * Titles, prices, ratings, booking/view counters, availability, URLs, images,
 * plus the analytics event catalog. Only numbers already shown on the public
 * site are included (social-proof counters) — no customer or booking records.
 */

export const revalidate = 600;

export async function GET(request: Request): Promise<Response> {
  const loc = new URL(request.url).searchParams.get("locale") ?? "ar";
  const locale: Locale = isLocale(loc) ? loc : "ar";
  const c = await getPublicCatalog(locale);

  const activities = c.activities.map((a) => {
    const item = activityToItem(a);
    const proof = a.socialProofCard;
    return {
      item_id: item.item_id,
      id: a.id,
      slug: a.slug,
      title: a.title,
      summary: plainText(a.short_label || a.description, 300),
      url: absoluteUrl(`/${locale}/activities/${a.slug}`),
      image: absoluteImage(activityImageUrl(a)),
      city: a.city ?? null,
      location: a.location ?? null,
      category: a.badge ?? null,
      price: item.price ?? 0,
      compare_price: parsePriceAmount(a.comparePrice ?? a.compare_price ?? undefined) || null,
      currency: "SAR",
      coupon: a.activeCoupon?.code ?? null,
      available: !a.isFull,
      duration: a.duration ?? null,
      rating: proof?.rating ?? a.rating ?? null,
      reviews_count: proof?.reviewsCount ?? a.reviews_count ?? a.reviewsCount ?? null,
      stats: {
        total_bookings: a.socialProof?.totalBookings ?? null,
        bookings_last_24h: a.socialProof?.bookingsLast24h ?? null,
        monthly_bookings: proof?.monthlyBookings ?? null,
        views: proof?.viewsCount ?? null,
        seats_left: proof?.seatsLeft ?? a.socialProof?.seatsLeft ?? null,
      },
    };
  });

  const events = (["individual", "corporate"] as const).flatMap((audience) =>
    c.events[audience].map((o) => ({
      item_id: eventOfferingToItem(o).item_id,
      id: o.id,
      slug: o.slug,
      audience,
      category: o.category ?? null,
      title: o.title,
      summary: plainText(o.description, 300),
      url: absoluteUrl(`/${locale}/${audience}-events/${o.slug}`),
      image: absoluteImage(o.image),
      city: o.city ?? null,
      capacity: o.capacity ?? null,
      base_price: o.basePriceAmount ?? null,
      currency: "SAR",
      packages: o.packages.map((p) => ({
        item_id: eventOfferingToItem(o, p).item_id,
        id: p.id,
        title: p.title,
        price: p.priceAmount ?? null,
        features: p.features ?? [],
      })),
    })),
  );

  const equipment = c.equipment.map((q) => ({
    item_id: equipmentToItem(q).item_id,
    id: q.id,
    slug: q.slug,
    category: q.category,
    audience: q.audience,
    title: q.title,
    summary: plainText(q.description, 300),
    url: absoluteUrl(`/${locale}/equipment/${q.slug}`),
    image: absoluteImage(q.image),
    base_price: q.basePriceAmount,
    currency: "SAR",
    packages: q.packages.map((p) => ({
      item_id: equipmentToItem(q, p).item_id,
      id: p.id,
      title: p.title,
      price: p.priceAmount,
    })),
  }));

  const sum = (xs: (number | null)[]): number => xs.reduce<number>((t, x) => t + (x ?? 0), 0);

  const body = {
    $schema_version: 1,
    generated_at: c.generatedAt,
    locale,
    site: absoluteUrl(`/${locale}`),
    feeds: {
      sitemap: absoluteUrl("/sitemap.xml"),
      merchant_center: absoluteUrl(`/feeds/merchant.xml?locale=${locale}`),
      llms: absoluteUrl("/llms.txt"),
    },
    totals: {
      activities: activities.length,
      activities_available: activities.filter((a) => a.available).length,
      event_offerings: events.length,
      event_packages: events.reduce((t, e) => t + e.packages.length, 0),
      equipment: equipment.length,
      services: c.services.length,
      blog_posts: c.blog.length,
      activity_bookings_total: sum(activities.map((a) => a.stats.total_bookings)),
      activity_bookings_last_24h: sum(activities.map((a) => a.stats.bookings_last_24h)),
      activity_views_total: sum(activities.map((a) => a.stats.views)),
    },
    activities,
    events,
    equipment,
    services: c.services.map((s) => ({
      slug: s.slug,
      title: s.title,
      summary: plainText(s.description, 300),
      url: absoluteUrl(`/${locale}/services/${s.slug}`),
    })),
    blog: c.blog.map((p) => ({
      slug: p.slug,
      section: p.section,
      title: p.title,
      excerpt: plainText(p.excerpt, 300),
      published_at: p.publishedAt || null,
      url: absoluteUrl(`/${locale}/blog/${p.slug}`),
    })),
    analytics_events: catalogEvents.events,
  };

  return Response.json(body, {
    headers: { "Cache-Control": "public, max-age=300, s-maxage=600" },
  });
}
