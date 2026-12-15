/**
 * Xora SEO / Analytics audit — crawls the site like Googlebot (server HTML) and reports
 * everything Google Search, GA4/GTM, Google Ads and Merchant Center depend on.
 *
 *   node scripts/seo-audit.ts                                  # http://localhost:3000
 *   node scripts/seo-audit.ts --base https://xoraevents.com --max 400
 *   node scripts/seo-audit.ts --base http://localhost:3000 --fail-on error   # CI gate
 *
 * Output: reports/seo-audit/{report.json, report.md, issues.csv, inventory.csv}
 * Requires Node ≥ 22.18 / 24 (runs TypeScript natively, zero dependencies).
 */

import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";

/* ─── CLI ─────────────────────────────────────────────────────────────────── */

function arg(name: string, fallback: string): string {
  const i = process.argv.indexOf(`--${name}`);
  return i > -1 && process.argv[i + 1] ? process.argv[i + 1] : fallback;
}

const BASE = arg("base", "http://localhost:3000").replace(/\/$/, "");
const MAX_PAGES = Number(arg("max", "300"));
const OUT_DIR = arg("out", "reports/seo-audit");
const FAIL_ON = arg("fail-on", "none") as "none" | "error" | "warning";
const CONCURRENCY = Number(arg("concurrency", "4"));
const UA = "XoraSeoAudit/1.0 (+https://xoraevents.com)";

/* ─── Types ───────────────────────────────────────────────────────────────── */

type Severity = "error" | "warning" | "info";

interface Issue {
  severity: Severity;
  code: string;
  url: string;
  message: string;
  detail?: string;
}

interface InventoryRow {
  url: string;
  source: "json-ld" | "data-ga-item" | "merchant-feed";
  id: string;
  name: string;
  type: string;
  price: string;
  currency: string;
  availability: string;
  rating: string;
  reviews: string;
}

interface PageReport {
  url: string;
  status: number;
  ms: number;
  title: string;
  description: string;
  canonical: string;
  lang: string;
  hreflang: string[];
  robots: string;
  ogImage: string;
  h1: string[];
  jsonLdTypes: string[];
  links: number;
  buttons: number;
  namedByDataTrack: number;
  images: number;
  imagesMissingAlt: number;
  imagesDecorative: number;
  gaItems: number;
}

/* ─── Tiny HTML helpers (React output escapes < > in attributes) ─────────── */

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", "#39": "'", "#x27": "'" };

function decode(s: string): string {
  return s.replace(/&(#x[0-9a-f]+|#\d+|\w+);/gi, (m, e: string) => {
    if (e[0] === "#") {
      const code = e[1].toLowerCase() === "x" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      return Number.isFinite(code) ? String.fromCodePoint(code) : m;
    }
    return ENTITIES[e.toLowerCase()] ?? m;
  });
}

function attrs(raw: string): Record<string, string> {
  const out: Record<string, string> = {};
  const re = /([:@\w.-]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+)))?/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(raw))) out[m[1].toLowerCase()] = decode(m[2] ?? m[3] ?? m[4] ?? "");
  return out;
}

