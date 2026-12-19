"use client";

import Link from "next/link";
import { useReducedMotion } from "framer-motion";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { MediaImage } from "@/components/ui/MediaImage";
import { BrandCross } from "@/components/brand/BrandCross";
import type { Locale } from "@/lib/i18n";
import { localizedPath } from "@/lib/i18n";
import type { HeroShowcase, HomeHero } from "@/lib/home-content";
import { normalizeMediaUrl } from "@/lib/media-url";
import { siteContainer } from "@/lib/layout";
import { cn } from "@/lib/cn";

const IMAGE_FALLBACK = "/landing/annual-corporate/pexels-concert-crowd.jpg";
const LANDING = "/landing/annual-corporate";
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
  readonly imageClass?: string;
}

function uploadedPoster(poster: string | undefined): string | undefined {
  const normalized = poster?.trim() ? normalizeMediaUrl(poster) : "";
  if (!normalized) return undefined;
  if (normalized.startsWith("/") || normalized.includes("/storage/")) return normalized;
  return undefined;
}

function buildSlides(locale: Locale, hero: HomeHero): HeroSlide[] {
  const ar = locale === "ar";
  const path = (p: string): string => localizedPath(locale, p);

  const sections: HeroSlide[] = [
    {
      key: "activities",
      kicker: ar ? "الأنشطة الترفيهية" : "Entertainment",
      title: ar ? "احجز تجربتك" : "Book the experience",
      description: ar
        ? "رحلات، مغامرات، يوجا وورش عمل — مواعيد واضحة وحجز مباشر."
        : "Trips, adventures, yoga and workshops — clear times and direct booking.",
      href: path("/activities"),
      cta: ar ? "استكشف الأنشطة" : "Explore activities",
      image: `${LANDING}/entertainment-boulevard.jpg`,
    },
    {
      key: "individual",
      kicker: ar ? "فعاليات الأفراد" : "Individual events",
      title: ar ? "مناسبتك، جاهزة للحجز" : "Your occasion, ready to book",
      description: ar
        ? "اختر الباقة المناسبة وادفع مباشرة، من التخرج حتى الاحتفال الخاص."
        : "Pick the right package and pay online, from graduations to private celebrations.",
      href: path("/individual-events"),
      cta: ar ? "شاهد الباقات" : "See packages",
      image: `${LANDING}/sa-sem-hero.webp`,
      imageClass: "object-[center_35%]",
    },
    {
      key: "corporate",
      kicker: ar ? "فعاليات الشركات" : "Corporate events",
      title: ar ? "فعالية شركتك بإيقاع واحد" : "One rhythm for your company event",
      description: ar
        ? "باقات جاهزة، أو طلب مصمم حسب احتياج فريقك وضيوفك."
        : "Ready packages, or a request shaped around your team and guests.",
      href: path("/corporate-events"),
      cta: ar ? "فعاليات الشركات" : "Corporate events",
      image: `${LANDING}/hosts-conference-speaker.jpg`,
    },
    {
      key: "annual",
      kicker: ar ? "الحفل السنوي" : "Annual event",
      title: ar ? "من الفكرة إلى آخر تفصيل" : "From the idea to the last detail",
      description: ar
        ? "نتولى الحفل السنوي: المسرح، الضيافة، والحضور الذي يبقى في الذاكرة."
        : "We run the annual event: stage, hospitality, and a night people remember.",
      href: path("/annual-corporate-event"),
      cta: ar ? "الحفل السنوي" : "Annual event",
      image: `${LANDING}/sa-gala-1.png`,
      imageClass: "object-[center_28%]",
    },
    {
      key: "equipment",
      kicker: ar ? "مستلزمات الفعاليات" : "Event supplies",
      title: ar ? "صوت، إضاءة، وشاشات" : "Sound, light, and screens",
      description: ar
        ? "احجز المستلزمات وادفع فوراً: LED، منصات، وإضاءة للمشهد."
        : "Book supplies and pay instantly: LED, stages, and lighting for the scene.",
      href: path("/equipment"),
      cta: ar ? "احجز المستلزمات" : "Book supplies",
      image: `${LANDING}/svc-production-stage.jpg`,
    },
    {
      key: "services",
      kicker: ar ? "خدماتنا" : "Our services",
      title: ar ? "إنتاج يليق بالمشهد" : "Production that fits the scene",
      description: ar
        ? "استراتيجية، إنتاج، محتوى وتغطية — فريق واحد لمسار الفعالية."
        : "Strategy, production, content and coverage — one team for the whole event.",
      href: path("/services"),
      cta: ar ? "شاهد الخدمات" : "See services",
      image: `${LANDING}/hosts-presenter.jpg`,
    },
    {
      key: "events",
      kicker: ar ? "فعالياتنا" : "Our events",
      title: ar ? "فعاليات قائمة، جاهزة الآن" : "Live events, ready now",
      description: ar
        ? "اطّلع على الفعاليات القائمة واحجز مكانك قبل اكتمال العدد."
        : "Browse live events and reserve your place before they fill.",
      href: path("/events"),
      cta: ar ? "الفعاليات القائمة" : "Live events",
      image: `${LANDING}/production-led-concert.jpg`,
    },
  ];

  return [
    {
      key: "brand",
      kicker: ar ? "اكزورا إيفينتس" : "Xora Events",
      title: hero.title,
      highlight: hero.titleHighlight,
      titleEnd: hero.titleEnd,
      description: hero.subtitle,
      href: path("/activities"),
      cta: hero.primaryCta,
      image: uploadedPoster(hero.videoPoster) ?? `${LANDING}/pexels-concert-crowd.jpg`,
    },
    ...sections,
  ];
}

