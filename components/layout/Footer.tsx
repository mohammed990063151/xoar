"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { BrandCross } from "@/components/brand/BrandCross";
import { SiteLogo } from "@/components/brand/SiteLogo";
import { MailIcon, PhoneIcon, WhatsAppIcon } from "@/components/ui/ContactChannelIcons";
import { getFooterSocialLinks, icons } from "@/components/ui/SocialIconLink";
import type { Locale } from "@/lib/i18n";
import { localizedPath } from "@/lib/i18n";
import type { Dictionary } from "@/lib/dictionary";
import { formatPhoneDisplay, phoneTelHref } from "@/lib/phone";
import { whatsappHref } from "@/lib/whatsapp";
import type { SiteSettings } from "@/services/contentService";
import { siteContainer } from "@/lib/layout";
import { cn } from "@/lib/cn";

interface FooterProps {
  readonly locale: Locale;
  readonly footer: Dictionary["footer"];
  readonly nav: Dictionary["nav"];
  readonly settings?: SiteSettings;
}

const navLinks = [
  { href: "/", key: "home" as const },
  { href: "/about", key: "about" as const },
  { href: "/services", key: "services" as const },
  { href: "/individual-events", key: "individualEvents" as const },
  { href: "/corporate-events", key: "corporateEvents" as const },
  { href: "/equipment", key: "equipment" as const },
  { href: "/activities", key: "activities" as const },
  { href: "/events", key: "events" as const },
  { href: "/partners", key: "partners" as const },
  // Blog / careers / contact stay footer-only (not in header).
  { href: "/blog", key: "blog" as const },
  { href: "/careers", key: "careers" as const },
  { href: "/contact", key: "contact" as const },
];

function footerNavLabel(
  locale: Locale,
  key: (typeof navLinks)[number]["key"],
  nav: Dictionary["nav"],
): string {
  if (key === "events") return locale === "ar" ? "فعالياتنا" : "Our events";
  return nav[key];
}

const fadeUp = {
  hidden: { opacity: 0, y: 14 },
  show: { opacity: 1, y: 0, transition: { duration: 0.4 } },
};

function SectionTitle({ children }: { readonly children: React.ReactNode }): React.ReactElement {
  return (
    <h3 className="flex items-center gap-2.5 text-sm font-bold text-teal-ink">
      <BrandCross className="h-3.5 w-3.5 shrink-0" />
      {children}
    </h3>
  );
}

/* Social tiles share one quiet style; hover brings in the brand turquoise. */
const SOCIAL_TILE =
  "group flex flex-col items-center justify-center gap-1.5 rounded-2xl border border-white/10 bg-white/[0.03] py-3 text-slate-300 transition-colors duration-300";
const SOCIAL_TILE_HOVER = "hover:border-brand-teal/60 hover:bg-brand-teal/10 hover:text-teal-ink";
const SOCIAL_SHORT: Record<string, string> = { instagram: "IG", x: "X", facebook: "FB", snapchat: "SC" };

function ContactCard({
  href,
  label,
  value,
  icon,
  trackId,
}: {
  readonly trackId: string;
  readonly href: string;
  readonly label: string;
  readonly value: string;
  readonly icon: React.ReactNode;
}): React.ReactElement {
  return (
    <a
      href={href}
      data-track={trackId}
      className={cn(
        "group flex min-h-[4.5rem] items-center gap-3 rounded-2xl border border-white/8 bg-slate-950/50 px-4 py-3 transition",
        "hover:border-brand-teal/40",
      )}
    >
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-black/35">
        {icon}
      </span>
      <span className="min-w-0 flex-1 text-start">
        <span className="block text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-500">
          {label}
        </span>
        <span
          dir="ltr"
          className="mt-1 block truncate text-sm font-medium text-slate-100 transition-colors group-hover:text-teal-ink"
          style={{ unicodeBidi: "plaintext" }}
        >
          {value}
        </span>
      </span>
    </a>
  );
}

