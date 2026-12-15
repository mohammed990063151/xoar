"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import type { AnalyticsItem, ContactMethod } from "@/lib/analytics/events";
import { classifyPath } from "@/lib/analytics/page-context";
import { safeTrack, track } from "@/lib/analytics/track";
import { getCustomerToken } from "@/services/customerService";

/*
 * Site-wide analytics runtime. Naming contract for markup (all optional):
 *
 *   data-track="hero_cta_contact"        stable English id of a button/link (same in AR + EN)
 *   data-track="off"                     never report this element
 *   data-track-section="header"          section name for everything inside
 *   data-track-form="contact_form"       form id for form_start
 *   data-ga-list="home_activities"       list id for cards inside (data-ga-list-name = label)
 *   data-ga-item='{"item_id":…}'         GA4 item on a card → view_item_list + select_item
 *   data-track-share="group_invite"      a share link (e.g. wa.me?text=…) → `share`, never `contact`
 *   data-ga-select="off"                 click inside a card that is NOT a selection (wishlist, share)
 *
 * Elements without data-track still get a name: id → aria-label → visible text,
 * prefixed with "auto:" so GA4 reports show which ones still need an explicit name.
 */

const CLICKABLE =
  'a[href], button, [role="button"], [role="tab"], [role="menuitem"], input[type="submit"], input[type="button"], summary, [data-track]';

const LIST_FLUSH_MS = 1200;

function textOf(el: Element): string {
  const aria = el.getAttribute("aria-label") ?? el.getAttribute("title");
  const raw = aria || (el as HTMLElement).innerText || el.textContent || "";
  return raw.replace(/\s+/g, " ").trim().slice(0, 100);
}

function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 60);
}

function elementId(el: Element): string {
  const explicit = el.getAttribute("data-track");
  if (explicit) return explicit;
  if (el.id) return `auto:${el.id}`;
  const text = slugify(textOf(el));
  if (text) return `auto:${text}`;
  const href = el.getAttribute("href");
  if (href) return `auto:link${slugify(href.replace(/^https?:\/\/[^/]+/, ""))}`;
  return `auto:${el.tagName.toLowerCase()}`;
}

function sectionOf(el: Element): string {
  const tagged = el.closest("[data-track-section]");
  if (tagged) return tagged.getAttribute("data-track-section") ?? "unknown";
  if (el.closest('[role="dialog"], dialog')) return "modal";
  if (el.closest("header")) return "header";
  if (el.closest("footer")) return "footer";
  const nav = el.closest("nav[aria-label]");
  if (nav) return `nav:${slugify(nav.getAttribute("aria-label") ?? "")}`;
  const section = el.closest("section[id], [id][data-section]");
  if (section?.id) return section.id;
  return "main";
}

function elementType(el: Element): string {
  const tag = el.tagName.toLowerCase();
  if (tag === "a") return "link";
  if (tag === "input") return "button";
  return el.getAttribute("role") ?? tag;
}

function contactMethod(href: string): ContactMethod | null {
  if (/^(https?:\/\/)?(wa\.me|api\.whatsapp\.com|chat\.whatsapp\.com)|^whatsapp:/i.test(href)) return "whatsapp";
  if (/^tel:/i.test(href)) return "phone";
  if (/^mailto:/i.test(href)) return "email";
  return null;
}

