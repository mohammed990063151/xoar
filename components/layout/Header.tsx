"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { HeaderAccountLink } from "@/components/layout/HeaderAccountLink";
import { HeaderCta } from "@/components/layout/HeaderCta";
import { SiteLogo } from "@/components/brand/SiteLogo";
import { cn } from "@/lib/cn";
import { siteContainer } from "@/lib/layout";
import { useHeaderPinned } from "@/hooks/useHeaderPinned";
import type { Locale } from "@/lib/i18n";
import { localizedPath, resolveHref } from "@/lib/i18n";
import type { Dictionary } from "@/lib/dictionary";
import type { SiteSettings } from "@/services/contentService";
import { ThemeToggle } from "@/components/layout/ThemeToggle";

interface HeaderProps {
  readonly locale: Locale;
  readonly nav: Dictionary["nav"];
  readonly settings?: SiteSettings;
}

type NavKey =
  | "home"
  | "about"
  | "individualEvents"
  | "corporateEvents"
  | "annualCorporateEvent"
  | "equipment"
  | "activities"
  | "events"
  | "partners";

/** Core links — order: Home → About → Individuals → Corporate → Activities → Equipment */
const coreNavKeys = [
  { href: "/", key: "home" as const },
  { href: "/about", key: "about" as const },
  { href: "/individual-events", key: "individualEvents" as const },
  { href: "/corporate-events", key: "corporateEvents" as const },
  { href: "/activities", key: "activities" as const },
  { href: "/equipment", key: "equipment" as const },
] as const;

/** Landing pages sit after equipment and before Our events / Partners. */
const landingNavKeys = [
  { href: "/annual-corporate-event", key: "annualCorporateEvent" as const },
] as const;

const trailingNavKeys = [
  { href: "/events", key: "events" as const },
  { href: "/partners", key: "partners" as const },
] as const;

const navKeys = [...coreNavKeys, ...landingNavKeys, ...trailingNavKeys] as const;