function stripTags(html: string): string {
  return decode(html.replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();
}

function tags(html: string, name: string): Record<string, string>[] {
  const re = new RegExp(`<${name}\\b([^>]*)>`, "gi");
  const out: Record<string, string>[] = [];
  let m: RegExpExecArray | null;
  while ((m = re.exec(html))) out.push(attrs(m[1]));
  return out;
}

function paired(html: string, name: string): { attrs: Record<string, string>; inner: string }[] {
  const re = new RegExp(`<${name}\\b([^>]*)>([\\s\\S]*?)<\\/${name}>`, "gi");
  const out: { attrs: Record<string, string>; inner: string }[] = [];
  let m: RegExpExecArray | null;
  while ((m = re.exec(html))) out.push({ attrs: attrs(m[1]), inner: m[2] });
  return out;
}

/** Accessible name per the common cases: aria-label → title → text → inner img alt. */
function accessibleName(a: Record<string, string>, inner: string): string {
  if (a["aria-label"]?.trim()) return a["aria-label"].trim();
  if (a["aria-labelledby"]) return `[labelledby:${a["aria-labelledby"]}]`;
  const text = stripTags(inner.replace(/<svg[\s\S]*?<\/svg>/gi, " "));
  if (text) return text;
  const alts = tags(inner, "img").map((i) => i.alt?.trim()).filter(Boolean);
  if (alts.length) return alts.join(" ");
  if (a.title?.trim()) return a.title.trim();
  return "";
}

const GENERIC_LINK_TEXT = new Set([
  "click here", "here", "more", "read more", "learn more", "link", "details", "view",
  "اضغط هنا", "هنا", "المزيد", "اقرأ المزيد", "التفاصيل", "عرض", "اعرف المزيد", "رابط",
]);

const BAD_IMAGE_NAME = /^(img[_-]?\d+|dsc[_-]?\d+|image\d*|photo\d*|screenshot.*|untitled.*|download\d*|whatsapp image.*|[0-9a-f]{16,}|[0-9a-f-]{36}|\d{6,})\.(jpe?g|png|webp|avif|gif)$/i;

function imageFileName(src: string): string {
  try {
    const u = new URL(src, BASE);
    const inner = u.pathname.startsWith("/_next/image") ? u.searchParams.get("url") ?? "" : u.pathname;
    return decodeURIComponent(inner.split("?")[0].split("/").pop() ?? "");
  } catch {
    return "";
  }
}

/* ─── Crawl ───────────────────────────────────────────────────────────────── */

const issues: Issue[] = [];
const inventory: InventoryRow[] = [];
const pages: PageReport[] = [];

function issue(severity: Severity, code: string, url: string, message: string, detail?: string): void {
  issues.push({ severity, code, url, message, ...(detail ? { detail: detail.slice(0, 300) } : {}) });
}

async function get(url: string): Promise<{ status: number; text: string; ms: number; type: string }> {
  const t0 = Date.now();
  try {
    const res = await fetch(url, { headers: { "User-Agent": UA, Accept: "text/html,application/xml,application/json" }, redirect: "follow", signal: AbortSignal.timeout(30_000) });
    return { status: res.status, text: await res.text(), ms: Date.now() - t0, type: res.headers.get("content-type") ?? "" };
  } catch (e) {
    return { status: 0, text: String(e), ms: Date.now() - t0, type: "" };
  }
}

function normalize(href: string, from: string): string | null {
  try {
    const u = new URL(href, from);
    if (u.origin !== new URL(BASE).origin) return null;
    if (!/^\/(ar|en)(\/|$)/.test(u.pathname)) return null;
    if (/\/(account|payment|group)(\/|$)/.test(u.pathname)) return null;
    u.hash = "";
    u.search = "";
    return u.href.replace(/\/$/, "");
  } catch {
    return null;
  }
}

function collectJsonLd(html: string, url: string): { types: string[]; nodes: Record<string, unknown>[] } {
  const types: string[] = [];
  const nodes: Record<string, unknown>[] = [];
  const re = /<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(html))) {
    try {
      const data = JSON.parse(m[1]) as Record<string, unknown>;
      const list = Array.isArray(data["@graph"]) ? (data["@graph"] as Record<string, unknown>[]) : [data];
      for (const n of list) {
        nodes.push(n);
        const t = n["@type"];
        types.push(...(Array.isArray(t) ? t.map(String) : t ? [String(t)] : []));
      }
    } catch (e) {
      issue("error", "jsonld_invalid", url, "JSON-LD block is not valid JSON", String(e));
    }
  }
  return { types, nodes };
}