function downloadInfo(href: string): { name: string; ext: string } | null {
  const clean = href.split(/[?#]/)[0];
  const ext = clean.match(/\.(pdf|docx?|xlsx?|csv|zip|ics)$/i)?.[1];
  if (ext) return { name: decodeURIComponent(clean.split("/").pop() ?? "file"), ext: ext.toLowerCase() };
  if (/\/api\/bookings\/[^/]+\/pdf/i.test(clean)) return { name: "booking_ticket.pdf", ext: "pdf" };
  return null;
}

function parseItem(el: Element): AnalyticsItem | null {
  const raw = el.getAttribute("data-ga-item");
  if (!raw) return null;
  try {
    return JSON.parse(raw) as AnalyticsItem;
  } catch {
    return null;
  }
}

function listOf(el: Element): { id: string; name: string } {
  const list = el.closest("[data-ga-list]");
  const id = list?.getAttribute("data-ga-list") ?? "unlisted";
  return { id, name: list?.getAttribute("data-ga-list-name") ?? id };
}

export function AnalyticsRuntime(): null {
  const pathname = usePathname();
  const seenItems = useRef<WeakSet<Element>>(new WeakSet());
  const startedForms = useRef<Set<string>>(new Set());

  /* page_data on every client-side navigation (title is updated a tick later). */
  useEffect(() => {
    seenItems.current = new WeakSet();
    startedForms.current = new Set();
    const id = window.setTimeout(() => {
      safeTrack(() => {
        const ctx = classifyPath(pathname);
        track("page_data", {
          page_type: ctx.type,
          page_locale: ctx.locale,
          content_group: ctx.group,
          page_path: pathname,
          page_title: document.title,
          ...(ctx.slug ? { item_id: ctx.slug } : {}),
          logged_in: Boolean(getCustomerToken()),
        });
      });
    }, 50);
    return () => window.clearTimeout(id);
  }, [pathname]);

  /* One delegated listener names and reports every click on the site. */
  useEffect(() => {
    const onClick = (event: MouseEvent): void => {
      const target = event.target as Element | null;
      const el = target?.closest?.(CLICKABLE);
      if (!el || el.getAttribute("data-track") === "off") return;

      safeTrack(() => {
        const href = el.getAttribute("href") ?? "";
        const absolute = href ? new URL(href, window.location.href) : null;
        const outbound = Boolean(absolute && /^https?:$/.test(absolute.protocol) && absolute.host !== window.location.host);
        const id = elementId(el);
        const section = sectionOf(el);

        track("ui_click", {
          element_id: id,
          element_text: textOf(el),
          element_type: elementType(el),
          section,
          ...(absolute ? { link_url: absolute.href } : {}),
          ...(href ? { outbound } : {}),
        });

        const shareType = el.getAttribute("data-track-share");
        const method = href ? contactMethod(href) : null;
        if (shareType) {
          // Sharing an invite over WhatsApp is not a lead — keep it out of `contact` conversions.
          track("share", {
            method: method ?? "link",
            content_type: shareType,
            ...(classifyPath(window.location.pathname).slug ? { item_id: classifyPath(window.location.pathname).slug } : {}),
          });
        } else if (method) {
          track("contact", { contact_method: method, element_id: id, section, link_url: href });
        }

        const download = href ? downloadInfo(href) : null;
        if (download && absolute) {
          track("file_download", { file_name: download.name, file_extension: download.ext, link_url: absolute.href });
        }

        const card = el.closest("[data-ga-item]");
        if (card && el.getAttribute("data-ga-select") !== "off") {
          const item = parseItem(card);
          if (item) {
            const list = listOf(card);
            track("select_item", {
              ecommerce: { item_list_id: list.id, item_list_name: list.name, items: [{ ...item, item_list_id: list.id, item_list_name: list.name }] },
            });
          }
        }
      });
    };

    document.addEventListener("click", onClick, { capture: true });
    return () => document.removeEventListener("click", onClick, { capture: true });
  }, []);

  /* form_start — first interaction with any form on the page. */
  useEffect(() => {
    const onFocus = (event: FocusEvent): void => {
      const form = (event.target as Element | null)?.closest?.("form");
      if (!form || form.getAttribute("data-track") === "off") return;
      const formId =
        form.getAttribute("data-track-form") ||
        form.id ||
        form.getAttribute("name") ||
        `auto:${classifyPath(window.location.pathname).type}_${sectionOf(form)}`;
      if (startedForms.current.has(formId)) return;
      startedForms.current.add(formId);
      safeTrack(() => track("form_start", { form_id: formId }));
    };
    document.addEventListener("focusin", onFocus);
    return () => document.removeEventListener("focusin", onFocus);
  }, []);

  /* view_item_list — cards with data-ga-item that are actually seen (≥50% visible). */
  useEffect(() => {
    if (typeof IntersectionObserver === "undefined") return;
    const pending = new Map<string, { name: string; items: AnalyticsItem[] }>();
    let flushTimer = 0;

    const flush = (): void => {
      flushTimer = 0;
      pending.forEach((batch, listId) => {
        safeTrack(() =>
          track("view_item_list", {
            ecommerce: { item_list_id: listId, item_list_name: batch.name, items: batch.items },
          }),
        );
      });
      pending.clear();
    };

    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          const el = entry.target;
          io.unobserve(el);
          if (seenItems.current.has(el)) continue;
          seenItems.current.add(el);
          const item = parseItem(el);
          if (!item) continue;
          const list = listOf(el);
          const batch = pending.get(list.id) ?? { name: list.name, items: [] };
          batch.items.push({ ...item, item_list_id: list.id, item_list_name: list.name, index: batch.items.length });
          pending.set(list.id, batch);
        }
        if (pending.size && !flushTimer) flushTimer = window.setTimeout(flush, LIST_FLUSH_MS);
      },
      { threshold: 0.5 },
    );

    const observeAll = (): void => {
      document.querySelectorAll("[data-ga-item]").forEach((el) => {
        if (!seenItems.current.has(el)) io.observe(el);
      });
    };

    observeAll();
    // Cards rendered later (filters, carousels, client fetches).
    let scanTimer = 0;
    const mo = new MutationObserver(() => {
      if (scanTimer) return;
      scanTimer = window.setTimeout(() => {
        scanTimer = 0;
        observeAll();
      }, 400);
    });
    mo.observe(document.body, { childList: true, subtree: true });

    return () => {
      io.disconnect();
      mo.disconnect();
      if (scanTimer) window.clearTimeout(scanTimer);
      if (flushTimer) {
        window.clearTimeout(flushTimer);
        flush();
      }
    };
  }, [pathname]);

  return null;
}
