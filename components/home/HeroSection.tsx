"use client";

import Link from "next/link";
import { useReducedMotion } from "framer-motion";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { MediaImage } from "@/components/ui/MediaImage";
import { BrandCross } from "@/components/brand/BrandCross";
import type { Locale } from "@/lib/i18n";
import { localizedPath } from "@/lib/i18n";
import type { HeroShowcase, HeroShowcaseGroupKey, HomeHero } from "@/lib/home-content";
import { optimizePosterUrl } from "@/lib/media-url";
import { siteContainer } from "@/lib/layout";
import { cn } from "@/lib/cn";

const HERO_POSTER_FALLBACK =
  "https://images.unsplash.com/photo-1470229722913-7c0e2dbbafd3?w=960&q=70&auto=format";
const IMAGE_FALLBACK = "/storage/seed/saudi/hero-poster.jpg";
const TRANSPARENT_PIXEL = "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7";
const LANDING = "/landing/annual-corporate";

/* ─── Platform index: every main section, in the order a visitor scans ──── */

interface HeroIndexRow {
  readonly key: string;
  readonly title: string;
  readonly description: string;
  readonly href: string;
  readonly image: string;
}

function firstImage(showcase: HeroShowcase, key: HeroShowcaseGroupKey): string | undefined {
  return showcase.groups.find((g) => g.key === key)?.items.find((i) => i.image)?.image;
}

function buildRows(locale: Locale, showcase: HeroShowcase): HeroIndexRow[] {
  const ar = locale === "ar";
  const path = (p: string): string => localizedPath(locale, p);

  return [
    {
      key: "activities",
      title: ar ? "الأنشطة الترفيهية" : "Entertainment activities",
      description: ar
        ? "رحلات، مغامرات، يوجا وورش عمل — احجز تجربتك"
        : "Trips, adventures, yoga and workshops — book your experience",
      href: path("/activities"),
      image: firstImage(showcase, "activities") ?? `${LANDING}/entertainment-boulevard.jpg`,
    },
    {
      key: "individual",
      title: ar ? "فعاليات الأفراد" : "Individual events",
      description: ar
        ? "اختر مناسبتك والباقة المناسبة، وادفع مباشرة"
        : "Pick your occasion and package, then pay online",
      href: path("/individual-events"),
      image: `${LANDING}/svc-entertain-gala.jpg`,
    },
    {
      key: "corporate",
      title: ar ? "فعاليات الشركات" : "Corporate events",
      description: ar
        ? "باقات جاهزة لشركتك، أو طلب حسب احتياجك"
        : "Ready packages for your company, or a custom request",
      href: path("/corporate-events"),
      image: `${LANDING}/hosts-conference-speaker.jpg`,
    },
    {
      key: "annual",
      title: ar ? "الحفل السنوي" : "Annual event",
      description: ar
        ? "نتولى حفل شركتك من الفكرة إلى آخر تفصيل"
        : "We run your company's annual event end to end",
      href: path("/annual-corporate-event"),
      image: `${LANDING}/sa-gala-1.png`,
    },
    {
      key: "equipment",
      title: ar ? "حجز مستلزمات الفعاليات" : "Event supplies booking",
      description: ar
        ? "صوت، إضاءة، شاشات LED ومنصات — احجز وادفع فوراً"
        : "Sound, lighting, LED screens and stages — book and pay instantly",
      href: path("/equipment"),
      image: `${LANDING}/prod-lux-lights-1.jpg`,
    },
    {
      key: "services",
      title: ar ? "خدماتنا" : "Our services",
      description: ar
        ? "استراتيجية، إنتاج، محتوى وتغطية لفعاليتك"
        : "Strategy, production, content and coverage for your event",
      href: path("/services"),
      image: firstImage(showcase, "services") ?? `${LANDING}/hosts-presenter.jpg`,
    },
    {
      key: "events",
      title: ar ? "فعالياتنا" : "Our events",
      description: ar ? "فعاليات قائمة جاهزة للحجز" : "Live events ready to book",
      href: path("/events"),
      image: firstImage(showcase, "events") ?? `${LANDING}/pexels-concert-crowd.jpg`,
    },
  ];
}