function auditStructuredData(nodes: Record<string, unknown>[], url: string): void {
  for (const n of nodes) {
    if (n["@type"] !== "Product") continue;
    const offers = (n.offers ?? {}) as Record<string, unknown>;
    const rating = (n.aggregateRating ?? {}) as Record<string, unknown>;
    if (!n.image) issue("warning", "product_no_image", url, `Product "${n.name}" has no image (Merchant listings require one)`);
    if (!n.offers) issue("warning", "product_no_offer", url, `Product "${n.name}" has no offers/price — not eligible for price rich results`);
    inventory.push({
      url,
      source: "json-ld",
      id: String(n.sku ?? ""),
      name: String(n.name ?? ""),
      type: String(n.category ?? "Product"),
      price: String(offers.price ?? (offers.lowPrice ? `${offers.lowPrice}-${offers.highPrice}` : "")),
      currency: String(offers.priceCurrency ?? ""),
      availability: String(offers.availability ?? "").replace("https://schema.org/", ""),
      rating: String(rating.ratingValue ?? ""),
      reviews: String(rating.reviewCount ?? ""),
    });
  }
}

function auditPage(url: string, status: number, ms: number, html: string): string[] {
  const headEnd = html.search(/<\/head>/i);
  if (headEnd < 0) issue("error", "head_unclosed", url, "HTML has no closing </head> — response may be truncated", `length=${html.length}`);
  const head = headEnd >= 0 ? html.slice(0, headEnd + 7) : html;
  const metas = tags(head, "meta");
  const linksHead = tags(head, "link");
  const meta = (key: string): string =>
    metas.find((m) => m.name?.toLowerCase() === key || m.property?.toLowerCase() === key)?.content ?? "";

  const title = stripTags(paired(head, "title")[0]?.inner ?? "");
  const description = meta("description");
  const canonical = linksHead.find((l) => l.rel === "canonical")?.href ?? "";
  const hreflang = linksHead.filter((l) => l.rel === "alternate" && l.hreflang).map((l) => l.hreflang);
  const htmlTag = tags(html, "html")[0] ?? {};
  const body = html.replace(/<script[\s\S]*?<\/script>/gi, "").replace(/<style[\s\S]*?<\/style>/gi, "");
  const h1 = paired(body, "h1").map((h) => stripTags(h.inner));

  // Head checks
  if (status !== 200) issue("error", "http_status", url, `HTTP ${status}`);
  if (!title) issue("error", "title_missing", url, "Missing <title>");
  else if (title.length > 65) issue("warning", "title_long", url, `Title is ${title.length} chars (Google shows ~60)`, title);
  if (!description) issue("error", "description_missing", url, "Missing meta description");
  else if (description.length < 70 || description.length > 170) issue("warning", "description_length", url, `Meta description is ${description.length} chars (aim for 70–160)`, description);
  if (!canonical) issue("warning", "canonical_missing", url, "Missing canonical link");
  if (hreflang.length < 2) issue("warning", "hreflang_missing", url, "Missing ar/en hreflang alternates");
  if (!meta("og:image")) issue("warning", "og_image_missing", url, "Missing og:image (social + Ads previews)");
  if (h1.length === 0) issue("error", "h1_missing", url, "No <h1> in server HTML");
  if (h1.length > 1) issue("warning", "h1_multiple", url, `${h1.length} <h1> elements`, h1.join(" | "));
  if (ms > 3000) issue("warning", "slow_response", url, `Server response took ${ms} ms`);

  const { types, nodes } = collectJsonLd(html, url);
  if (!types.length) issue("warning", "jsonld_missing", url, "No structured data (JSON-LD)");
  auditStructuredData(nodes, url);

  // Links + buttons
  const anchors = paired(body, "a");
  const buttons = paired(body, "button");
  let named = 0;
  const textToHrefs = new Map<string, Set<string>>();
  for (const { attrs: a, inner } of anchors) {
    if (a["data-track"]) named++;
    const name = accessibleName(a, inner);
    if (!name) issue("error", "link_no_name", url, "Link has no accessible name (Google + screen readers see nothing)", `href=${a.href ?? ""}`);
    else if (GENERIC_LINK_TEXT.has(name.toLowerCase())) issue("warning", "link_generic_text", url, `Generic link text "${name}" — describe the destination`, `href=${a.href ?? ""}`);
    if (name && a.href) {
      const set = textToHrefs.get(name) ?? new Set<string>();
      set.add(a.href);
      textToHrefs.set(name, set);
    }
    if (a.target === "_blank" && !/noopener/.test(a.rel ?? "")) issue("info", "blank_no_noopener", url, "target=_blank without rel=noopener", a.href);
  }
  for (const [name, hrefs] of textToHrefs) {
    if (hrefs.size > 1) issue("info", "link_text_ambiguous", url, `Same link text "${name}" goes to ${hrefs.size} different URLs`, [...hrefs].slice(0, 4).join(" , "));
  }
  for (const { attrs: a, inner } of buttons) {
    if (a["data-track"]) named++;
    if (!accessibleName(a, inner)) issue("error", "button_no_name", url, "Button has no accessible name", stripTags(inner).slice(0, 60) || a.class?.slice(0, 80));
  }
  const unnamed = anchors.length + buttons.length - named;
  if (unnamed > 0) issue("info", "track_auto_named", url, `${unnamed} of ${anchors.length + buttons.length} links/buttons have no data-track id (GA4 reports them as auto:…)`);

  // Images
  const imgs = tags(body, "img");
  let missingAlt = 0;
  let decorative = 0;
  for (const img of imgs) {
    const src = img.src ?? img["data-src"] ?? "";
    if (src.startsWith("data:")) continue;
    if (!("alt" in img)) {
      missingAlt++;
      issue("error", "img_alt_missing", url, "Image without alt attribute", src);
    } else if (!img.alt.trim()) {
      decorative++;
    }
    const file = imageFileName(src);
    if (file && BAD_IMAGE_NAME.test(file)) issue("warning", "img_filename", url, `Non-descriptive image file name "${file}" — rename (e.g. quad-bike-riyadh-desert.webp)`, src);
    if (/\.(jpe?g|png)$/i.test(file) && !src.includes("/_next/image")) issue("info", "img_not_optimized", url, `Image served without next/image optimisation (no WebP/AVIF)`, src);
  }

  // Analytics items exposed to GTM
  const gaItems = [...body.matchAll(/data-ga-item="([^"]*)"/g)].map((m) => decode(m[1]));
  for (const raw of gaItems) {
    try {
      const it = JSON.parse(raw) as Record<string, unknown>;
      inventory.push({ url, source: "data-ga-item", id: String(it.item_id), name: String(it.item_name), type: String(it.item_category ?? ""), price: String(it.price ?? ""), currency: "SAR", availability: "", rating: "", reviews: "" });
      if (!it.price) issue("info", "ga_item_no_price", url, `Card "${it.item_name}" has price 0 in analytics`);
    } catch {
      issue("error", "ga_item_invalid", url, "data-ga-item is not valid JSON", raw);
    }
  }

  pages.push({
    url, status, ms, title, description, canonical,
    lang: htmlTag.lang ?? "", hreflang, robots: meta("robots"), ogImage: meta("og:image"), h1,
    jsonLdTypes: [...new Set(types)],
    links: anchors.length, buttons: buttons.length, namedByDataTrack: named,
    images: imgs.length, imagesMissingAlt: missingAlt, imagesDecorative: decorative, gaItems: gaItems.length,
  });

  return anchors.map((a) => a.attrs.href).filter((h): h is string => Boolean(h));
}

