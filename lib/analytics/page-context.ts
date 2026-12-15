import type { PageType } from "@/lib/analytics/events";

interface PageRule {
  readonly pattern: RegExp;
  readonly type: PageType;
  /** GA4 content group — groups AR + EN versions of the same section. */
  readonly group: string;
}

/** Order matters: first match wins. Paths are without the locale prefix. */
const RULES: readonly PageRule[] = [
  { pattern: /^\/?$/, type: "home", group: "Home" },
  { pattern: /^\/activities\/[^/]+\/book$/, type: "activity_booking", group: "Activities" },
  { pattern: /^\/activities\/[^/]+$/, type: "activity_detail", group: "Activities" },
  { pattern: /^\/activities$/, type: "activity_list", group: "Activities" },
  { pattern: /^\/(individual|corporate)-events\/[^/]+$/, type: "event_detail", group: "Events" },
  { pattern: /^\/(individual|corporate)-events$/, type: "event_list", group: "Events" },
  { pattern: /^\/events\/[^/]+$/, type: "event_detail", group: "Events" },
  { pattern: /^\/events$/, type: "event_list", group: "Events" },
  { pattern: /^\/request-event$/, type: "event_list", group: "Events" },
  { pattern: /^\/annual-corporate-event$/, type: "landing", group: "Events" },
  { pattern: /^\/equipment\/[^/]+$/, type: "equipment_detail", group: "Equipment" },
  { pattern: /^\/equipment$/, type: "equipment_list", group: "Equipment" },
  { pattern: /^\/services\/[^/]+$/, type: "service_detail", group: "Services" },
  { pattern: /^\/services$/, type: "service_list", group: "Services" },
  { pattern: /^\/works(\/.*)?$/, type: "works", group: "Works" },
  { pattern: /^\/blog\/[^/]+$/, type: "blog_post", group: "Blog" },
  { pattern: /^\/blog$/, type: "blog_list", group: "Blog" },
  { pattern: /^\/about$/, type: "about", group: "Company" },
  { pattern: /^\/careers$/, type: "careers", group: "Company" },
  { pattern: /^\/partners$/, type: "partners", group: "Company" },
  { pattern: /^\/contact$/, type: "contact", group: "Contact" },
  { pattern: /^\/(privacy-policy|terms|data-deletion)$/, type: "legal", group: "Legal" },
  { pattern: /^\/account(\/.*)?$/, type: "account", group: "Account" },
  { pattern: /^\/payment\/success$/, type: "payment_success", group: "Checkout" },
  { pattern: /^\/payment\/cancel$/, type: "payment_cancel", group: "Checkout" },
  { pattern: /^\/group(\/.*)?$/, type: "group_invite", group: "Checkout" },
];

export interface PageContext {
  readonly locale: string;
  readonly path: string;
  readonly type: PageType;
  readonly group: string;
  /** Slug of detail pages (activity / event / equipment / blog). */
  readonly slug?: string;
}

export function classifyPath(pathname: string): PageContext {
  const match = pathname.match(/^\/(ar|en)(\/.*)?$/);
  const locale = match?.[1] ?? "ar";
  const rest = (match ? match[2] ?? "" : pathname).replace(/\/+$/, "");
  const rule = RULES.find((r) => r.pattern.test(rest || "/"));
  const segments = rest.split("/").filter(Boolean);
  const detail = rule?.type.endsWith("_detail") || rule?.type === "blog_post" || rule?.type === "activity_booking";
  return {
    locale,
    path: pathname,
    type: rule?.type ?? "other",
    group: rule?.group ?? "Other",
    ...(detail && segments[1] ? { slug: decodeURIComponent(segments[1]) } : {}),
  };
}
