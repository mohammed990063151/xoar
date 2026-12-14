"use client";

import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { useEffect, useMemo, useRef, useState } from "react";
import { MediaImage } from "@/components/ui/MediaImage";
import type { HeroShowcase as HeroShowcaseData, HeroShowcaseGroup, HeroShowcaseItem } from "@/lib/home-content";
import type { Locale } from "@/lib/i18n";
import { cn } from "@/lib/cn";

interface HeroShowcaseProps {
  readonly locale: Locale;
  readonly showcase: HeroShowcaseData;
}

interface CatalogEntry {
  readonly group: HeroShowcaseGroup;
  readonly item: HeroShowcaseItem;
  readonly flatIndex: number;
}

const FALLBACK = "/storage/seed/saudi/hero-poster.jpg";

export function HeroShowcase({ locale, showcase }: HeroShowcaseProps): React.ReactElement | null {
  const reduceMotion = useReducedMotion();
  const [motionReady, setMotionReady] = useState(false);
  const isArabic = locale === "ar";
  const canAnimate = motionReady && reduceMotion !== true;
  const groups = showcase.groups;
  const catalog = useMemo<CatalogEntry[]>(() => {
    const entries: CatalogEntry[] = [];
    groups.forEach((group) => {
      group.items.forEach((item) => {
        entries.push({ group, item, flatIndex: entries.length });
      });
    });
    return entries;
  }, [groups]);

  const [activeIndex, setActiveIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [tilt, setTilt] = useState({ x: 0, y: 0 });
  const swipeStart = useRef<{ x: number; y: number } | null>(null);
  const swipeMoved = useRef(false);
  const swiped = useRef(false);
  const shelfRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const shouldRevealSelection = useRef(false);

  const safeIndex = catalog.length === 0 ? 0 : activeIndex % catalog.length;
  const active = catalog[safeIndex] ?? catalog[0];

  useEffect(() => {
    setMotionReady(true);
  }, []);

  useEffect(() => {
    if (activeIndex >= catalog.length) {
      setActiveIndex(0);
    }
  }, [activeIndex, catalog.length]);

  useEffect(() => {
    if (!showcase.autoplay || !canAnimate || paused || catalog.length < 2) {
      return;
    }

    const timer = window.setTimeout(() => {
      shouldRevealSelection.current = true;
      setActiveIndex((current) => (current + 1) % catalog.length);
    }, showcase.intervalSeconds * 1000);

    return () => window.clearTimeout(timer);
  }, [activeIndex, canAnimate, catalog.length, paused, showcase.autoplay, showcase.intervalSeconds]);

  useEffect(() => {
    if (!active || !shouldRevealSelection.current) return;
    shouldRevealSelection.current = false;
    const shelf = shelfRefs.current[active.group.key];
    const selected = shelf?.querySelector<HTMLElement>("[data-active='true']");
    selected?.scrollIntoView({ behavior: canAnimate ? "smooth" : "auto", inline: "center", block: "nearest" });
  }, [active, canAnimate]);

  if (!showcase.enabled || !active) {
    return null;
  }

  const go = (direction: -1 | 1): void => {
    shouldRevealSelection.current = true;
    setActiveIndex((current) => (current + direction + catalog.length) % catalog.length);
  };

  const preview = (flatIndex: number): void => {
    setActiveIndex(flatIndex);
    setPaused(true);
  };

  const onSwipeEnd = (clientX: number, clientY: number): void => {
    if (swipeStart.current === null) return;
    const deltaX = clientX - swipeStart.current.x;
    const deltaY = clientY - swipeStart.current.y;
    swipeStart.current = null;
    const horizontal = Math.abs(deltaX) >= 84 && Math.abs(deltaX) > Math.abs(deltaY) * 1.4;
    if (!swipeMoved.current || !horizontal) {
      swipeMoved.current = false;
      return;
    }
    swipeMoved.current = false;
    swiped.current = true;
    go(deltaX < 0 ? 1 : -1);
  };

  return (
    <motion.div
      className="hero-showcase w-full min-w-0 lg:pe-16"
      initial={canAnimate ? { opacity: 0, y: 22 } : false}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => {
        setPaused(false);
        setTilt({ x: 0, y: 0 });
      }}
      onFocusCapture={() => setPaused(true)}
      onBlurCapture={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
          setPaused(false);
        }
      }}
      onKeyDown={(event) => {
        if (event.key === "ArrowLeft") {
          event.preventDefault();
          go(isArabic ? 1 : -1);
        }
        if (event.key === "ArrowRight") {
          event.preventDefault();
          go(isArabic ? -1 : 1);
        }
      }}
    >
      <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold tracking-wide text-violet-200">
            {isArabic ? "كل ما في المنصة" : "Everything on the platform"}
          </p>
          <p className="text-sm text-slate-200">
            {isArabic
              ? `${catalog.length} تجربة. مرّر للمعاينة واضغط لفتح الصفحة`
              : `${catalog.length} experiences. Hover to preview, click to open`}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/15 bg-black/30 text-white transition hover:border-violet-300/70 hover:bg-violet-600"
            onClick={() => go(-1)}
            aria-label={isArabic ? "السابق" : "Previous"}
          >
            ‹
          </button>
          <span className="min-w-12 text-center text-xs font-semibold text-white" dir="ltr">
            {safeIndex + 1} / {catalog.length}
          </span>
          <button
            type="button"
            className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/15 bg-black/30 text-white transition hover:border-violet-300/70 hover:bg-violet-600"
            onClick={() => go(1)}
            aria-label={isArabic ? "التالي" : "Next"}
          >
            ›
          </button>
        </div>
      </div>

      <motion.div
        className="relative"
        style={
          canAnimate
            ? { transform: `perspective(900px) rotateX(${tilt.x}deg) rotateY(${tilt.y}deg)` }
            : undefined
        }
        onMouseMove={(event) => {
          if (!canAnimate) return;
          const rect = event.currentTarget.getBoundingClientRect();
          const x = (event.clientX - rect.left) / rect.width - 0.5;
          const y = (event.clientY - rect.top) / rect.height - 0.5;
          setTilt({ x: y * -4, y: x * 6 });
        }}
      >
        <Link
          href={active.item.href}
          className="group relative block overflow-hidden rounded-[1.45rem] border border-white/15 bg-[#10182a] shadow-[0_24px_60px_rgba(2,6,23,0.45)]"
            onClick={(event) => {
              if (!swiped.current) return;
              event.preventDefault();
              swiped.current = false;
            }}
            onPointerDown={(event) => {
              swipeStart.current = { x: event.clientX, y: event.clientY };
              swipeMoved.current = false;
              swiped.current = false;
              setPaused(true);
            }}
            onPointerMove={(event) => {
              if (swipeStart.current === null) return;
              if (Math.abs(event.clientX - swipeStart.current.x) >= 84) {
                swipeMoved.current = true;
              }
            }}
            onPointerUp={(event) => onSwipeEnd(event.clientX, event.clientY)}
          onPointerCancel={() => {
            swipeStart.current = null;
          }}
        >
          <div className="relative aspect-[16/10] overflow-hidden bg-[#172033] sm:aspect-[16/9]">
            <AnimatePresence mode="wait">
              <motion.div
                key={`${active.group.key}-${active.item.slug}`}
                className="absolute inset-0"
                initial={canAnimate ? { opacity: 0, scale: 1.08 } : false}
                animate={{ opacity: 1, scale: 1 }}
                  exit={canAnimate ? { opacity: 0, scale: 1.03 } : undefined}
                transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
              >
                <MediaImage
                  src={active.item.image || FALLBACK}
                  fallbackSrc={FALLBACK}
                  alt={active.item.title}
                  fill
                  sizes="(max-width: 1024px) 100vw, 560px"
                  className={cn(
                    "object-cover transition duration-700 group-hover:scale-105",
                        canAnimate && "hero-showcase-ken",
                  )}
                />
              </motion.div>
            </AnimatePresence>

            <div className="absolute inset-x-0 top-0 flex items-start justify-between p-3">
              <span className="rounded-full border border-white/15 bg-[#0b1220]/70 px-2.5 py-1 text-[11px] font-semibold text-white backdrop-blur-sm">
                {active.group.label}
              </span>
              <span className="rounded-full border border-white/15 bg-[#0b1220]/70 px-2.5 py-1 text-[11px] font-semibold text-white backdrop-blur-sm">
                {isArabic ? "اضغط للفتح" : "Click to open"}
              </span>
            </div>

            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#070b14] via-[#0b1220]/80 to-transparent p-4 pt-20">
              <motion.div
                key={`copy-${active.item.slug}`}
                  initial={canAnimate ? { opacity: 0, y: 14 } : false}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.35, delay: 0.04 }}
              >
                <p className="text-xl font-bold text-white sm:text-2xl">{active.item.title}</p>
                {active.item.subtitle ? (
                  <p className="mt-1 line-clamp-2 text-sm text-slate-200">{active.item.subtitle}</p>
                ) : null}
                <span className="mt-3 inline-flex items-center gap-2 rounded-full bg-violet-600 px-3.5 py-2 text-sm font-semibold text-white transition group-hover:bg-violet-500">
                  {isArabic ? "افتح الصفحة" : "Open page"}
                  <span className="transition group-hover:translate-x-0.5 rtl:-scale-x-100" aria-hidden>
                    →
                  </span>
                </span>
              </motion.div>
            </div>

            {showcase.autoplay && canAnimate && catalog.length > 1 ? (
              <span className="absolute inset-x-0 bottom-0 h-1 bg-white/10">
                <span
                  key={`${safeIndex}-${paused ? "pause" : "play"}`}
                  className="hero-showcase-progress block h-full origin-right bg-violet-400 rtl:origin-left"
                  style={{
                    animationDuration: `${showcase.intervalSeconds}s`,
                    animationPlayState: paused ? "paused" : "running",
                  }}
                />
              </span>
            ) : null}
          </div>
        </Link>
      </motion.div>

      <div className="mt-3 space-y-2.5">
        {groups.map((group, groupIndex) => (
          <motion.section
            key={group.key}
            initial={canAnimate ? { opacity: 0, y: 12 } : false}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, delay: canAnimate ? 0.08 * groupIndex : 0 }}
            aria-label={group.label}
          >
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <button
                type="button"
                className={cn(
                  "inline-flex items-center gap-2 rounded-full px-2.5 py-1 text-xs font-semibold transition",
                  active.group.key === group.key
                    ? "bg-violet-600 text-white"
                    : "border border-white/15 bg-black/25 text-slate-100 hover:bg-white/10",
                )}
                onClick={() => {
                  const first = catalog.find((entry) => entry.group.key === group.key);
                  if (first) preview(first.flatIndex);
                }}
              >
                {group.label}
                <span className="text-[11px] opacity-80">{group.items.length}</span>
              </button>
              <Link href={group.href} className="text-[11px] font-semibold text-violet-200 transition hover:text-white">
                {isArabic ? "عرض الكل" : "View all"}
              </Link>
            </div>
            <div
              ref={(node) => {
                shelfRefs.current[group.key] = node;
              }}
              className="hero-showcase-shelf flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            >
              {group.items.map((item) => {
                const entry = catalog.find(
                  (candidate) => candidate.group.key === group.key && candidate.item.slug === item.slug,
                );
                const selected = entry?.flatIndex === safeIndex;
                return (
                  <div key={item.slug} className={cn("transition-transform", selected && canAnimate && "-translate-y-1")}>
                    <Link
                      href={item.href}
                      data-active={selected ? "true" : "false"}
                      aria-current={selected ? "true" : undefined}
                      className={cn(
                        "group/tile relative block h-[4.4rem] w-[5.6rem] shrink-0 overflow-hidden rounded-xl border transition sm:h-[4.7rem] sm:w-[6.2rem]",
                        selected
                          ? "border-violet-300 shadow-[0_0_0_2px_rgba(139,92,246,0.38)]"
                          : "border-white/10 opacity-80 hover:-translate-y-0.5 hover:opacity-100",
                      )}
                      onMouseEnter={() => {
                        if (entry) preview(entry.flatIndex);
                      }}
                      onFocus={() => {
                        if (entry) preview(entry.flatIndex);
                      }}
                    >
                      <MediaImage
                        src={item.image || FALLBACK}
                        fallbackSrc={FALLBACK}
                        alt=""
                        fill
                        sizes="100px"
                        className="object-cover transition duration-500 group-hover/tile:scale-110"
                      />
                      <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#070b14] via-[#0b1220]/80 to-transparent px-1.5 pb-1 pt-4 text-[10px] font-semibold leading-tight text-white">
                        <span className="line-clamp-2">{item.title}</span>
                      </span>
                    </Link>
                  </div>
                );
              })}
            </div>
          </motion.section>
        ))}
      </div>
    </motion.div>
  );
}