async function seedUrls(): Promise<string[]> {
  const { status, text } = await get(`${BASE}/sitemap.xml`);
  if (status !== 200) {
    issue("error", "sitemap_unreachable", `${BASE}/sitemap.xml`, `sitemap.xml returned HTTP ${status}`);
    return [`${BASE}/ar`, `${BASE}/en`];
  }
  const locs = [...text.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1].trim());
  // Re-root production URLs onto the audited host (e.g. auditing localhost).
  return locs.map((u) => {
    try {
      const p = new URL(u);
      return `${BASE}${p.pathname}`;
    } catch {
      return u;
    }
  });
}

async function crawl(): Promise<void> {
  const queue = await seedUrls();
  if (!queue.includes(`${BASE}/ar`)) queue.unshift(`${BASE}/ar`, `${BASE}/en`);
  const seen = new Set<string>(queue);
  let done = 0;

  async function worker(): Promise<void> {
    while (queue.length && done < MAX_PAGES) {
      const url = queue.shift()!;
      done++;
      const res = await get(url);
      process.stdout.write(`\r  crawled ${done}/${Math.min(MAX_PAGES, seen.size)}  ${url.slice(-60).padEnd(60)}`);
      if (!res.type.includes("html")) {
        issue("error", "http_status", url, `HTTP ${res.status} (${res.type || "no response"})`);
        continue;
      }
      const hrefs = auditPage(url, res.status, res.ms, res.text);
      for (const h of hrefs) {
        const n = normalize(h, url);
        if (n && !seen.has(n)) {
          seen.add(n);
          queue.push(n);
        }
      }
    }
  }
  await Promise.all(Array.from({ length: CONCURRENCY }, worker));
  process.stdout.write("\n");

  // Pages the sitemap misses but links reach.
  const sitemapSet = new Set((await seedUrls()).map((u) => u.replace(/\/$/, "")));
  for (const p of pages) {
    if (p.status === 200 && !sitemapSet.has(p.url.replace(/\/$/, "")) && !/noindex/.test(p.robots)) {
      issue("warning", "not_in_sitemap", p.url, "Indexable page is linked but missing from sitemap.xml");
    }
  }
}