/** Stable analytics id segment: "individualEvents" → "individual_events". */
function snakeKey(key: string): string {
  return key.replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`);
}

function navLabel(locale: Locale, key: NavKey, nav: Dictionary["nav"]): string {
  if (key === "events") return locale === "ar" ? "فعالياتنا" : "Our events";
  if (key === "annualCorporateEvent") {
    return nav.annualCorporateEvent ?? (locale === "ar" ? "الحفل السنوي" : "Annual event");
  }
  return nav[key];
}

const accountActive = (pathname: string): boolean => pathname.includes("/account");

const prefetchRoutes = process.env.NODE_ENV === "production";

function NavTextLink({
  href,
  pathname,
  children,
  active,
  trackId,
}: {
  readonly href: string;
  readonly pathname: string;
  readonly children: React.ReactNode;
  readonly active: boolean;
  readonly trackId?: string;
}): React.ReactElement {
  const isExactPage = pathname === href;

  return (
    <Link
      href={href}
      data-track={trackId}
      prefetch={prefetchRoutes}
      scroll={false}
      onClick={(e) => {
        if (isExactPage) e.preventDefault();
      }}
      aria-current={active ? "page" : undefined}
      className={cn("nav-pill", active && "is-active")}
    >
      {children}
    </Link>
  );
}

export function Header({
  locale,
  nav,
  settings,
}: HeaderProps): React.ReactElement {
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const { pinned, scrolled } = useHeaderPinned(open);

  const switchLocale: Locale = locale === "ar" ? "en" : "ar";
  const switchHref =
    pathname.replace(/^\/(ar|en)(?=\/|$)/, `/${switchLocale}`) ||
    `/${switchLocale}`;

  const isActive = (href: string): boolean => {
    const full = localizedPath(locale, href);
    if (href === "/") return pathname === full;
    return pathname === full || pathname.startsWith(`${full}/`);
  };

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open]);

  return (
    <>
      <header
        data-track-section="header"
        className={cn(
          "fixed inset-x-0 top-0 z-50 border-b border-white/10 glass transition-[transform,box-shadow] duration-300 ease-out will-change-transform",
          scrolled && "shadow-[0_8px_32px_rgba(0,0,0,0.4)]",
          !pinned && "-translate-y-full pointer-events-none",
          open && "mobile-menu-open",
        )}
      >
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-px animate-header-line opacity-70" />

        <div
          className={cn(
            siteContainer,
            "grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3 py-3 sm:gap-x-4 sm:py-3.5 lg:gap-x-4 lg:py-4 2xl:gap-x-8",
          )}
        >
          <Link
            href={localizedPath(locale, "/")}
            className="min-w-0 shrink-0 justify-self-start focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-teal"
            aria-label={settings?.companyName?.trim() || "xora"}
            data-track="header_logo_home"
          >
            <SiteLogo
              logoUrl={settings?.logo}
              alt={settings?.companyName?.trim() || "xora"}
              size="md"
            />
          </Link>

          <nav
            className="nav-shell hidden min-w-0 items-center justify-center gap-0 justify-self-center lg:flex"
            aria-label="Main"
          >
            {navKeys.map(({ href, key }) => {
              const resolved = resolveHref(locale, href);
              return (
                <NavTextLink
                  key={href}
                  href={resolved}
                  pathname={pathname}
                  active={isActive(href)}
                  trackId={`header_nav_${snakeKey(key)}`}
                >
                  {navLabel(locale, key, nav)}
                </NavTextLink>
              );
            })}
          </nav>

          <div className="flex shrink-0 items-center justify-self-end gap-1.5 sm:gap-2.5">
            <HeaderAccountLink
              locale={locale}
              label={nav.account}
              active={accountActive(pathname)}
            />
            <Link
              href={switchHref}
              onClick={(event) => {
                // The payment result lives in the query string; keep it when changing language.
                const { search } = window.location;
                if (!search || !/\/payment\//.test(pathname)) return;
                if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
                event.preventDefault();
                router.push(`${switchHref}${search}`);
              }}
              data-track={`header_language_switch_${locale === "ar" ? "to_en" : "to_ar"}`}
              hrefLang={locale === "ar" ? "en" : "ar"}
              className="inline-flex h-9 min-w-9 items-center justify-center rounded-full border border-white/15 px-2.5 text-[11px] font-semibold uppercase tracking-wide text-[color:var(--text-muted)] transition hover:border-brand-purple/50 hover:text-[color:var(--text)] sm:px-3 sm:text-xs"
              prefetch={prefetchRoutes}
            >
              {locale === "ar" ? "EN" : "عربي"}
            </Link>
            <ThemeToggle />
            <HeaderCta locale={locale} label={nav.cta} />
            <button
              type="button"
              className="mobile-menu-btn inline-flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 lg:hidden"
              aria-label={open ? "Close menu" : "Open menu"}
              data-track={open ? "header_menu_close" : "header_menu_open"}
              aria-expanded={open}
              onClick={() => setOpen((v) => !v)}
            >
              <span className="sr-only">Menu</span>
              <span className="flex flex-col gap-1">
                <span
                  className={cn(
                    "mobile-menu-bar h-0.5 w-5 bg-[color:var(--text)] transition",
                    open && "translate-y-1.5 rotate-45",
                  )}
                />
                <span
                  className={cn(
                    "mobile-menu-bar h-0.5 w-5 bg-[color:var(--text)] transition",
                    open && "opacity-0",
                  )}
                />
                <span
                  className={cn(
                    "mobile-menu-bar h-0.5 w-5 bg-[color:var(--text)] transition",
                    open && "-translate-y-1.5 -rotate-45",
                  )}
                />
              </span>
            </button>
          </div>
        </div>

        {open ? (
          <>
            <button
              type="button"
              className="fixed inset-0 z-40 bg-black/55 backdrop-blur-[2px] lg:hidden"
              aria-label="Close menu"
              data-track="header_menu_backdrop_close"
              onClick={() => setOpen(false)}
            />
            <nav
              className="mobile-nav-panel relative z-50 flex w-full max-h-[min(70dvh,520px)] flex-col items-center overflow-y-auto border-t border-white/10 px-5 py-4 pb-5 sm:px-6 lg:hidden"
              aria-label="Mobile"
            >
              <div className="flex w-full max-w-sm flex-col gap-1.5">
                <HeaderAccountLink
                  locale={locale}
                  label={nav.account}
                  active={accountActive(pathname)}
                  compact
                />
                <div className="mobile-nav-divider my-1 h-px w-full bg-white/10" role="separator" aria-hidden />
                {navKeys.map(({ href, key }) => {
                  const resolved = resolveHref(locale, href);
                  const active = isActive(href);
                  const isExactPage = pathname === resolved;

                  return (
                    <Link
                      key={href}
                      href={resolved}
                      data-track={`mobile_nav_${snakeKey(key)}`}
                      prefetch={prefetchRoutes}
                      scroll={false}
                      onClick={(e) => {
                        if (isExactPage) e.preventDefault();
                        setOpen(false);
                      }}
                      className={cn(
                        "mobile-nav-link flex w-full items-center justify-center rounded-xl px-4 py-3.5 text-center text-base font-semibold transition",
                        active
                          ? "mobile-nav-link--active bg-brand-purple text-white"
                          : "text-slate-100 hover:bg-white/8",
                      )}
                    >
                      {navLabel(locale, key, nav)}
                    </Link>
                  );
                })}
              </div>
            </nav>
          </>
        ) : null}
      </header>

      <div className="h-14 shrink-0 sm:h-[3.625rem]" aria-hidden />
    </>
  );
}
