"use client";

import { MediaImage as Image } from "@/components/ui/MediaImage";
import Link from "next/link";
import { useMemo, useState } from "react";
import { motion } from "framer-motion";
import { BrandCross } from "@/components/brand/BrandCross";
import { AboutSection } from "@/components/about/AboutSection";
import { revealDelay } from "@/components/about/reveal-delay";
import { HomeArrow, HomeSectionHeader, homePrimaryButton } from "@/components/home/HomeSectionHeader";
import { EquipmentCustomRequestForm } from "@/components/equipment/EquipmentCustomRequestForm";
import { ACTIVITY_FALLBACK_IMAGE } from "@/lib/activity";
import { formatMoney } from "@/lib/booking";
import { cn } from "@/lib/cn";
import { equipmentCategories, categoryLabel } from "@/lib/equipment-categories";
import type { Dictionary } from "@/lib/dictionary";
import { formatSarPrice } from "@/lib/format-price";
import type { Locale } from "@/lib/i18n";
import { localizedPath } from "@/lib/i18n";
import { homeSection, pageBottom, siteContainer } from "@/lib/layout";
import type { EquipmentCategory, EquipmentOffering } from "@/types/equipment-offering";

interface EquipmentCatalogViewProps {
  readonly locale: Locale;
  readonly offerings: EquipmentOffering[];
  readonly copy: Dictionary["pages"]["equipment"];
  readonly embedAudience?: "individual" | "corporate";
}