/* ─── Feeds ───────────────────────────────────────────────────────────────── */

async function auditFeeds(): Promise<Record<string, unknown>> {
  const out: Record<string, unknown> = {};

  const robots = await get(`${BASE}/robots.txt`);
  out.robots = robots.status;
  if (!/Sitemap:/i.test(robots.text)) issue("warning", "robots_no_sitemap", `${BASE}/robots.txt`, "robots.txt does not list the sitemap");

  for (const locale of ["ar", "en"]) {
    const feedUrl = `${BASE}/feeds/merchant.xml?locale=${locale}`;
    const feed = await get(feedUrl);
    const items = [...feed.text.matchAll(/<item>([\s\S]*?)<\/item>/g)].map((m) => m[1]);
    out[`merchant_${locale}`] = { status: feed.status, items: items.length };
    if (feed.status !== 200) issue("error", "merchant_feed", feedUrl, `Merchant feed returned HTTP ${feed.status}`);
    else if (!items.length) issue("warning", "merchant_feed_empty", feedUrl, "Merchant feed has no products (API down or no priced items)");
    for (const it of items) {
      const field = (k: string): string => decode(it.match(new RegExp(`<g:${k}>([\\s\\S]*?)</g:${k}>`))?.[1] ?? "");
      const id = field("id");
      for (const req of ["id", "title", "description", "link", "image_link", "price", "availability", "brand"]) {
        if (!field(req)) issue("error", "merchant_field_missing", feedUrl, `Feed item ${id || "?"} is missing g:${req}`);
      }
      if (locale === "ar") {
        inventory.push({ url: field("link"), source: "merchant-feed", id, name: field("title"), type: field("product_type"), price: field("sale_price") || field("price"), currency: "SAR", availability: field("availability"), rating: "", reviews: "" });
      }
    }
  }

  const cat = await get(`${BASE}/catalog.json?locale=ar`);
  try {
    const json = JSON.parse(cat.text) as { totals?: Record<string, number> };
    out.catalog_totals = json.totals ?? {};
  } catch {
    issue("error", "catalog_json", `${BASE}/catalog.json`, `catalog.json is not valid JSON (HTTP ${cat.status})`);
  }
  return out;
}

/* ─── Report ──────────────────────────────────────────────────────────────── */

function csv(rows: Record<string, unknown>[]): string {
  if (!rows.length) return "";
  const keys = Object.keys(rows[0]);
  const cell = (v: unknown): string => `"${String(v ?? "").replace(/"/g, '""')}"`;
  return "﻿" + [keys.join(","), ...rows.map((r) => keys.map((k) => cell(r[k])).join(","))].join("\n");
}

