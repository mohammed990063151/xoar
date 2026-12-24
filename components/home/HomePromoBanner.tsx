"use client";

import Link from "next/link";
import { useMemo } from "react";
import { HomeArrow, HomeSectionHeader, homeFocusRing } from "@/components/home/HomeSectionHeader";
import { revealDelay, useHomeReveal } from "@/components/home/useHomeReveal";
import { MediaImage } from "@/components/ui/MediaImage";
import { cn } from "@/lib/cn";
import type { HomePromoLinkType, HomePromoSlide } from "@/lib/home-content";
import type { Locale } from "@/lib/i18n";
import { useUnoptimizedImage } from "@/lib/image-url";
import { homeSection, siteContainer } from "@/lib/layout";

interface HomePromoBannerProps {
  readonly locale: Locale;
  readonly slides: readonly HomePromoSlide[];
}

/**
 * Featured offers, all visible at once (no slider):
 * 1 offer → one wide banner, 2–3 → equal cards side by side (stacked on phones),
 * more than 3 → a horizontal snap row.
 */
type PromoLayout = "single" | "pair" | "trio" | "row";

function promoLayout(count: number): PromoLayout {
  if (count === 1) return "single";
  if (count === 2) return "pair";
  if (count === 3) return "trio";
  return "row";
}

const LIST_CLASS: Record<PromoLayout, string> = {
  single: "mt-8 sm:mt-10",
  pair: "mt-8 grid gap-x-6 gap-y-10 sm:mt-10 sm:grid-cols-2",
  trio: "mt-8 grid gap-x-6 gap-y-10 sm:mt-10 md:grid-cols-3",
  // Padding keeps the focus ring visible inside the scroll container.
  row: "-mx-2 mt-6 flex snap-x snap-mandatory scroll-px-2 gap-4 overflow-x-auto overscroll-x-contain px-2 pb-4 pt-2 sm:mt-8 sm:gap-6 [scrollbar-color:rgba(148,163,184,0.35)_transparent] [scrollbar-width:thin]",
};

const ITEM_CLASS: Record<PromoLayout, string> = {
  single: "",
  pair: "min-w-0",
  trio: "min-w-0",
  row: "w-[82%] shrink-0 snap-start sm:w-[44%] lg:w-[29%]",
};

const PHOTO_CLASS: Record<PromoLayout, string> = {
  single: "aspect-[16/9] sm:aspect-[16/7] lg:aspect-[16/6]",
  pair: "aspect-[16/9]",
  trio: "aspect-[16/9]",
  row: "aspect-[16/9]",
};

const TITLE_CLASS: Record<PromoLayout, string> = {
  single: "text-xl sm:text-2xl",
  pair: "text-lg sm:text-xl",
  trio: "text-lg lg:text-xl",
  row: "text-lg",
};

const IMAGE_SIZES: Record<PromoLayout, string> = {
  single: "(min-width: 1536px) 1440px, (min-width: 640px) calc(100vw - 4rem), calc(100vw - 1.5rem)",
  pair: "(min-width: 1536px) 710px, (min-width: 640px) calc(50vw - 3rem), calc(100vw - 1.5rem)",
  trio: "(min-width: 1536px) 470px, (min-width: 768px) calc(33vw - 2.5rem), calc(100vw - 1.5rem)",
  row: "(min-width: 1536px) 420px, (min-width: 1024px) 29vw, (min-width: 640px) 44vw, 82vw",
};

const TITLE_ID = "home-promo-title";

/** Small turquoise tag on the photo telling what kind of offer it is. */
function typeLabel(type: HomePromoLinkType, ar: boolean): string | null {
  switch (type) {
    case "activity":
      return ar ? "نشاط ترفيهي" : "Activity";
    case "event":
      return ar ? "فعالية" : "Event";
    case "service":
      return ar ? "خدمة" : "Service";
    default:
      return null;
  }
}

function PromoCard({
  slide,
  layout,
  newTabLabel,
  ar,
}: {
  readonly slide: HomePromoSlide;
  readonly layout: PromoLayout;
  readonly newTabLabel: string;
  readonly ar: boolean;
}): React.ReactElement {
  const tag = typeLabel(slide.linkType, ar);
  const external = /^https?:\/\//i.test(slide.href);
  const linkClass = cn("group block rounded-2xl", homeFocusRing);

  const body = (
    <>
      <div className={cn("relative isolate overflow-hidden rounded-2xl rounded-se-[3rem] bg-white/[0.04]", PHOTO_CLASS[layout])}>
        <div className="home-shot absolute inset-0">
          <span className="absolute inset-0 transition-transform duration-500 ease-out motion-safe:group-hover:scale-[1.03]" data-scroll-shift>
            <MediaImage
              src={slide.image}
              alt={[slide.title, slide.subtitle].filter(Boolean).join(" — ")}
              fill
              sizes={IMAGE_SIZES[layout]}
              unoptimized={useUnoptimizedImage(slide.image)}
              showLoader={false}
              className="object-cover"
            />
          </span>
        </div>
        {tag ? (
          <span className="absolute start-3 top-3 rounded-full bg-brand-teal px-3 py-1 text-xs font-bold text-navy">
            {tag}
          </span>
        ) : null}
      </div>
      <div className="mt-4 flex items-center gap-4">
        <div className="min-w-0 flex-1">
          <h3 className={cn("line-clamp-1 font-bold leading-snug text-white", TITLE_CLASS[layout])}>
            {slide.title}
          </h3>
        </div>
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-brand-purple text-lg text-snow transition-transform duration-300 group-hover:scale-105">
          <HomeArrow />
        </span>
      </div>
      {external ? <span className="sr-only">{newTabLabel}</span> : null}
    </>
  );

  if (external) {
    return (
      <a href={slide.href} target="_blank" rel="noopener noreferrer" className={linkClass}>
        {body}
      </a>
    );
  }

  return (
    <Link href={slide.href} className={linkClass}>
      {body}
    </Link>
  );
}

export function HomePromoBanner({
  locale,
  slides,
}: HomePromoBannerProps): React.ReactElement | null {
  const ar = locale === "ar";
  const revealRef = useHomeReveal<HTMLElement>();
  const filtered = useMemo(
    () => slides.filter((slide) => slide.image.trim() !== "" && slide.title.trim() !== ""),
    [slides],
  );

  const items = filtered;

  if (items.length === 0) return null;

  const layout = promoLayout(items.length);
  const newTabLabel = ar ? "(يفتح في نافذة جديدة)" : "(opens in a new tab)";

  return (
    <section ref={revealRef} data-reveal data-home-section="promo" aria-labelledby={TITLE_ID} className={homeSection}>
      <div className={siteContainer}>
        <HomeSectionHeader titleId={TITLE_ID} title={ar ? "عروض" : "Offers"} />

        <ul role="list" data-reveal-rail={layout === "row" ? "" : undefined} className={LIST_CLASS[layout]}>
          {items.map((slide, i) => (
            <li key={`${slide.id}-${i}`} className={cn("reveal", ITEM_CLASS[layout])} style={revealDelay(i + 1)}>
              <PromoCard slide={slide} layout={layout} newTabLabel={newTabLabel} ar={ar} />
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