export function Footer({
  locale,
  footer,
  nav,
  settings,
}: FooterProps): React.ReactElement {
  const ar = locale === "ar";
  const companyName = settings?.companyName?.trim() || "xora";
  const tagline = settings?.tagline?.trim() || (ar ? "تجارب فعاليات لا تُنسى" : "Unforgettable event experiences");
  const email = settings?.email?.trim() || footer.email;
  const phoneRaw = settings?.phone?.trim() || footer.phone;
  const phoneDisplay = formatPhoneDisplay(phoneRaw) || phoneRaw;
  const phoneHref = phoneTelHref(phoneRaw);
  const waHref = whatsappHref(settings?.whatsapp);
  const footerSocial = footer.social as Partial<Record<string, string>> | undefined;
  const socialLinks = getFooterSocialLinks(settings?.social, footerSocial);

  return (
    <footer className="relative mt-20 border-t border-white/8 bg-[#020617]">

      <div className={cn(siteContainer, "relative py-12 sm:py-16")}>
        <motion.div
          className="overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-b from-slate-950/90 to-slate-950/50 shadow-[0_28px_80px_rgba(0,0,0,0.45)] backdrop-blur-sm"
          initial="hidden"
          whileInView="show"
          viewport={{ once: true, margin: "-6%" }}
          variants={{ hidden: { opacity: 0 }, show: { opacity: 1, transition: { staggerChildren: 0.06 } } }}
        >
          <div className="grid gap-0 lg:grid-cols-12">
            {/* Brand */}
            <motion.div
              variants={fadeUp}
              className="border-b border-white/8 px-6 py-8 sm:px-8 lg:col-span-4 lg:border-b-0 lg:border-e lg:py-10"
            >
              <Link
                href={localizedPath(locale, "/")}
                scroll={false}
                className="inline-block focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-teal"
                aria-label={companyName}
                data-track="footer_logo_home"
              >
                <SiteLogo
                  logoUrl={settings?.logo}
                  alt={companyName}
                  size="xl"
                />
              </Link>
              <p className="mt-5 max-w-sm text-sm leading-relaxed text-slate-400">
                {footer.about}
              </p>
              {tagline ? (
                <p className="mt-3 text-xs font-semibold text-teal-ink">{tagline}</p>
              ) : null}
              <Link
                href={localizedPath(locale, "/contact")}
                scroll={false}
                data-track="footer_cta_contact"
                className="mt-6 inline-flex items-center gap-2 rounded-full bg-brand-purple px-5 py-2.5 text-xs font-bold text-snow transition hover:brightness-110 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-teal"
              >
                {nav.contact}
              </Link>
            </motion.div>

            {/* Quick links */}
            <motion.div
              variants={fadeUp}
              className="border-b border-white/8 px-6 py-8 sm:px-8 lg:col-span-3 lg:border-b-0 lg:border-e lg:py-10"
            >
              <SectionTitle>{footer.quickLinks}</SectionTitle>
              <ul className="mt-5 grid grid-cols-2 gap-x-4 gap-y-2.5 text-sm">
                {navLinks.map(({ href, key }) => (
                  <li key={href}>
                    <Link
                      href={localizedPath(locale, href)}
                      data-track={`footer_nav_${key.replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`)}`}
                      scroll={false}
                      className="text-slate-400 transition hover:text-teal-ink"
                    >
                      {footerNavLabel(locale, key, nav)}
                    </Link>
                  </li>
                ))}
              </ul>
            </motion.div>

            {/* Contact + social */}
            <motion.div variants={fadeUp} className="px-6 py-8 sm:px-8 lg:col-span-5 lg:py-10">
              <SectionTitle>{footer.contactTitle}</SectionTitle>

              <div className="mt-5 grid gap-3 sm:grid-cols-2">
                <ContactCard
                  href={`mailto:${email}`}
                  trackId="footer_contact_email"
                  label={ar ? "البريد الإلكتروني" : "Email"}
                  value={email}
                  icon={<MailIcon className="h-[18px] w-[18px] text-teal-ink" />}
                />
                {phoneDisplay ? (
                  <ContactCard
                    href={phoneHref ?? "#"}
                    trackId="footer_contact_phone"
                    label={ar ? "الجوال" : "Phone"}
                    value={phoneDisplay}
                    icon={<PhoneIcon className="h-[18px] w-[18px] text-teal-ink" />}
                  />
                ) : null}
              </div>

              <div className="mt-7 border-t border-white/8 pt-6">
                <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-500">
                  {footer.follow}
                </p>
                <div className="mt-3 grid grid-cols-5 gap-2">
                  {/* WhatsApp */}
                  <motion.a
                    href={waHref}
                    data-track="footer_social_whatsapp"
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={footer.whatsapp ?? (ar ? "واتساب" : "WhatsApp")}
                    title={footer.whatsapp ?? (ar ? "واتساب" : "WhatsApp")}
                    className={cn(SOCIAL_TILE, SOCIAL_TILE_HOVER)}
                    whileHover={{ y: -3, scale: 1.03 }}
                    whileTap={{ scale: 0.97 }}
                  >
                    <WhatsAppIcon className="h-6 w-6" />
                    <span className="text-[9px] font-semibold uppercase tracking-wide opacity-70 group-hover:opacity-100">WA</span>
                  </motion.a>

                  {socialLinks.map(({ key, href, label, active }) => {
                    const short = SOCIAL_SHORT[key] ?? key.slice(0, 2).toUpperCase();
                    const Icon = icons[key];

                    if (!active || !href) {
                      return (
                        <div key={key} className={cn(SOCIAL_TILE, "cursor-default opacity-30")} title={label}>
                          <Icon className="h-6 w-6" />
                          <span className="text-[9px] font-semibold uppercase tracking-wide">{short}</span>
                        </div>
                      );
                    }

                    return (
                      <motion.a
                        key={key}
                        href={href}
                        data-track={`footer_social_${key}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={label}
                        title={label}
                        className={cn(SOCIAL_TILE, SOCIAL_TILE_HOVER)}
                        whileHover={{ y: -3, scale: 1.03 }}
                        whileTap={{ scale: 0.97 }}
                      >
                        <Icon className="h-6 w-6" />
                        <span className="text-[9px] font-semibold uppercase tracking-wide opacity-70 group-hover:opacity-100">{short}</span>
                      </motion.a>
                    );
                  })}
                </div>
              </div>
            </motion.div>
          </div>
        </motion.div>

        <div className="mt-8 flex flex-col items-center justify-between gap-3 border-t border-white/8 pt-6 text-center text-xs text-slate-500 sm:flex-row sm:text-start">
          <p>
            © {new Date().getFullYear()} {companyName}. {footer.rights}
          </p>
          <nav className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2">
            <Link
              href={localizedPath(locale, "/privacy-policy")}
              data-track="footer_legal_privacy"
              scroll={false}
              className="transition hover:text-teal-ink"
            >
              {footer.privacy}
            </Link>
            <Link
              href={localizedPath(locale, "/terms")}
              data-track="footer_legal_terms"
              scroll={false}
              className="transition hover:text-teal-ink"
            >
              {footer.terms}
            </Link>
            <Link
              href={localizedPath(locale, "/data-deletion")}
              data-track="footer_legal_data_deletion"
              scroll={false}
              className="transition hover:text-teal-ink"
            >
              {footer.dataDeletion}
            </Link>
          </nav>
        </div>
      </div>
    </footer>
  );
}
