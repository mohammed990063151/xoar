import { activityToItem, ITEM_BRAND, itemId } from "@/lib/analytics/items";
import { activityEndsAt, activityGalleryUrls, activityImageUrl } from "@/lib/activity";
import type { Locale } from "@/lib/i18n";
import { normalizeStorageImageUrl } from "@/lib/image-url";
import { absoluteUrl } from "@/lib/seo";
import type { BlogPostItem } from "@/lib/site-page";
import type { SiteSettings } from "@/services/contentService";
import type { Activity, FaqItem } from "@/types/api";
import type { EquipmentOffering } from "@/types/equipment-offering";
import type { EventOffering } from "@/types/event-offering";

/*
 * schema.org builders. Every page emits a small JSON-LD graph so Google Search,
 * Merchant Center (product snippets), AI crawlers and Search Console's rich
 * result reports can read titles, prices, ratings, availability and FAQs
 * without executing JavaScript. Validate with https://search.google.com/test/rich-results
 */

export type JsonLdNode = Record<string, unknown>;

/** Two-decimal price string; API values may arrive as strings. */
export function money(value: unknown): string {
  const n = Number(value);
  return (Number.isFinite(n) ? n : 0).toFixed(2);
}

export const ORG_ID = absoluteUrl("/#organization");
export const WEBSITE_ID = absoluteUrl("/#website");
const CURRENCY = "SAR";

export function plainText(html: string | null | undefined, max = 5000): string {
  if (!html) return "";
  return html
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);
}

export function absoluteImage(url: string | null | undefined): string | undefined {
  if (!url) return undefined;
  const normalized = normalizeStorageImageUrl(url);
  if (/^https?:\/\//i.test(normalized)) return normalized;
  return absoluteUrl(normalized);
}

function compact<T>(values: (T | null | undefined | false | "")[]): T[] {
  return values.filter((v): v is T => Boolean(v));
}

/* ─── Site-wide ───────────────────────────────────────────────────────────── */

export function organizationSchema(locale: Locale, name: string, settings?: SiteSettings): JsonLdNode {
  const sameAs = Object.values(settings?.social ?? {}).filter((u) => /^https?:\/\//i.test(u));
  const phone = settings?.phone?.trim() || settings?.supportPhone?.trim();
  return {
    "@type": "Organization",
    "@id": ORG_ID,
    name,
    alternateName: locale === "ar" ? "Xora" : "اكزورا",
    url: absoluteUrl(`/${locale}`),
    logo: absoluteImage(settings?.logo) ?? absoluteUrl("/logo-xora.png"),
    ...(settings?.email ? { email: settings.email } : {}),
    ...(phone ? { telephone: phone } : {}),
    ...(sameAs.length ? { sameAs } : {}),
    address: {
      "@type": "PostalAddress",
      ...(settings?.address ? { streetAddress: settings.address } : {}),
      ...(settings?.city ? { addressLocality: settings.city } : {}),
      addressCountry: "SA",
    },
    areaServed: { "@type": "Country", name: "Saudi Arabia" },
    contactPoint: compact([
      phone && {
        "@type": "ContactPoint",
        telephone: phone,
        contactType: "customer service",
        areaServed: "SA",
        availableLanguage: ["Arabic", "English"],
      },
    ]),
  };
}

export function websiteSchema(locale: Locale, name: string): JsonLdNode {
  return {
    "@type": "WebSite",
    "@id": WEBSITE_ID,
    name,
    url: absoluteUrl(`/${locale}`),
    inLanguage: locale === "ar" ? "ar-SA" : "en",
    publisher: { "@id": ORG_ID },
    potentialAction: {
      "@type": "SearchAction",
      target: absoluteUrl(`/${locale}/activities?search={search_term_string}`),
      "query-input": "required name=search_term_string",
    },
  };
}

export interface Crumb {
  readonly name: string;
  readonly path: string;
}

export function breadcrumbSchema(crumbs: readonly Crumb[]): JsonLdNode {
  return {
    "@type": "BreadcrumbList",
    itemListElement: crumbs.map((c, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: c.name,
      item: absoluteUrl(c.path),
    })),
  };
}

export function faqSchema(faq: readonly FaqItem[] | undefined): JsonLdNode | null {
  const rows = (faq ?? []).filter((f) => f.question?.trim() && f.answer?.trim());
  if (!rows.length) return null;
  return {
    "@type": "FAQPage",
    mainEntity: rows.map((f) => ({
      "@type": "Question",
      name: plainText(f.question, 300),
      acceptedAnswer: { "@type": "Answer", text: plainText(f.answer, 2000) },
    })),
  };
}

export function itemListSchema(name: string, urls: readonly { name: string; path: string }[]): JsonLdNode {
  return {
    "@type": "ItemList",
    name,
    numberOfItems: urls.length,
    itemListElement: urls.map((u, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: u.name,
      url: absoluteUrl(u.path),
    })),
  };
}

/* ─── Catalog ─────────────────────────────────────────────────────────────── */