/* ─── Hero video (desktop frame only) ───────────────────────────────────── */

const DESKTOP_QUERY = "(min-width: 1024px)";

function subscribeDesktop(onChange: () => void): () => void {
  const mq = window.matchMedia(DESKTOP_QUERY);
  mq.addEventListener("change", onChange);
  return () => mq.removeEventListener("change", onChange);
}

function useIsDesktop(): boolean {
  return useSyncExternalStore(
    subscribeDesktop,
    () => window.matchMedia(DESKTOP_QUERY).matches,
    () => false,
  );
}

type NetworkInfo = Navigator & {
  connection?: { saveData?: boolean; effectiveType?: string };
};

function shouldSkipHeroVideo(): boolean {
  const connection = (navigator as NetworkInfo).connection;
  const effectiveType = (connection?.effectiveType || "").toLowerCase();
  return (
    Boolean(connection?.saveData) ||
    effectiveType === "slow-2g" ||
    effectiveType === "2g" ||
    effectiveType === "3g"
  );
}

/** Mount the video only once the page has loaded and the main thread is idle. */
function useDeferredHeroVideo(videoSrc: string | undefined, reduceMotion: boolean | null): boolean {
  const [mountVideo, setMountVideo] = useState(false);
  const enabled = Boolean(videoSrc) && !reduceMotion;

  useEffect(() => {
    if (!enabled || shouldSkipHeroVideo()) return;

    let cancelled = false;
    let cleanupIdle: (() => void) | undefined;
    const mount = (): void => {
      if (!cancelled) setMountVideo(true);
    };
    const start = (): void => {
      if (typeof window.requestIdleCallback === "function") {
        const id = window.requestIdleCallback(mount, { timeout: 1700 });
        cleanupIdle = () => window.cancelIdleCallback(id);
      } else {
        const timer = window.setTimeout(mount, 900);
        cleanupIdle = () => window.clearTimeout(timer);
      }
    };

    if (document.readyState === "complete") {
      start();
    } else {
      window.addEventListener("load", start, { once: true });
    }

    return () => {
      cancelled = true;
      window.removeEventListener("load", start);
      cleanupIdle?.();
    };
  }, [enabled]);

  return enabled && mountVideo;
}

function HeroFrameMedia({
  videoSrc,
  posterSrc,
  posterAlt,
  mountVideo,
}: {
  videoSrc: string | undefined;
  posterSrc: string;
  posterAlt: string;
  mountVideo: boolean;
}): React.ReactElement {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [videoVisible, setVideoVisible] = useState(false);

  useEffect(() => {
    const video = videoRef.current;
    if (!mountVideo || !videoSrc || !video) return;

    let cancelled = false;
    let playing = false;
    const hide = (): void => {
      playing = false;
      if (!cancelled) setVideoVisible(false);
    };
    const play = (): void => {
      video.muted = true;
      video.playsInline = true;
      void video
        .play()
        .then(() => {
          playing = true;
          if (!cancelled) setVideoVisible(true);
        })
        .catch(hide);
    };
    const onVisibility = (): void => {
      if (document.hidden) video.pause();
      else if (playing) void video.play().catch(hide);
    };

    video.src = videoSrc;
    video.preload = "metadata";
    video.load();
    video.addEventListener("canplaythrough", play, { once: true });
    video.addEventListener("error", hide);
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      cancelled = true;
      video.removeEventListener("canplaythrough", play);
      video.removeEventListener("error", hide);
      document.removeEventListener("visibilitychange", onVisibility);
      video.pause();
      video.removeAttribute("src");
      video.load();
      setVideoVisible(false);
    };
  }, [mountVideo, videoSrc]);

  return (
    <>
      {/*
        The poster is the desktop LCP image, so it loads eagerly at high priority. The frame is
        hidden below lg: phones match no <source> and keep the inline 1px placeholder instead.
      */}
      <picture>
        <source media="(min-width: 1024px)" srcSet={posterSrc.replace(/ /g, "%20")} />
        <img
          src={TRANSPARENT_PIXEL}
          alt={posterAlt}
          className="absolute inset-0 h-full w-full object-cover"
          fetchPriority="high"
          decoding="async"
        />
      </picture>
      {mountVideo && videoSrc ? (
        <video
          ref={videoRef}
          className={cn(
            "absolute inset-0 h-full w-full object-cover transition-opacity duration-700",
            videoVisible ? "opacity-100" : "opacity-0",
          )}
          poster={posterSrc}
          muted
          loop
          playsInline
          disablePictureInPicture
          disableRemotePlayback
          aria-hidden
        />
      ) : null}
    </>
  );
}