interface HeroSectionProps {
  readonly locale: Locale;
  readonly hero: HomeHero;
  readonly showcase: HeroShowcase;
}

export function HeroSection({ locale, hero }: HeroSectionProps): React.ReactElement {
  const ar = locale === "ar";
  const reduceMotion = useReducedMotion();
  const slides = useMemo(() => buildSlides(locale, hero), [locale, hero]);
  const [index, setIndex] = useState(0);
  const [hidden, setHidden] = useState(false);
  const [motionReady, setMotionReady] = useState(false);
  const swipeStart = useRef<{ x: number; y: number } | null>(null);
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

  if (!active) return <></>;

  return (
    <section
      data-track-section="hero"
      tabIndex={0}
      className="hero-section hero-slider on-media relative isolate min-h-[100svh] overflow-hidden bg-[#0b1220] text-white outline-none"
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
                  fallbackSrc={IMAGE_FALLBACK}
                  alt=""
                  fill
                  sizes="100vw"
                  priority={slideIndex === 0}
                  showLoader={false}
                  className={cn("object-cover", slide.imageClass)}
                />
              </div>
            </div>
          );
        })}
        <div className="hero-slide-shade absolute inset-0" aria-hidden />
      </div>

      <div
        className={cn(siteContainer, "relative z-10 flex min-h-[100svh] flex-col justify-end pb-4 pt-24 sm:pb-6 sm:pt-28")}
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
        <div className="grid items-end gap-4 lg:grid-cols-[minmax(0,1.15fr)_minmax(16rem,0.78fr)] lg:gap-8">
          <div className="min-w-0">
            <p className="hero-slide-chip mb-3 inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-bold tracking-wide">
              <BrandCross className="h-3.5 w-3.5" />
              {active.kicker}
            </p>

            <div key={active.key} className={cn(canAnimate && "hero-slide-copy")}>
              {active.key === "brand" ? (
                <h1 className="max-w-3xl text-[clamp(1.85rem,5.4vw,4.2rem)] font-bold leading-[1.08] tracking-tight text-white text-balance">
                  {active.title}{" "}
                  <span className="text-teal-ink">{active.highlight}</span>{" "}
                  {active.titleEnd}
                </h1>
              ) : (
                <>
                  <h1 className="sr-only">
                    {hero.title} {hero.titleHighlight} {hero.titleEnd}
                  </h1>
                  <p className="max-w-3xl text-[clamp(1.7rem,4.8vw,3.6rem)] font-bold leading-[1.08] tracking-tight text-white text-balance">
                    {active.title}
                  </p>
                </>
              )}
              <p className="mt-3 max-w-xl text-sm leading-relaxed text-slate-100 sm:text-base">
                {active.description}
              </p>
              <div className="mt-4 flex flex-wrap items-center gap-3">
                <Link
                  href={active.href}
                  data-track={`hero_slide_${active.key}`}
                  className="inline-flex items-center gap-2 rounded-full bg-brand-purple px-5 py-3 text-sm font-bold text-snow shadow-[0_12px_30px_rgba(122,36,199,0.35)] outline-none transition hover:brightness-110 focus-visible:ring-2 focus-visible:ring-white"
                >
                  {active.cta}
                  <span aria-hidden className="rtl:-scale-x-100">→</span>
                </Link>
                <Link
                  href={localizedPath(locale, "/contact")}
                  data-track="hero_cta_contact"
                  className="hero-slide-ghost inline-flex items-center rounded-full px-5 py-3 text-sm font-bold outline-none transition focus-visible:ring-2 focus-visible:ring-white"
                >
                  {ar ? "تواصل معنا" : "Talk to us"}
                </Link>
              </div>
            </div>

            <div className="mt-4 flex items-center gap-3">
              <button
                type="button"
                className="hero-slide-btn grid h-11 w-11 place-items-center rounded-full text-lg outline-none transition focus-visible:ring-2 focus-visible:ring-white"
                aria-label={ar ? "الشريحة السابقة" : "Previous slide"}
                onClick={() => step(-1)}
              >
                <span aria-hidden className="rtl:-scale-x-100">‹</span>
              </button>
              <button
                type="button"
                className="hero-slide-btn grid h-11 w-11 place-items-center rounded-full text-lg outline-none transition focus-visible:ring-2 focus-visible:ring-white"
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
            <div className="hero-slide-track mt-3 h-1 max-w-xs overflow-hidden rounded-full" aria-hidden>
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
            <p className="mb-2 hidden text-xs font-bold text-white sm:block">
              {ar ? "كل ما في المنصة" : "Everything on the platform"}
            </p>
            <div className="hero-slide-rail flex gap-2 overflow-x-auto pb-1">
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
                      "hero-slide-thumb relative h-16 w-[4.6rem] shrink-0 overflow-hidden rounded-2xl outline-none transition sm:h-[4.5rem] sm:w-24",
                      selected && "is-active",
                    )}
                  >
                    <MediaImage
                      src={slide.image}
                      fallbackSrc={IMAGE_FALLBACK}
                      alt=""
                      fill
                      sizes="112px"
                      showLoader={false}
                      className={cn("object-cover", slide.imageClass)}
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