export function activityProductSchema(activity: Activity, locale: Locale): JsonLdNode {
  const path = `/${locale}/activities/${activity.slug}`;
  const item = activityToItem(activity);
  const images = compact([activityImageUrl(activity), ...activityGalleryUrls(activity)])
    .map(absoluteImage)
    .filter((u): u is string => Boolean(u))
    .slice(0, 8);
  const reviews = activity.reviews_count ?? activity.reviewsCount ?? 0;
  const endsAt = activityEndsAt(activity);
  const soldOut = Boolean(activity.isFull);

  return {
    "@type": "Product",
    "@id": absoluteUrl(`${path}#product`),
    sku: item.item_id,
    name: activity.title,
    description: plainText(activity.description) || activity.title,
    image: images,
    url: absoluteUrl(path),
    brand: { "@type": "Brand", name: ITEM_BRAND },
    category: compact(["Activities", activity.badge, activity.city]).join(" > "),
    ...(rating(activity.rating, reviews) ?? {}),
    ...(item.price && item.price > 0
      ? {
          offers: {
            "@type": "Offer",
            url: absoluteUrl(path),
            price: money(item.price),
            priceCurrency: CURRENCY,
            availability: soldOut ? "https://schema.org/SoldOut" : "https://schema.org/InStock",
            ...(endsAt ? { priceValidUntil: endsAt.slice(0, 10) } : {}),
            seller: { "@id": ORG_ID },
            ...(activity.city || activity.location
              ? { areaServed: activity.city ?? activity.location }
              : {}),
          },
        }
      : {}),
  };
}

/** API numbers can arrive as strings ("4.50"); coerce before formatting. */
function rating(raw: number | string | null | undefined, rawCount: number | string | null | undefined): JsonLdNode | null {
  const value = Number(raw);
  const count = Math.floor(Number(rawCount));
  if (!Number.isFinite(value) || value <= 0 || !Number.isFinite(count) || count <= 0) return null;
  return {
    aggregateRating: {
      "@type": "AggregateRating",
      ratingValue: Number(value.toFixed(1)),
      reviewCount: count,
      bestRating: 5,
      worstRating: 1,
    },
  };
}

export function eventOfferingSchema(offering: EventOffering, locale: Locale, basePath: string): JsonLdNode {
  const path = `/${locale}${basePath}/${offering.slug}`;
  const prices = offering.packages
    .map((p) => ({ pkg: p, amount: p.priceAmount ?? 0 }))
    .filter((p) => p.amount > 0);
  const base = offering.basePriceAmount ?? 0;
  const images = compact([offering.image, ...(offering.gallery ?? [])])
    .map(absoluteImage)
    .filter((u): u is string => Boolean(u))
    .slice(0, 8);

  const offers = prices.length
    ? {
        "@type": "AggregateOffer",
        priceCurrency: CURRENCY,
        lowPrice: money(Math.min(...prices.map((p) => p.amount))),
        highPrice: money(Math.max(...prices.map((p) => p.amount))),
        offerCount: prices.length,
        offers: prices.map(({ pkg, amount }) => ({
          "@type": "Offer",
          sku: itemId.event(offering.id, pkg.id),
          name: pkg.title,
          price: money(amount),
          priceCurrency: CURRENCY,
          availability: "https://schema.org/InStock",
          url: absoluteUrl(path),
          seller: { "@id": ORG_ID },
        })),
      }
    : base > 0
      ? {
          "@type": "Offer",
          price: money(base),
          priceCurrency: CURRENCY,
          availability: "https://schema.org/InStock",
          url: absoluteUrl(path),
          seller: { "@id": ORG_ID },
        }
      : null;

  return {
    "@type": "Product",
    "@id": absoluteUrl(`${path}#product`),
    sku: itemId.event(offering.id),
    name: offering.title,
    description: plainText(offering.description) || offering.title,
    ...(images.length ? { image: images } : {}),
    url: absoluteUrl(path),
    brand: { "@type": "Brand", name: ITEM_BRAND },
    category: compact([
      offering.audience === "corporate" ? "Corporate events" : "Private events",
      offering.category,
    ]).join(" > "),
    ...(offers ? { offers } : {}),
  };
}

export function equipmentSchema(offering: EquipmentOffering, locale: Locale): JsonLdNode {
  const path = `/${locale}/equipment/${offering.slug}`;
  const images = compact([offering.image, ...(offering.gallery ?? [])])
    .map(absoluteImage)
    .filter((u): u is string => Boolean(u))
    .slice(0, 8);
  const amounts = [offering.basePriceAmount, ...offering.packages.map((p) => p.priceAmount)].filter((n) => n > 0);

  return {
    "@type": "Product",
    "@id": absoluteUrl(`${path}#product`),
    sku: itemId.equipment(offering.id),
    name: offering.title,
    description: plainText(offering.description ?? offering.specs) || offering.title,
    ...(images.length ? { image: images } : {}),
    url: absoluteUrl(path),
    brand: { "@type": "Brand", name: ITEM_BRAND },
    category: `Event equipment rental > ${offering.category}`,
    ...(amounts.length
      ? {
          offers: {
            "@type": "AggregateOffer",
            priceCurrency: CURRENCY,
            lowPrice: money(Math.min(...amounts)),
            highPrice: money(Math.max(...amounts)),
            offerCount: amounts.length,
            availability: "https://schema.org/InStock",
            url: absoluteUrl(path),
            seller: { "@id": ORG_ID },
          },
        }
      : {}),
  };
}

export function blogPostingSchema(post: BlogPostItem, locale: Locale): JsonLdNode {
  const path = `/${locale}/blog/${post.slug}`;
  const image = absoluteImage(post.image);
  return {
    "@type": post.section === "news" ? "NewsArticle" : "BlogPosting",
    "@id": absoluteUrl(`${path}#article`),
    headline: post.title.slice(0, 110),
    description: plainText(post.excerpt || post.body, 300),
    ...(image ? { image: [image] } : {}),
    ...(post.publishedAt ? { datePublished: post.publishedAt } : {}),
    inLanguage: locale === "ar" ? "ar-SA" : "en",
    mainEntityOfPage: absoluteUrl(path),
    author: { "@id": ORG_ID },
    publisher: { "@id": ORG_ID },
  };
}

/** Wrap nodes in one @graph document. Null nodes are dropped. */
export function graph(...nodes: (JsonLdNode | null | undefined)[]): JsonLdNode {
  return { "@context": "https://schema.org", "@graph": nodes.filter(Boolean) };
}