/* ─── Section ───────────────────────────────────────────────────────────── */

interface HeroSectionProps {
  readonly locale: Locale;
  readonly hero: HomeHero;
  readonly showcase: HeroShowcase;
}

export function HeroSection({ locale, hero, showcase }: HeroSectionProps): React.ReactElement {
  const ar = locale === "ar";
  const reduceMotion = useReducedMotion();
  const isDesktop = useIsDesktop();
  const videoSrc = isDesktop ? hero.videoUrl?.trim() || undefined : undefined;
  const mountVideo = useDeferredHeroVideo(videoSrc, reduceMotion);
  const posterSrc = optimizePosterUrl(hero.videoPoster?.trim()) ?? HERO_POSTER_FALLBACK;
  const rows = useMemo(() => buildRows(locale, showcase), [locale, showcase]);

  // Desktop frame: hovering a row previews its photo. When idle, the frame cycles
  // hero video → each section's photo, and the matching row lights up.
  const [activeKey, setActiveKey] = useState<string | null>(null);
  const [warm, setWarm] = useState(false);
  const [tick, setTick] = useState(0);
  const cycling = isDesktop && !reduceMotion && activeKey === null;

  useEffect(() => {
    if (!cycling) return;
    const timer = window.setInterval(() => setTick((t) => t + 1), 3800);
    return () => window.clearInterval(timer);
  }, [cycling]);

  const slot = tick % (rows.length + 1); // 0 = hero video / poster
  const autoKey = isDesktop && !reduceMotion && slot > 0 ? rows[slot - 1]?.key ?? null : null;
  const shownKey = activeKey ?? autoKey;
  const shownRow = rows.find((r) => r.key === shownKey);
  const loadPhotos = warm || tick > 0;

  return (
    <section data-track-section="hero" className="hero-section relative overflow-hidden rounded-b-2xl border-b border-white/5 bg-[#0b1220] sm:rounded-b-[2.5rem]">
      <div className={cn(siteContainer, "relative pb-10 pt-24 sm:pb-14 sm:pt-28 lg:pb-16")}>
        <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,0.85fr)] lg:gap-16">
          <div className="min-w-0">
            <h1 className="max-w-2xl text-[clamp(2rem,5.2vw,3.5rem)] font-bold leading-[1.15] tracking-tight text-white text-balance">
              {hero.title} <span className="text-teal-ink">{hero.titleHighlight}</span> {hero.titleEnd}
            </h1>
            <p className="mt-4 max-w-xl text-base leading-relaxed text-slate-300 sm:text-lg">
              {hero.subtitle}
            </p>

            <nav className="mt-9 sm:mt-10 lg:mt-8" aria-label={ar ? "أقسام المنصة" : "Platform sections"}>
              <p className="mb-3 flex items-center gap-2.5 text-sm font-bold text-slate-300">
                <BrandCross className="h-4 w-4 shrink-0" />
                {ar ? "عن ماذا تبحث؟" : "What are you looking for?"}
              </p>
              <ul
                className="hero-index border-t border-white/10"
                onPointerEnter={() => setWarm(true)}
                onPointerLeave={() => setActiveKey(null)}
              >
                {rows.map((row, i) => {
                  const lit = shownKey === row.key;
                  return (
                    <li key={row.key}>
                      <Link
                        href={row.href}
                        data-track={`hero_index_${row.key}`}
                        className="hero-index-row group relative flex items-center gap-3 border-b border-white/10 py-3 outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-teal sm:gap-4 sm:py-4 lg:py-3.5"
                        onPointerEnter={() => setActiveKey(row.key)}
                        onFocus={() => {
                          setWarm(true);
                          setActiveKey(row.key);
                        }}
                        onBlur={() => setActiveKey(null)}
                      >
                        <span
                          className={cn(
                            "absolute inset-y-2 start-0 w-[3px] rounded-full bg-brand-purple transition-opacity duration-300",
                            lit ? "opacity-100" : "opacity-0",
                          )}
                          aria-hidden
                        />
                        <span
                          className={cn(
                            "w-7 shrink-0 ps-2 text-xs font-bold tabular-nums transition-colors group-hover:text-teal-ink",
                            lit ? "text-teal-ink" : "text-slate-500",
                          )}
                          dir="ltr"
                        >
                          {String(i + 1).padStart(2, "0")}
                        </span>
                        <span className="relative h-12 w-12 shrink-0 overflow-hidden rounded-xl rounded-se-[1.1rem] bg-[#172033] lg:hidden">
                          <MediaImage
                            src={row.image}
                            fallbackSrc={IMAGE_FALLBACK}
                            alt=""
                            fill
                            sizes="48px"
                            showLoader={false}
                            className="object-cover"
                          />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block text-base font-bold text-white sm:text-lg">{row.title}</span>
                          <span className="mt-0.5 block truncate text-xs text-slate-400 sm:text-sm">
                            {row.description}
                          </span>
                        </span>
                        <span
                          className={cn(
                            "shrink-0 text-lg transition group-hover:translate-x-1 group-hover:text-teal-ink rtl:-scale-x-100 rtl:group-hover:-translate-x-1",
                            lit ? "text-teal-ink" : "text-slate-500",
                          )}
                          aria-hidden
                        >
                          →
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
              <p className="mt-5 text-sm text-slate-400">
                {ar ? "غير متأكد مما تحتاجه؟" : "Not sure what you need?"}{" "}
                <Link
                  href={localizedPath(locale, "/contact")}
                  data-track="hero_cta_contact"
                  className="rounded-sm font-bold text-teal-ink underline-offset-4 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-brand-teal"
                >
                  {ar ? "تواصل معنا" : "Talk to us"}
                </Link>
              </p>
            </nav>
          </div>

          <div className="relative hidden lg:block">
            <div className="relative h-full min-h-[30rem] overflow-hidden rounded-[1.75rem] rounded-se-[7rem] bg-[#172033]">
              <HeroFrameMedia
                videoSrc={videoSrc}
                posterSrc={posterSrc}
                posterAlt={[hero.title, hero.titleHighlight, hero.titleEnd].filter(Boolean).join(" ")}
                mountVideo={mountVideo}
              />
              {loadPhotos
                ? rows.map((row) => (
                    <div
                      key={row.key}
                      className={cn(
                        "absolute inset-0 transition-opacity duration-700",
                        shownKey === row.key ? "opacity-100" : "opacity-0",
                      )}
                      aria-hidden
                    >
                      <MediaImage
                        src={row.image}
                        fallbackSrc={IMAGE_FALLBACK}
                        alt={row.title}
                        fill
                        sizes="(min-width: 1024px) 45vw, 1px"
                        showLoader={false}
                        className="object-cover"
                      />
                    </div>
                  ))
                : null}
              <div
                className={cn(
                  "hero-caption absolute inset-x-0 bottom-0 flex items-end bg-gradient-to-t from-black/60 to-transparent px-6 pb-6 pt-20 transition-opacity duration-300",
                  shownRow ? "opacity-100" : "opacity-0",
                )}
                aria-hidden
              >
                <span className="rounded-full bg-brand-purple px-4 py-2 text-sm font-bold text-snow">
                  {shownRow?.title}
                </span>
              </div>
            </div>
            {/* The logo's X, turning slowly at the frame's corner. */}
            <BrandCross
              variant="outline"
              className="brand-cross-spin pointer-events-none absolute -bottom-10 -start-14 h-36 w-36"
            />
          </div>
        </div>
      </div>
    </section>
  );
}