export function EquipmentCatalogView({
  locale,
  offerings,
  copy,
  embedAudience,
}: EquipmentCatalogViewProps): React.ReactElement {
  const ar = locale === "ar";
  const cats = equipmentCategories(locale);
  const [category, setCategory] = useState<EquipmentCategory | "all">("all");
  const [search, setSearch] = useState("");

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return offerings.filter((item) => {
      if (category !== "all" && item.category !== category) return false;
      if (!q) return true;
      const hay = `${item.title} ${item.shortLabel ?? ""} ${item.city ?? ""} ${item.specs ?? ""}`.toLowerCase();
      return hay.includes(q);
    });
  }, [offerings, category, search]);

  const heroImage = offerings.find((o) => o.image)?.image ?? "";

  return (
    <div className={cn(pageBottom, "about-page home-page relative overflow-x-hidden")}>
      {/* Hero: same layout as About — copy on one side, a framed photo on the other. */}
      <AboutSection className={cn(homeSection, "pt-8 sm:pt-12 lg:pt-16")}>
        <div className={cn(siteContainer, "grid items-center gap-10 lg:grid-cols-[1.05fr_0.95fr] lg:gap-14 xl:gap-20")}>
          <div>
            <p className="reveal mb-4 flex items-center gap-2.5 text-sm font-bold text-teal-ink">
              <BrandCross className="reveal-mark h-4 w-4 shrink-0" />
              <span>{copy.eyebrow}</span>
            </p>
            <h1
              className="reveal text-balance text-[clamp(2rem,6vw,3.75rem)] font-bold leading-[1.1] tracking-tight text-white"
              style={revealDelay(1)}
            >
              {copy.title}
            </h1>
            <p className="reveal mt-5 max-w-xl text-base leading-relaxed text-slate-400 sm:text-lg" style={revealDelay(2)}>
              {copy.intro}
            </p>
            {(copy.highlights ?? []).length > 0 ? (
              <ul className="reveal mt-6 flex flex-wrap gap-2" style={revealDelay(3)}>
                {(copy.highlights ?? []).map((h) => (
                  <li
                    key={h}
                    className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.03] px-3.5 py-1.5 text-xs font-semibold text-slate-300"
                  >
                    <BrandCross className="h-3 w-3" />
                    {h}
                  </li>
                ))}
              </ul>
            ) : null}
            <div className="reveal mt-8 flex flex-wrap items-center gap-x-6 gap-y-3" style={revealDelay(3)}>
              <a href="#equipment-list" className={homePrimaryButton}>
                {ar ? "تصفح المعدات" : "Browse equipment"}
                <HomeArrow />
              </a>
              <Link
                href={localizedPath(locale, "/individual-events")}
                className="text-sm font-bold text-teal-ink underline-offset-4 hover:underline"
              >
                {ar ? "فعاليات الأفراد" : "Individual events"}
              </Link>
              <Link
                href={localizedPath(locale, "/corporate-events")}
                className="text-sm font-bold text-teal-ink underline-offset-4 hover:underline"
              >
                {ar ? "فعاليات الشركات" : "Corporate events"}
              </Link>
            </div>
          </div>

          <div className="reveal relative" style={revealDelay(2)}>
            <div className="relative isolate overflow-hidden rounded-[1.75rem] rounded-se-[5rem] bg-brand-purple p-3 sm:rounded-se-[7rem] sm:p-4">
              {heroImage ? (
                <div className="relative aspect-[4/5] overflow-hidden rounded-[1.25rem] sm:aspect-[5/4]">
                  <Image src={heroImage} alt={copy.title} fill sizes="(max-width: 1024px) 100vw, 560px" className="object-cover" />
                </div>
              ) : (
                <div className="flex aspect-[5/4] items-center justify-center">
                  <BrandCross variant="outline" tone="snow" className="h-40 w-40 sm:h-52 sm:w-52" />
                </div>
              )}
            </div>
          </div>
        </div>
      </AboutSection>

      <AboutSection className={cn(homeSection, "border-y border-white/5")}>
      <div id="equipment-list" className={cn(siteContainer, "scroll-mt-24 space-y-8")}>
        <HomeSectionHeader
          eyebrow={ar ? "الكتالوج" : "Catalog"}
          title={ar ? "معدات الفعاليات" : "Event equipment"}
        />

        <div className="relative max-w-2xl">
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={ar ? "ابحث: شاشة LED، مايك، إضاءة…" : "Search: LED screen, mic, lighting…"}
            className="w-full rounded-2xl border border-white/12 bg-white/[0.04] py-3.5 pe-4 ps-11 text-sm text-white outline-none transition focus:border-brand-teal/60 focus:ring-2 focus:ring-brand-teal/20"
          />
          <span className="pointer-events-none absolute start-4 top-1/2 -translate-y-1/2 text-slate-500" aria-hidden>
            ⌕
          </span>
        </div>

        <div className="flex flex-wrap gap-2">
          {cats.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setCategory(c.id)}
              className={cn("cat-chip", category === c.id && "is-active")}
            >
              {c.label}
            </button>
          ))}
        </div>

        <p className="text-sm text-slate-400">
          {ar ? `${filtered.length} معدة متاحة للحجز` : `${filtered.length} items available`}
        </p>

        {filtered.length > 0 ? (
          <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
            {filtered.map((item, index) => (
              <EquipmentCard key={item.id} locale={locale} item={item} index={index} />
            ))}
          </div>
        ) : (
          <div className="rounded-3xl border border-dashed border-white/15 bg-white/[0.03] px-6 py-16 text-center">
            <p className="text-lg font-medium text-slate-300">
              {offerings.length === 0
                ? ar
                  ? "قريباً — كتالوج المعدات قيد التجهيز"
                  : "Coming soon — equipment catalog is being prepared"
                : ar
                  ? "لا نتائج لهذا البحث"
                  : "No matches for this search"}
            </p>
            <p className="mt-2 text-sm text-slate-500">
              {ar
                ? "يمكنك إرسال طلب مخصص بالأسفل وسنجهّز العرض لك."
                : "Send a custom request below and we’ll prepare a quote."}
            </p>
          </div>
        )}

        <section className="equipment-strip relative overflow-hidden rounded-[1.75rem] border border-white/10 bg-white/[0.03] p-6 sm:p-8">
          <div
            className="pointer-events-none absolute -end-16 -top-16 h-48 w-48 rounded-full bg-brand-purple/10 blur-3xl"
            aria-hidden
          />
          <div className="relative grid gap-8 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:items-start">
            <div>
              <p className="text-sm font-bold text-teal-ink">
                {ar ? "طلب مخصص" : "Custom quote"}
              </p>
              <h2 className="mt-2 text-2xl font-bold text-white">
                {ar ? "ما لقيتها في الكتالوج؟" : "Don’t see what you need?"}
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-slate-400">
                {ar
                  ? "اكتب احتياجك بدقة — صوت، شاشات، إضاءة، أو باقة كاملة — ونرجّع لك بتوفر وتسعير خلال وقت قصير."
                  : "Describe exactly what you need — sound, screens, lighting, or a full kit — and we’ll reply with availability and pricing."}
              </p>
              {embedAudience ? (
                <p className="mt-3 text-xs text-purple-ink">
                  {embedAudience === "corporate"
                    ? ar
                      ? "مرتبط بفعاليات الشركات — يمكنك أيضاً الحجز من صفحة المعدات المستقلة."
                      : "Shown for corporate events — you can also book from the standalone equipment page."
                    : ar
                      ? "مرتبط بفعاليات الأفراد — يمكنك أيضاً الحجز من صفحة المعدات المستقلة."
                      : "Shown for individual events — you can also book from the standalone equipment page."}
                </p>
              ) : null}
            </div>
            <EquipmentCustomRequestForm locale={locale} copy={copy} />
          </div>
        </section>
      </div>
      </AboutSection>
    </div>
  );
}

