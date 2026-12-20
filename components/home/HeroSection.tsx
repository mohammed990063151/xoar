"use client";

import Link from "next/link";
import { useReducedMotion } from "framer-motion";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { MediaImage } from "@/components/ui/MediaImage";
import { BrandCross } from "@/components/brand/BrandCross";
import { hasActivityImage } from "@/lib/activity";
import type { Locale } from "@/lib/i18n";
import { localizedPath } from "@/lib/i18n";
import type { HeroShowcase, HomeHero } from "@/lib/home-content";
import { normalizeMediaUrl } from "@/lib/media-url";
import { siteContainer } from "@/lib/layout";
import { cn } from "@/lib/cn";
import type { Activity } from "@/types/api";

const IMAGE_FALLBACK = "/landing/annual-corporate/pexels-concert-crowd.jpg";
const SLIDE_MS = 5600;

interface HeroSlide {
  readonly key: string;
  readonly kicker: string;
  readonly title: string;
  readonly highlight?: string;
  readonly titleEnd?: string;
  readonly description: string;
  readonly href: string;
  readonly cta: string;
  readonly image: string;
}

interface HeroSectionProps {
  readonly locale: Locale;
  readonly hero: HomeHero;
  readonly showcase: HeroShowcase;
  readonly activities: readonly Activity[];
}

/** Only photos uploaded to the platform, never stock or landing placeholders. */
function uploadedImage(url: string | undefined): string | undefined {
  const normalized = url?.trim() ? normalizeMediaUrl(url) : "";
  if (!normalized) return undefined;
  if (normalized.startsWith("/storage/") || normalized.includes("/storage/")) return normalized;
  return undefined;
}

function activityPhoto(activity: Activity): string | undefined {
  if (!hasActivityImage(activity)) return undefined;
  const raw = activity.image_url ?? (activity as Activity & { image?: string }).image;
  return uploadedImage(raw);
}

function collectUploadedPhotos(
  hero: HomeHero,
  showcase: HeroShowcase,
  activities: readonly Activity[],
): string[] {
  const photos: string[] = [];
  const add = (url: string | undefined): void => {
    const photo = uploadedImage(url);
    if (photo && !photos.includes(photo)) photos.push(photo);
  };

  add(hero.videoPoster);
  for (const activity of activities) add(activityPhoto(activity));
  for (const group of showcase.groups) {
    if (group.key !== "activities") continue;
    for (const item of group.items) add(item.image);
  }
  return photos;
}

function photoAt(photos: readonly string[], index: number): string {
  if (photos.length === 0) return IMAGE_FALLBACK;
  return photos[index % photos.length] ?? IMAGE_FALLBACK;
}

function buildSlides(
  locale: Locale,
  hero: HomeHero,
  showcase: HeroShowcase,
  activities: readonly Activity[],
): HeroSlide[] {
  const ar = locale === "ar";
  const path = (p: string): string => localizedPath(locale, p);
  const photos = collectUploadedPhotos(hero, showcase, activities);

  const sections: HeroSlide[] = [
    {
      key: "activities",
      kicker: ar ? "أنشطة" : "Activities",
      title: ar ? "احجز تجربة" : "Book a trip",
      description: "",
      href: path("/activities"),
      cta: ar ? "استكشف" : "Explore",
      image: photoAt(photos, 1),
    },
    {
      key: "individual",
      kicker: ar ? "أفراد" : "Private",
      title: ar ? "مناسبتك جاهزة" : "Your occasion",
      description: "",
      href: path("/individual-events"),
      cta: ar ? "احجز" : "Book",
      image: photoAt(photos, 2),
    },
    {
      key: "corporate",
      kicker: ar ? "شركات" : "Corporate",
      title: ar ? "فعالية شركتك" : "Your event",
      description: "",
      href: path("/corporate-events"),
      cta: ar ? "اطلب" : "Request",
      image: photoAt(photos, 3),
    },
    {
      key: "annual",
      kicker: ar ? "سنوي" : "Annual",
      title: ar ? "حفلك السنوي" : "Annual night",
      description: "",
      href: path("/annual-corporate-event"),
      cta: ar ? "التفاصيل" : "Details",
      image: photoAt(photos, 4),
    },
    {
      key: "equipment",
      kicker: ar ? "مستلزمات" : "Supplies",
      title: ar ? "صوت وإضاءة" : "Sound and light",
      description: "",
      href: path("/equipment"),
      cta: ar ? "احجز" : "Book",
      image: photoAt(photos, 5),
    },
    {
      key: "services",
      kicker: ar ? "خدمات" : "Services",
      title: ar ? "خدماتنا" : "Our services",
      description: "",
      href: path("/services"),
      cta: ar ? "شاهد" : "See",
      image: photoAt(photos, 6),
    },
    {
      key: "events",
      kicker: ar ? "فعاليات" : "Events",
      title: ar ? "فعالياتنا" : "Live events",
      description: "",
      href: path("/events"),
      cta: ar ? "احجز" : "Book",
      image: photoAt(photos, 7),
    },
  ];

  return [
    {
      key: "brand",
      kicker: ar ? "اكزورا" : "Xora",
      title: ar ? "تجارب" : "Experiences",
      highlight: ar ? "لا تُنسى" : "you remember",
      titleEnd: "",
      description: "",
      href: path("/activities"),
      cta: ar ? "استكشف" : "Explore",
      image: photoAt(photos, 0),
    },
    ...sections,
  ];
}