function markdown(feeds: Record<string, unknown>): string {
  const count = (s: Severity): number => issues.filter((i) => i.severity === s).length;
  const byCode = new Map<string, Issue[]>();
  for (const i of issues) byCode.set(i.code, [...(byCode.get(i.code) ?? []), i]);
  const totalCtl = pages.reduce((t, p) => t + p.links + p.buttons, 0);
  const named = pages.reduce((t, p) => t + p.namedByDataTrack, 0);
  const imgs = pages.reduce((t, p) => t + p.images, 0);
  const missing = pages.reduce((t, p) => t + p.imagesMissingAlt, 0);
  const score = Math.max(0, Math.round(100 - (count("error") * 3 + count("warning")) / Math.max(1, pages.length)));

  const lines = [
    `# Xora SEO & Analytics audit`,
    ``,
    `- Site: ${BASE}`,
    `- Date: ${new Date().toISOString()}`,
    `- Pages crawled: **${pages.length}** · Score: **${score}/100**`,
    `- Errors: **${count("error")}** · Warnings: **${count("warning")}** · Info: ${count("info")}`,
    `- Buttons/links with an explicit analytics id (data-track): **${named}/${totalCtl}** (${totalCtl ? Math.round((named / totalCtl) * 100) : 0}%)`,
    `- Images: ${imgs} · missing alt: **${missing}**`,
    `- Products found (JSON-LD + cards + feed): ${inventory.length}`,
    ``,
    `## Feeds`,
    "```json",
    JSON.stringify(feeds, null, 2),
    "```",
    ``,
    `## Issues by type`,
    ``,
    `| Severity | Code | Count | Example |`,
    `|---|---|---|---|`,
    ...[...byCode.entries()]
      .sort((a, b) => ["error", "warning", "info"].indexOf(a[1][0].severity) - ["error", "warning", "info"].indexOf(b[1][0].severity) || b[1].length - a[1].length)
      .map(([code, list]) => `| ${list[0].severity} | \`${code}\` | ${list.length} | ${list[0].message.replace(/\|/g, "/")} — ${list[0].url.replace(BASE, "")} |`),
    ``,
    `## Pages`,
    ``,
    `| Page | Status | Title | H1 | JSON-LD | Tracked controls | Img no-alt |`,
    `|---|---|---|---|---|---|---|`,
    ...pages
      .sort((a, b) => a.url.localeCompare(b.url))
      .map((p) => `| ${p.url.replace(BASE, "")} | ${p.status} | ${p.title.slice(0, 50).replace(/\|/g, "/")} | ${p.h1.length} | ${p.jsonLdTypes.join(", ") || "—"} | ${p.namedByDataTrack}/${p.links + p.buttons} | ${p.imagesMissingAlt} |`),
  ];
  return lines.join("\n");
}

async function main(): Promise<void> {
  console.log(`Xora SEO audit → ${BASE} (max ${MAX_PAGES} pages)`);
  await crawl();
  const feeds = await auditFeeds();

  await mkdir(OUT_DIR, { recursive: true });
  await writeFile(join(OUT_DIR, "report.json"), JSON.stringify({ base: BASE, generatedAt: new Date().toISOString(), feeds, pages, issues, inventory }, null, 2));
  await writeFile(join(OUT_DIR, "report.md"), markdown(feeds));
  await writeFile(join(OUT_DIR, "issues.csv"), csv(issues as unknown as Record<string, unknown>[]));
  await writeFile(join(OUT_DIR, "inventory.csv"), csv(inventory as unknown as Record<string, unknown>[]));

  const errors = issues.filter((i) => i.severity === "error").length;
  const warnings = issues.filter((i) => i.severity === "warning").length;
  console.log(`\n${pages.length} pages · ${errors} errors · ${warnings} warnings · ${inventory.length} products`);
  console.log(`Report: ${join(OUT_DIR, "report.md")}`);

  if ((FAIL_ON === "error" && errors > 0) || (FAIL_ON === "warning" && errors + warnings > 0)) process.exit(1);
}

void main();
