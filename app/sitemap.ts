import type { MetadataRoute } from "next";
import { getPublicCatalog } from "@/lib/catalog/public-catalog";
import { absoluteImage } from "@/lib/seo/structured-data";
import { absoluteUrl } from "@/lib/seo";
import { activityImageUrl } from "@/lib/activity";

// Rebuilt at runtime (CI builds skip the API), so new activities appear within the hour.
export const revalidate = 3600;

type Freq = NonNullable<MetadataRoute.Sitemap[number]["changeFrequency"]>;

const STATIC_PATHS: readonly { path: string; freq: Freq; priority: number }[] = [
  { path: "", freq: "daily", priority: 1 },
  { path: "/activities", freq: "daily", priority: 0.9 },
  { path: "/individual-events", freq: "weekly", priority: 0.9 },
  { path: "/corporate-events", freq: "weekly", priority: 0.9 },
  { path: "/annual-corporate-event", freq: "monthly", priority: 0.8 },
  { path: "/equipment", freq: "weekly", priority: 0.8 },
  { path: "/services", freq: "monthly", priority: 0.7 },
  { path: "/events", freq: "weekly", priority: 0.7 },
  { path: "/works", freq: "monthly", priority: 0.6 },
  { path: "/request-event", freq: "monthly", priority: 0.7 },
  { path: "/about", freq: "monthly", priority: 0.5 },
  { path: "/partners", freq: "monthly", priority: 0.5 },
  { path: "/blog", freq: "weekly", priority: 0.6 },
  { path: "/careers", freq: "weekly", priority: 0.4 },
  { path: "/contact", freq: "monthly", priority: 0.6 },
  { path: "/privacy-policy", freq: "yearly", priority: 0.2 },
  { path: "/terms", freq: "yearly", priority: 0.2 },
];

function entry(
  path: string,
  freq: Freq,
  priority: number,
  extra: { lastModified?: string | Date; images?: (string | undefined | null)[] } = {},
): MetadataRoute.Sitemap {
  const images = (extra.images ?? [])
    .map((u) => absoluteImage(u ?? undefined))
    .filter((u): u is string => Boolean(u))
    .slice(0, 5);
  return (["ar", "en"] as const).map((locale) => ({
    url: absoluteUrl(`/${locale}${path}`),
    lastModified: extra.lastModified ?? new Date(),
    changeFrequency: freq,
    priority,
    alternates: {
      languages: {
        ar: absoluteUrl(`/ar${path}`),
        en: absoluteUrl(`/en${path}`),
        "x-default": absoluteUrl(`/ar${path}`),
      },
    },
    ...(images.length ? { images } : {}),
  }));
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  // Each locale lists only what exists in that locale, so no URL in the sitemap 404s.
  // Only URLs that exist in BOTH languages get hreflang pairs (entry() emits both).
  const [ar, en] = await Promise.all([getPublicCatalog("ar"), getPublicCatalog("en")]);
  const out: MetadataRoute.Sitemap = [];

  for (const s of STATIC_PATHS) out.push(...entry(s.path, s.freq, s.priority));

  const enActivitySlugs = new Set(en.activities.map((a) => a.slug));
  const enEvents = new Set([...en.events.individual, ...en.events.corporate].map((e) => e.slug));
  const enEquipment = new Set(en.equipment.map((q) => q.slug));
  const enServices = new Set(en.services.map((s) => s.slug));
  const enBlog = new Set(en.blog.map((p) => p.slug));

  for (const a of ar.activities) {
    if (!enActivitySlugs.has(a.slug)) continue;
    out.push(
      ...entry(`/activities/${a.slug}`, "daily", 0.9, {
        lastModified: a.updated_at,
        images: [activityImageUrl(a), ...(a.gallery ?? []).slice(0, 4)],
      }),
    );
  }
  for (const e of ar.events.individual) {
    if (!enEvents.has(e.slug)) continue;
    out.push(...entry(`/individual-events/${e.slug}`, "weekly", 0.8, { images: [e.image] }));
  }
  for (const e of ar.events.corporate) {
    if (!enEvents.has(e.slug)) continue;
    out.push(...entry(`/corporate-events/${e.slug}`, "weekly", 0.8, { images: [e.image] }));
  }
  for (const q of ar.equipment) {
    if (!enEquipment.has(q.slug)) continue;
    out.push(...entry(`/equipment/${q.slug}`, "weekly", 0.7, { images: [q.image] }));
  }
  for (const s of ar.services) {
    if (!enServices.has(s.slug)) continue;
    out.push(...entry(`/services/${s.slug}`, "monthly", 0.6, { images: [s.image] }));
  }
  for (const p of ar.blog) {
    if (!enBlog.has(p.slug)) continue;
    out.push(
      ...entry(`/blog/${p.slug}`, "monthly", 0.5, {
        lastModified: p.publishedAt || undefined,
        images: [p.image],
      }),
    );
  }

  return out;
}