function EquipmentCard({
  locale,
  item,
  index,
}: {
  locale: Locale;
  item: EquipmentOffering;
  index: number;
}): React.ReactElement {
  const ar = locale === "ar";
  const href = localizedPath(locale, `/equipment/${item.slug}`);
  const image = item.image || ACTIVITY_FALLBACK_IMAGE;
  const price =
    item.basePriceAmount > 0
      ? formatMoney(item.basePriceAmount, locale)
      : item.basePrice
        ? formatSarPrice(item.basePrice, locale)
        : null;

  return (
    <motion.article
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: Math.min(index * 0.04, 0.24), duration: 0.35 }}
      className="equipment-card group flex h-full flex-col overflow-hidden rounded-[1.5rem] border border-white/10 bg-slate-950/70 shadow-[0_18px_50px_rgba(0,0,0,0.3)] transition hover:border-brand-teal/40"
    >
      <Link href={href} className="relative block aspect-[16/11] overflow-hidden">
        <Image
          src={image}
          alt={item.title}
          fill
          className="object-cover transition duration-500 group-hover:scale-[1.04]"
          sizes="(max-width: 640px) 100vw, (max-width: 1280px) 50vw, 33vw"
          priority={index < 3}
        />
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/20 to-transparent" />
        <span className="absolute start-3 top-3 rounded-full border border-white/20 bg-black/55 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide text-snow backdrop-blur">
          {categoryLabel(item.category, locale)}
        </span>
        {item.duration ? (
          <span className="absolute end-3 top-3 rounded-full border border-white/20 bg-black/55 px-2.5 py-1 text-[10px] font-medium text-snow backdrop-blur">
            {item.duration}
          </span>
        ) : null}
      </Link>

      <div className="flex flex-1 flex-col gap-3 p-4 sm:p-5">
        <div>
          <h2 className="text-lg font-bold leading-snug text-white">
            <Link href={href} className="hover:text-teal-ink">
              {item.title}
            </Link>
          </h2>
          {item.shortLabel ? (
            <p className="mt-1 text-xs text-slate-500">{item.shortLabel}</p>
          ) : null}
        </div>

        {item.description ? (
          <p className="line-clamp-2 text-sm leading-relaxed text-slate-400">{item.description}</p>
        ) : null}

        <div className="mt-auto flex flex-wrap items-end justify-between gap-3 border-t border-white/8 pt-3">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
              {ar ? "من" : "From"}
            </p>
            <p className="text-base font-bold text-white">
              {price ?? (ar ? "حسب الطلب" : "On request")}
            </p>
            {item.comparePrice ? (
              <p className="text-xs text-slate-500 line-through">
                {formatSarPrice(item.comparePrice, locale)}
              </p>
            ) : null}
          </div>
          <Link
            href={href}
            className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-l from-brand-purple to-brand-teal px-3.5 py-2 text-xs font-semibold text-snow shadow-[0_8px_24px_rgba(155,59,234,0.25)] transition hover:brightness-110"
          >
            {ar ? "احجز الآن" : "Book now"}
            <span aria-hidden>{ar ? "←" : "→"}</span>
          </Link>
        </div>
      </div>
    </motion.article>
  );
}