export function HeroSection({
  locale,
  hero,
  showcase,
  activities,
}: HeroSectionProps): React.ReactElement {
  const ar = locale === "ar";
  const reduceMotion = useReducedMotion();
  const slides = useMemo(
    () => buildSlides(locale, hero, showcase, activities),
    [locale, hero, showcase, activities],
  );
  const fallbackSrc = slides[0]?.image ?? IMAGE_FALLBACK;
  const [index, setIndex] = useState(0);
  const [hidden, setHidden] = useState(false);
  const [motionReady, setMotionReady] = useState(false);
  const swipeStart = useRef<{ x: number; y: number } | null>(null);
  const railRef = useRef<HTMLDivElement>(null);
  const canAnimate = motionReady && reduceMotion !== true;
  const playing = canAnimate && !hidden;
  const active = slides[index] ?? slides[0];

  useEffect(() => {
    setMotionReady(true);
  }, []);

  const step = useCallback(
    (delta: number) => {
      setIndex((current) => {
        const count = slides.length;
        if (count === 0) return 0;
        return (current + delta + count) % count;
      });
    },
    [slides.length],
  );

  useEffect(() => {
    if (!playing || slides.length < 2) return;
    const timer = window.setTimeout(() => step(1), SLIDE_MS);
    return () => window.clearTimeout(timer);
  }, [playing, index, slides.length, step]);

  useEffect(() => {
    const onVisibility = (): void => setHidden(document.hidden);
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, []);

  useEffect(() => {
    const rail = railRef.current;
    const selected = rail?.querySelector<HTMLElement>("[aria-current='true']");
    if (!rail || !selected) return;
    const left = selected.offsetLeft - (rail.clientWidth - selected.clientWidth) / 2;
    rail.scrollTo({ left, behavior: "smooth" });
  }, [index]);

  if (!active) return <></>;

  return (
    <section
      data-track-section="hero"
      tabIndex={0}
      className="hero-section hero-slider on-media relative isolate overflow-hidden bg-[#0b1220] text-white outline-none"
      aria-roledescription="carousel"
      aria-label={ar ? "بانر المنصة" : "Platform banner"}
      onKeyDown={(event) => {
        if (event.key === "ArrowLeft") step(ar ? 1 : -1);
        if (event.key === "ArrowRight") step(ar ? -1 : 1);
      }}
    >
      <div className="absolute inset-0">
        {slides.map((slide, slideIndex) => {
          const shown = slideIndex === index;
          return (
            <div
              key={slide.key}
              className={cn(
                "absolute inset-0 transition-opacity duration-700",
                shown ? "opacity-100" : "opacity-0",
              )}
              aria-hidden={!shown}
            >
              <div className={cn("absolute inset-0", shown && canAnimate && "hero-slide-ken")}>
                <MediaImage
                  src={slide.image}
                  fallbackSrc={fallbackSrc}
                  alt=""
                  fill
                  sizes="100vw"
                  priority={slideIndex === 0}
                  showLoader={false}
                  className="object-cover object-center"
                />
              </div>
            </div>
          );
        })}
        <div className="hero-slide-shade absolute inset-0" aria-hidden />
      </div>

      <div
        className={cn(
          siteContainer,
          "hero-slide-stage relative z-10 flex flex-col justify-end",
        )}
        onPointerDown={(event) => {
          swipeStart.current = { x: event.clientX, y: event.clientY };
        }}
        onPointerUp={(event) => {
          const start = swipeStart.current;
          swipeStart.current = null;
          if (!start) return;
          const dx = event.clientX - start.x;
          const dy = event.clientY - start.y;
          if (Math.abs(dx) < 48 || Math.abs(dx) < Math.abs(dy)) return;
          const forward = ar ? dx > 0 : dx < 0;
          step(forward ? 1 : -1);
        }}
      >
        <div className="grid items-end gap-3 lg:grid-cols-[minmax(0,1.15fr)_minmax(16rem,0.78fr)] lg:gap-8">
          <div className="min-w-0">
            <p className="hero-slide-chip mb-2 inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-bold tracking-wide sm:mb-3">
              <BrandCross className="h-3.5 w-3.5" />
              {active.kicker}
            </p>

            <div key={active.key} className={cn(canAnimate && "hero-slide-copy")}>
              {active.key === "brand" ? (
                <h1 className="max-w-3xl text-[clamp(1.55rem,6.2vw,4.2rem)] font-bold leading-[1.08] tracking-tight text-white text-balance">
                  {active.title}{" "}
                  <span className="text-teal-ink">{active.highlight}</span>
                </h1>
              ) : (
                <>
                  <h1 className="sr-only">
                    {ar ? "تجارب لا تُنسى" : "Experiences you remember"}
                  </h1>
                  <p className="max-w-3xl text-[clamp(1.45rem,5.4vw,3.6rem)] font-bold leading-[1.08] tracking-tight text-white text-balance">
                    {active.title}
                  </p>
                </>
              )}
              <div className="mt-3 flex flex-wrap items-center gap-2 sm:mt-4 sm:gap-3">
                <Link
                  href={active.href}
                  data-track={`hero_slide_${active.key}`}
                  className="inline-flex items-center gap-2 rounded-full bg-brand-purple px-4 py-2.5 text-sm font-bold text-snow shadow-[0_12px_30px_rgba(122,36,199,0.35)] outline-none transition hover:brightness-110 focus-visible:ring-2 focus-visible:ring-white sm:px-5 sm:py-3"
                >
                  {active.cta}
                  <span aria-hidden className="rtl:-scale-x-100">→</span>
                </Link>
                <Link
                  href={localizedPath(locale, "/contact")}
                  data-track="hero_cta_contact"
                  className="hero-slide-ghost inline-flex items-center rounded-full px-4 py-2.5 text-sm font-bold outline-none transition focus-visible:ring-2 focus-visible:ring-white sm:px-5 sm:py-3"
                >
                  {ar ? "تواصل" : "Contact"}
                </Link>
              </div>
            </div>

            <div className="mt-3 flex items-center gap-2 sm:mt-4 sm:gap-3">
              <button
                type="button"
                className="hero-slide-btn grid h-10 w-10 place-items-center rounded-full text-lg outline-none transition focus-visible:ring-2 focus-visible:ring-white sm:h-11 sm:w-11"
                aria-label={ar ? "الشريحة السابقة" : "Previous slide"}
                onClick={() => step(-1)}
              >
                <span aria-hidden className="rtl:-scale-x-100">‹</span>
              </button>
              <button
                type="button"
                className="hero-slide-btn grid h-10 w-10 place-items-center rounded-full text-lg outline-none transition focus-visible:ring-2 focus-visible:ring-white sm:h-11 sm:w-11"
                aria-label={ar ? "الشريحة التالية" : "Next slide"}
                onClick={() => step(1)}
              >
                <span aria-hidden className="rtl:-scale-x-100">›</span>
              </button>
              <p className="text-sm font-bold tabular-nums text-white" dir="ltr" aria-live="polite">
                {String(index + 1).padStart(2, "0")}
                <span className="mx-1 text-white/60">/</span>
                {String(slides.length).padStart(2, "0")}
              </p>
            </div>
            <div className="hero-slide-track mt-2 h-1 max-w-xs overflow-hidden rounded-full sm:mt-3" aria-hidden>
              <span
                key={`${active.key}-${playing ? "play" : "pause"}`}
                className={cn("hero-slide-progress block h-full origin-left rounded-full", ar && "origin-right")}
                style={{
                  animationDuration: `${SLIDE_MS}ms`,
                  animationPlayState: playing ? "running" : "paused",
                }}
              />
            </div>
          </div>

          <div className="min-w-0">
            <div ref={railRef} className="hero-slide-rail flex gap-2 overflow-x-auto pb-1">
              {slides.map((slide, slideIndex) => {
                const selected = slideIndex === index;
                return (
                  <button
                    key={slide.key}
                    type="button"
                    aria-label={slide.kicker}
                    aria-current={selected ? "true" : undefined}
                    onClick={() => setIndex(slideIndex)}
                    className={cn(
                      "hero-slide-thumb relative h-14 w-[4.25rem] shrink-0 overflow-hidden rounded-2xl outline-none transition sm:h-[4.5rem] sm:w-24",
                      selected && "is-active",
                    )}
                  >
                    <MediaImage
                      src={slide.image}
                      fallbackSrc={fallbackSrc}
                      alt=""
                      fill
                      sizes="112px"
                      showLoader={false}
                      className="object-cover object-center"
                    />
                    <span className="hero-slide-thumb-label absolute inset-x-0 bottom-0 px-1.5 pb-1.5 pt-5 text-[10px] font-bold leading-tight">
                      {slide.kicker}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
