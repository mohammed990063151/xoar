import { activityImageUrl, activityGalleryUrls } from "@/lib/activity";
import { activityToItem, eventOfferingToItem, equipmentToItem, ITEM_BRAND } from "@/lib/analytics/items";
import { getPublicCatalog } from "@/lib/catalog/public-catalog";
import { isLocale, type Locale } from "@/lib/i18n";
import { parsePriceAmount } from "@/lib/booking";
import { absoluteUrl } from "@/lib/seo";
import { absoluteImage, plainText } from "@/lib/seo/structured-data";

/*
 * Google Merchant Center feed (RSS 2.0 + g: namespace).
 *   https://xoraevents.com/feeds/merchant.xml?locale=ar          ← Arabic feed (Saudi Arabia)
 *   https://xoraevents.com/feeds/merchant.xml?locale=en          ← English feed
 *   …&include=activities,events,equipment                          ← pick product types
 * `g:id` equals GA4 items[].item_id, so Ads dynamic remarketing and
 * Merchant reports join on the same ids.
 */

export const revalidate = 3600;

type Kind = "activities" | "events" | "equipment";
const DEFAULT_KINDS: Kind[] = ["activities", "events"];

interface FeedProduct {
  id: string;
  groupId?: string;
  title: string;
  description: string;
  link: string;
  image?: string;
  extraImages: string[];
  price: number;
  salePrice?: number;
  available: boolean;
  productType: string;
  googleCategory: string;
  labels: (string | undefined | null)[];
}

const esc = (v: string): string =>
  v
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "");

const money = (n: unknown): string => `${(Number.isFinite(Number(n)) ? Number(n) : 0).toFixed(2)} SAR`;

function tag(name: string, value: string | undefined | null): string {
  return value ? `<g:${name}>${esc(value)}</g:${name}>` : "";
}

function toXml(p: FeedProduct): string {
  return [
    "<item>",
    tag("id", p.id),
    tag("item_group_id", p.groupId),
    tag("title", p.title.slice(0, 150)),
    tag("description", p.description.slice(0, 5000) || p.title),
    tag("link", p.link),
    tag("image_link", p.image),
    ...p.extraImages.slice(0, 10).map((u) => tag("additional_image_link", u)),
    tag("availability", p.available ? "in_stock" : "out_of_stock"),
    tag("price", money(p.price)),
    p.salePrice !== undefined ? tag("sale_price", money(p.salePrice)) : "",
    tag("brand", ITEM_BRAND),
    tag("condition", "new"),
    tag("identifier_exists", "no"),
    tag("product_type", p.productType),
    tag("google_product_category", p.googleCategory),
    ...p.labels.slice(0, 5).map((l, i) => tag(`custom_label_${i}`, l ?? undefined)),
    "</item>",
  ].join("");
}

function images(urls: (string | null | undefined)[]): string[] {
  return urls.map((u) => absoluteImage(u ?? undefined)).filter((u): u is string => Boolean(u));
}

export async function GET(request: Request): Promise<Response> {
  const params = new URL(request.url).searchParams;
  const loc = params.get("locale") ?? "ar";
  const locale: Locale = isLocale(loc) ? loc : "ar";
  const kinds = (params.get("include")?.split(",").filter((k): k is Kind =>
    ["activities", "events", "equipment"].includes(k),
  ) ?? DEFAULT_KINDS) as Kind[];

  const catalog = await getPublicCatalog(locale);
  const products: FeedProduct[] = [];

  if (kinds.includes("activities")) {
    for (const a of catalog.activities) {
      const item = activityToItem(a);
      if (!item.price || item.price <= 0) continue;
      const compare = parsePriceAmount(a.comparePrice ?? a.compare_price ?? undefined);
      const imgs = images([activityImageUrl(a), ...activityGalleryUrls(a)]);
      products.push({
        id: item.item_id,
        title: a.title,
        description: plainText(a.description),
        link: absoluteUrl(`/${locale}/activities/${a.slug}`),
        image: imgs[0],
        extraImages: imgs.slice(1),
        price: compare > item.price ? compare : item.price,
        ...(compare > item.price ? { salePrice: item.price } : {}),
        available: !a.isFull,
        productType: ["Activities", a.badge].filter(Boolean).join(" > "),
        googleCategory: "Arts & Entertainment > Event Tickets",
        labels: ["activity", a.city ?? a.location, a.badge, a.activeCoupon ? "on_sale" : undefined],
      });
    }
  }

  if (kinds.includes("events")) {
    for (const [audience, list] of Object.entries(catalog.events)) {
      for (const offering of list) {
        const base = `/${locale}/${audience}-events/${offering.slug}`;
        const imgs = images([offering.image, ...(offering.gallery ?? [])]);
        for (const pkg of offering.packages) {
          const item = eventOfferingToItem(offering, pkg);
          if (!item.price || item.price <= 0) continue;
          products.push({
            id: item.item_id,
            groupId: `event_${offering.id}`,
            title: item.item_name,
            description: plainText(pkg.description || pkg.details || offering.description),
            link: absoluteUrl(base),
            image: absoluteImage(pkg.image) ?? imgs[0],
            extraImages: imgs,
            price: item.price,
            available: true,
            productType: ["Events", audience === "corporate" ? "Corporate" : "Individual", offering.category]
              .filter(Boolean)
              .join(" > "),
            googleCategory: "Arts & Entertainment > Party & Celebration",
            labels: ["event", audience, offering.city, offering.category],
          });
        }
      }
    }
  }

  if (kinds.includes("equipment")) {
    for (const q of catalog.equipment) {
      const item = equipmentToItem(q);
      if (!item.price || item.price <= 0) continue;
      const imgs = images([q.image, ...(q.gallery ?? [])]);
      products.push({
        id: item.item_id,
        title: q.title,
        description: plainText(q.description ?? q.specs),
        link: absoluteUrl(`/${locale}/equipment/${q.slug}`),
        image: imgs[0],
        extraImages: imgs.slice(1),
        price: item.price,
        available: true,
        productType: `Equipment rental > ${q.category}`,
        googleCategory: "Electronics > Audio",
        labels: ["equipment", q.category, q.city, q.audience],
      });
    }
  }

  const title = locale === "ar" ? "اكزورا — الأنشطة والفعاليات" : "Xora — Activities & Events";
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0"><channel><title>${esc(title)}</title><link>${esc(absoluteUrl(`/${locale}`))}</link><description>${esc(title)}</description>${products.map(toXml).join("\n")}</channel></rss>`;

  return new Response(xml, {
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control": "public, max-age=900, s-maxage=3600",
      "X-Robots-Tag": "noindex",
    },
  });
}
