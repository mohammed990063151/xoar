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

type Extra = { lastModified?: string | Date; images?: (string | undefined | null)[] };

function cleanImages(images: Extra["images"]): string[] {
  return (images ?? [])
    .map((u) => absoluteImage(u ?? undefined))
    .filter((u): u is string => Boolean(u))
    .slice(0, 5);
}

/** One URL in one language. hreflang is only added when the other language has the same page. */
function entryFor(
  locale: "ar" | "en",
  path: string,
  otherPath: string | null,
  freq: Freq,
  priority: number,
  extra: Extra = {},
): MetadataRoute.Sitemap[number] {
  const images = cleanImages(extra.images);
  const arPath = locale === "ar" ? path : otherPath;
  const enPath = locale === "en" ? path : otherPath;
  return {
    url: absoluteUrl(`/${locale}${path}`),
    lastModified: extra.lastModified ?? new Date(),
    changeFrequency: freq,
    priority,
    ...(otherPath !== null && arPath !== null && enPath !== null
      ? {
          alternates: {
            languages: {
              ar: absoluteUrl(`/ar${arPath}`),
              en: absoluteUrl(`/en${enPath}`),
              "x-default": absoluteUrl(`/ar${arPath}`),
            },
          },
        }
      : {}),
    ...(images.length ? { images } : {}),
  };
}

type Keyed = { slug: string; id?: number | string | null };

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  // Slugs can differ per language (and some pages exist in one language only), so each
  // language lists its own pages. A page is paired with its twin by id when both sides
  // have one, otherwise by identical slug; only paired pages get hreflang alternates.
  const [ar, en] = await Promise.all([getPublicCatalog("ar"), getPublicCatalog("en")]);
  const out: MetadataRoute.Sitemap = [];

  for (const s of STATIC_PATHS) {
    out.push(entryFor("ar", s.path, s.path, s.freq, s.priority));
    out.push(entryFor("en", s.path, s.path, s.freq, s.priority));
  }

  function section<T extends Keyed>(
    base: string,
    arItems: readonly T[],
    enItems: readonly T[],
    freq: Freq,
    priority: number,
    extra: (item: T) => Extra,
  ): void {
    const keyOf = (x: T): string => (x.id != null ? `id:${x.id}` : `slug:${x.slug}`);
    const arByKey = new Map(arItems.map((x) => [keyOf(x), x]));
    const enByKey = new Map(enItems.map((x) => [keyOf(x), x]));
    for (const x of arItems) {
      const twin = enByKey.get(keyOf(x));
      out.push(entryFor("ar", `${base}/${x.slug}`, twin ? `${base}/${twin.slug}` : null, freq, priority, extra(x)));
    }
    for (const x of enItems) {
      const twin = arByKey.get(keyOf(x));
      out.push(entryFor("en", `${base}/${x.slug}`, twin ? `${base}/${twin.slug}` : null, freq, priority, extra(x)));
    }
  }

  section("/activities", ar.activities, en.activities, "daily", 0.9, (a) => ({
    lastModified: a.updated_at,
    images: [activityImageUrl(a), ...(a.gallery ?? []).slice(0, 4)],
  }));
  section("/individual-events", ar.events.individual, en.events.individual, "weekly", 0.8, (e) => ({ images: [e.image] }));
  section("/corporate-events", ar.events.corporate, en.events.corporate, "weekly", 0.8, (e) => ({ images: [e.image] }));
  section("/equipment", ar.equipment, en.equipment, "weekly", 0.7, (q) => ({ images: [q.image] }));
  section("/services", ar.services, en.services, "monthly", 0.6, (s) => ({ images: [s.image] }));
  section("/blog", ar.blog, en.blog, "monthly", 0.5, (p) => ({
    lastModified: p.publishedAt || undefined,
    images: [p.image],
  }));

  return out;
}
