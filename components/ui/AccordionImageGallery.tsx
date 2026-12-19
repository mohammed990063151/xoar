"use client";

import { MediaImage as Image } from "@/components/ui/MediaImage";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { cn } from "@/lib/cn";
import { normalizeStorageImageUrl, useUnoptimizedImage } from "@/lib/image-url";
import type { Locale } from "@/lib/i18n";
import { isYoutubeUrl } from "@/lib/video-embed";
import { YoutubeEmbed } from "@/components/ui/YoutubeEmbed";

export interface AccordionImageGalleryProps {
  readonly images: readonly string[];
  readonly locale: Locale;
  readonly title: string;
  readonly eyebrow?: string;
  readonly subtitle?: string;
  readonly activeIndex?: number;
  readonly onActiveChange?: (index: number) => void;
  readonly variant?: "dark" | "cream";
  readonly showCaption?: boolean;
  readonly autoplay?: boolean;
  readonly className?: string;
  /** Promo video as the last slide (no separate gallery tab). */
  readonly videoUrl?: string | null;
  /** Optional phone-only promo video. If empty, mobile shows images instead of the desktop video. */
  readonly mobileVideoUrl?: string | null;
}

const AUTOPLAY_MS = 5200;
const SWIPE_PX = 48;

type Slide =
  | { readonly kind: "image"; readonly src: string }
  | { readonly kind: "video"; readonly url: string };

function cleanUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  const trimmed = String(url).trim();
  return trimmed === "" ? null : trimmed;
}

function wrapIndex(index: number, count: number): number {
  if (count <= 0) return 0;
  return ((index % count) + count) % count;
}

function previewIndices(active: number, count: number): number[] {
  if (count <= 1) return [];
  if (count === 2) return [wrapIndex(active + 1, count)];
  return [wrapIndex(active + 1, count), wrapIndex(active + 2, count)];
}

function VideoStage({
  url,
  title,
}: {
  readonly url: string;
  readonly title: string;
}): React.ReactElement {
  if (isYoutubeUrl(url)) {
    return <YoutubeEmbed videoUrl={url} title={title} className="h-full w-full" />;
  }
  return (
    <video
      src={url}
      className="h-full w-full object-cover"
      controls
      playsInline
      preload="metadata"
      title={title}
    />
  );
}

function Chevron({
  direction,
}: {
  readonly direction: "prev" | "next";
}): React.ReactElement {
  return (
    <svg
      viewBox="0 0 24 24"
      className={cn("h-5 w-5", direction === "next" && "rotate-180")}
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      aria-hidden
    >
      <path d="M15 5 8 12l7 7" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function AccordionImageGallery({
  images,
  locale,
  title,
  eyebrow,
  subtitle,
  activeIndex: controlledIndex,
  onActiveChange,
  variant = "dark",
  showCaption = true,
  autoplay = true,
  className,
  videoUrl,
  mobileVideoUrl,
}: AccordionImageGalleryProps): React.ReactElement | null {
  const ar = locale === "ar";
  const reduceMotion = useReducedMotion();
  const isCream = variant === "cream";

  const slidesImages = useMemo(
    () =>
      images
        .map((src) => normalizeStorageImageUrl(src))
        .filter((src) => Boolean(src)),
    [images],
  );

  const safeVideo = cleanUrl(videoUrl);
  const safeMobileVideo = cleanUrl(mobileVideoUrl);
  const imageCount = slidesImages.length;

  const desktopSlides = useMemo<Slide[]>(() => {
    const list: Slide[] = slidesImages.map((src) => ({ kind: "image", src }));
    if (safeVideo) list.push({ kind: "video", url: safeVideo });
    return list;
  }, [slidesImages, safeVideo]);

  const mobileSlides = useMemo<Slide[]>(() => {
    const list: Slide[] = slidesImages.map((src) => ({ kind: "image", src }));
    if (safeMobileVideo) list.push({ kind: "video", url: safeMobileVideo });
    return list;
  }, [slidesImages, safeMobileVideo]);

  const desktopCount = desktopSlides.length;
  const mobileCount = mobileSlides.length;

  const [internalIndex, setInternalIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [lightbox, setLightbox] = useState(false);
  const [viewportCount, setViewportCount] = useState(desktopCount);
  const rootRef = useRef<HTMLDivElement>(null);
  const swipeX = useRef<number | null>(null);
  const swiped = useRef(false);

  const isControlled = controlledIndex !== undefined;
  const rawIndex = isControlled ? controlledIndex : internalIndex;
  const slideSpan = Math.max(desktopCount, mobileCount, 1);
  const activeIndex = wrapIndex(rawIndex, slideSpan);

  const setActive = useCallback(
    (index: number) => {
      const next = wrapIndex(index, slideSpan);
      if (!isControlled) setInternalIndex(next);
      onActiveChange?.(next);
    },
    [isControlled, onActiveChange, slideSpan],
  );

  const goTo = useCallback(
    (index: number) => {
      setActive(index);
    },
    [setActive],
  );

  const goNext = useCallback(() => {
    setActive(activeIndex + 1);
  }, [activeIndex, setActive]);

  const goPrev = useCallback(() => {
    setActive(activeIndex - 1);
  }, [activeIndex, setActive]);

  const stepImages = useCallback(
    (delta: number) => {
      if (imageCount <= 0) return;
      const current = activeIndex < imageCount ? activeIndex : 0;
      setActive(wrapIndex(current + delta, imageCount));
    },
    [activeIndex, imageCount, setActive],
  );

  useEffect(() => {
    const mq = window.matchMedia("(max-width: 639px)");
    const sync = () => {
      setViewportCount(mq.matches ? mobileCount : desktopCount);
    };
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, [desktopCount, mobileCount]);

  useEffect(() => {
    if (slideSpan > 0 && rawIndex >= slideSpan) setActive(0);
  }, [rawIndex, setActive, slideSpan]);

  const desktopActive = desktopSlides[Math.min(activeIndex, Math.max(desktopCount - 1, 0))];
  const mobileActive = mobileSlides[Math.min(activeIndex, Math.max(mobileCount - 1, 0))];
  const viewingVideo =
    (viewportCount === mobileCount && mobileActive?.kind === "video") ||
    (viewportCount === desktopCount && desktopActive?.kind === "video");

  useEffect(() => {
    if (reduceMotion || paused || lightbox || !autoplay || viewportCount <= 1 || viewingVideo) {
      return;
    }
    const timer = window.setInterval(() => {
      setActive(wrapIndex(activeIndex + 1, viewportCount));
    }, AUTOPLAY_MS);
    return () => window.clearInterval(timer);
  }, [
    activeIndex,
    autoplay,
    lightbox,
    paused,
    reduceMotion,
    setActive,
    viewingVideo,
    viewportCount,
  ]);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    root.querySelectorAll<HTMLElement>("[data-gallery-film]").forEach((strip) => {
      if (strip.offsetParent === null) return;
      const thumb = strip.querySelector<HTMLElement>('[aria-current="true"]');
      thumb?.scrollIntoView({
        behavior: reduceMotion ? "auto" : "smooth",
        block: "nearest",
        inline: "center",
      });
    });
  }, [activeIndex, reduceMotion, viewportCount]);

  useEffect(() => {
    if (!lightbox) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setLightbox(false);
      if (event.key === "ArrowRight") {
        if (ar) stepImages(-1);
        else stepImages(1);
      }
      if (event.key === "ArrowLeft") {
        if (ar) stepImages(1);
        else stepImages(-1);
      }
    };
    window.addEventListener("keydown", onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = previous;
    };
  }, [ar, lightbox, stepImages]);

  const labels = {
    image: ar ? "صورة" : "Image",
    video: ar ? "فيديو" : "Video",
    of: ar ? "من" : "of",
    prev: ar ? "السابقة" : "Previous",
    next: ar ? "التالية" : "Next",
    expand: ar ? "تكبير الصورة" : "Enlarge image",
    close: ar ? "إغلاق" : "Close",
    photos: ar ? "صور" : "photos",
    all: ar ? "كل الصور" : "All photos",
    more: ar ? "المزيد" : "More",
  };

  const onPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    swipeX.current = event.clientX;
    swiped.current = false;
  };

  const onPointerUp = (event: ReactPointerEvent<HTMLDivElement>, count: number) => {
    if (swipeX.current == null || count <= 1) {
      swipeX.current = null;
      return;
    }
    const delta = event.clientX - swipeX.current;
    swipeX.current = null;
    if (Math.abs(delta) < SWIPE_PX) return;
    swiped.current = true;
    const forward = ar ? delta > 0 : delta < 0;
    if (forward) goNext();
    else goPrev();
  };

  if (desktopCount === 0 && mobileCount === 0) return null;

  const shell = cn(
    "relative overflow-hidden rounded-[1.35rem]",
    isCream
      ? "bg-[#f7efe8] shadow-[0_18px_50px_rgba(80,40,20,0.12)]"
      : "border border-white/10 bg-[#070712] shadow-[0_24px_70px_rgba(0,0,0,0.45)]",
  );

  if (imageCount === 0 && (safeVideo || safeMobileVideo)) {
    return (
      <div className={cn(shell, className)}>
        <div className="relative aspect-[16/10] w-full min-h-[220px] sm:min-h-[320px]">
          <div className="absolute inset-0 bg-black sm:hidden">
            {safeMobileVideo ? <VideoStage url={safeMobileVideo} title={title} /> : null}
          </div>
          <div className="absolute inset-0 hidden bg-black sm:block">
            {safeVideo ? <VideoStage url={safeVideo} title={title} /> : null}
          </div>
        </div>
      </div>
    );
  }

  const openLightbox = () => {
    if (swiped.current) {
      swiped.current = false;
      return;
    }
    const slide =
      viewportCount === mobileCount
        ? mobileSlides[Math.min(activeIndex, mobileCount - 1)]
        : desktopSlides[Math.min(activeIndex, desktopCount - 1)];
    if (slide?.kind === "image") setLightbox(true);
  };

  const openAllPhotos = () => {
    if (activeIndex >= imageCount) setActive(0);
    setLightbox(true);
  };

  const renderStageMedia = (slide: Slide | undefined, priority: boolean) => {
    if (!slide) return null;
    if (slide.kind === "video") {
      return (
        <div className="absolute inset-0 bg-black">
          <VideoStage url={slide.url} title={title} />
        </div>
      );
    }
    return (
      <Image
        src={slide.src}
        alt={title}
        fill
        priority={priority}
        className="object-cover"
        sizes="(max-width: 640px) 100vw, (max-width: 1024px) 70vw, 640px"
        unoptimized={useUnoptimizedImage(slide.src)}
        draggable={false}
      />
    );
  };

  const counterLabel = (index: number, count: number, slide: Slide | undefined) => {
    const current = Math.min(index, count - 1) + 1;
    const kind = slide?.kind === "video" ? labels.video : labels.image;
    return `${kind} ${current} ${labels.of} ${count}`;
  };

  const filmstrip = (slides: Slide[], visible: boolean) => {
    if (slides.length <= 1) return null;
    return (
      <div className={cn(visible ? "block" : "hidden", "px-2.5 pb-2.5 pt-2 sm:px-3 sm:pb-3")}>
        <div className="mb-2 flex items-center justify-between gap-3 px-0.5">
          <p
            className={cn(
              "text-[11px] font-medium tracking-wide",
              isCream ? "text-slate-500" : "text-slate-400",
            )}
          >
            <span dir="ltr">
              {Math.min(activeIndex, slides.length - 1) + 1} / {slides.length}
            </span>
            <span className="mx-2 opacity-30">·</span>
            {slides.length} {labels.photos}
          </p>
          {slides.some((slide) => slide.kind === "image") ? (
            <button
              type="button"
              onClick={openAllPhotos}
              className={cn(
                "rounded-full px-2.5 py-1 text-[11px] font-semibold transition",
                isCream
                  ? "bg-white text-slate-700 shadow-sm hover:bg-white/80"
                  : "border border-white/10 bg-white/5 text-slate-200 hover:border-cyan-400/40 hover:text-white",
              )}
            >
              {labels.all}
            </button>
          ) : null}
        </div>
        <div
          data-gallery-film=""
          className="flex gap-2 overflow-x-auto pb-1 scroll-smooth [scrollbar-width:thin] [&::-webkit-scrollbar]:h-1.5 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-white/20"
          role="list"
          aria-label={title}
        >
          {slides.map((slide, index) => {
            const selected = index === Math.min(activeIndex, slides.length - 1);
            return (
              <button
                key={`${slide.kind}-${slide.kind === "image" ? slide.src : slide.url}-${index}`}
                type="button"
                role="listitem"
                onClick={() => goTo(index)}
                aria-label={
                  slide.kind === "video"
                    ? labels.video
                    : `${labels.image} ${index + 1} ${labels.of} ${slides.length}`
                }
                aria-current={selected ? "true" : undefined}
                className={cn(
                  "relative h-[4.6rem] w-[6.1rem] shrink-0 overflow-hidden rounded-xl border transition duration-300 sm:h-20 sm:w-[6.6rem]",
                  selected
                    ? "border-cyan-300/90 opacity-100 shadow-[0_0_0_2px_rgba(34,211,238,0.35)]"
                    : isCream
                      ? "border-black/5 opacity-70 hover:opacity-100"
                      : "border-white/10 opacity-60 hover:opacity-100",
                )}
              >
                {slide.kind === "image" ? (
                  <Image
                    src={slide.src}
                    alt=""
                    fill
                    className="object-cover"
                    sizes="96px"
                    unoptimized={useUnoptimizedImage(slide.src)}
                    draggable={false}
                  />
                ) : (
                  <span className="absolute inset-0 flex flex-col items-center justify-center gap-0.5 bg-gradient-to-br from-violet-700 to-slate-950 text-white">
                    <span className="text-sm" aria-hidden>
                      ▶
                    </span>
                    <span className="text-[10px] font-semibold">{labels.video}</span>
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>
    );
  };

  const navButtons = (count: number) =>
    count > 1 ? (
      <>
        <button
          type="button"
          onClick={goPrev}
          onPointerDown={(event) => event.stopPropagation()}
          onPointerUp={(event) => event.stopPropagation()}
          className="absolute start-3 top-1/2 z-20 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-white/20 bg-black/45 text-white shadow-lg backdrop-blur-md transition hover:bg-black/70 sm:h-11 sm:w-11"
          aria-label={labels.prev}
        >
          <span className="rtl:rotate-180">
            <Chevron direction="prev" />
          </span>
        </button>
        <button
          type="button"
          onClick={goNext}
          onPointerDown={(event) => event.stopPropagation()}
          onPointerUp={(event) => event.stopPropagation()}
          className="absolute end-3 top-1/2 z-20 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-white/20 bg-black/45 text-white shadow-lg backdrop-blur-md transition hover:bg-black/70 sm:h-11 sm:w-11"
          aria-label={labels.next}
        >
          <span className="rtl:rotate-180">
            <Chevron direction="next" />
          </span>
        </button>
      </>
    ) : null;

  const desktopPreviews = previewIndices(
    Math.min(activeIndex, Math.max(desktopCount - 1, 0)),
    desktopCount,
  );
  const desktopSafeIndex = Math.min(activeIndex, Math.max(desktopCount - 1, 0));
  const mobileSafeIndex = Math.min(activeIndex, Math.max(mobileCount - 1, 0));
  const remainingBeyondPreview = Math.max(desktopCount - 3, 0);
  const lightboxSrc =
    slidesImages[Math.min(activeIndex, Math.max(imageCount - 1, 0))] ?? slidesImages[0] ?? "";

  return (
    <div
      ref={rootRef}
      className={cn("w-full", className)}
      dir={ar ? "rtl" : "ltr"}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      {/* Mobile stage */}
      <div className={cn(shell, "sm:hidden")}>
        <div
          className="relative aspect-[4/3] min-h-[220px] w-full touch-pan-y"
          onPointerDown={onPointerDown}
          onPointerUp={(event) => onPointerUp(event, mobileCount)}
          onPointerCancel={() => {
            swipeX.current = null;
          }}
        >
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={`m-${mobileSafeIndex}-${mobileActive?.kind}`}
              className="absolute inset-0"
              initial={reduceMotion ? false : { opacity: 0.35 }}
              animate={{ opacity: 1 }}
              exit={reduceMotion ? undefined : { opacity: 0 }}
              transition={{ duration: 0.28 }}
            >
              {mobileActive?.kind === "image" ? (
                <button
                  type="button"
                  className="absolute inset-0 cursor-zoom-in"
                  onClick={openLightbox}
                  aria-label={labels.expand}
                >
                  {renderStageMedia(mobileActive, mobileSafeIndex === 0)}
                </button>
              ) : (
                renderStageMedia(mobileActive, false)
              )}
            </motion.div>
          </AnimatePresence>
          <div
            className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-black/10"
            aria-hidden
          />
          {navButtons(mobileCount)}
          <div className="absolute bottom-3 start-3 z-20 rounded-full border border-white/15 bg-black/50 px-2.5 py-1 text-[11px] font-semibold text-white backdrop-blur-md">
            {counterLabel(mobileSafeIndex, mobileCount, mobileActive)}
          </div>
          {mobileActive?.kind === "image" ? (
              <button
                type="button"
                onClick={() => setLightbox(true)}
                onPointerDown={(event) => event.stopPropagation()}
                onPointerUp={(event) => event.stopPropagation()}
                className="absolute bottom-3 end-3 z-20 rounded-full border border-white/15 bg-black/50 px-2.5 py-1 text-[11px] font-semibold text-white backdrop-blur-md"
              >
              {labels.expand}
            </button>
          ) : null}
        </div>
        {filmstrip(mobileSlides, true)}
      </div>

      {/* Desktop stage: hero + side previews */}
      <div className={cn(shell, "hidden sm:block")}>
        <div
          className={cn(
            "grid gap-2 p-2.5",
            desktopCount > 1
              ? "grid-cols-[minmax(0,1fr)_minmax(132px,28%)]"
              : "grid-cols-1",
          )}
        >
          <div
            className="relative h-[min(46vw,400px)] min-h-[260px] overflow-hidden rounded-[1.05rem] touch-pan-y lg:h-[420px]"
            onPointerDown={onPointerDown}
            onPointerUp={(event) => onPointerUp(event, desktopCount)}
            onPointerCancel={() => {
              swipeX.current = null;
            }}
          >
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={`d-${desktopSafeIndex}-${desktopActive?.kind}`}
                className="absolute inset-0"
                initial={reduceMotion ? false : { opacity: 0.2, scale: 1.02 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={reduceMotion ? undefined : { opacity: 0 }}
                transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
              >
                {desktopActive?.kind === "image" ? (
                  <button
                    type="button"
                    className="absolute inset-0 cursor-zoom-in"
                    onClick={openLightbox}
                    aria-label={labels.expand}
                  >
                    {renderStageMedia(desktopActive, desktopSafeIndex === 0)}
                  </button>
                ) : (
                  renderStageMedia(desktopActive, false)
                )}
              </motion.div>
            </AnimatePresence>
            <div
              className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-black/5"
              aria-hidden
            />
            {navButtons(desktopCount)}
            <div className="absolute bottom-3 start-3 z-20 flex items-center gap-2">
              <span className="rounded-full border border-white/15 bg-black/50 px-3 py-1 text-xs font-semibold text-white backdrop-blur-md">
                {counterLabel(desktopSafeIndex, desktopCount, desktopActive)}
              </span>
            </div>
            {desktopActive?.kind === "image" ? (
              <button
                type="button"
                onClick={() => setLightbox(true)}
                onPointerDown={(event) => event.stopPropagation()}
                onPointerUp={(event) => event.stopPropagation()}
                className="absolute bottom-3 end-3 z-20 rounded-full border border-white/15 bg-black/50 px-3 py-1 text-xs font-semibold text-white backdrop-blur-md transition hover:bg-black/70"
              >
                {labels.expand}
              </button>
            ) : null}
          </div>

          {desktopCount > 1 ? (
            <div
              className={cn(
                "grid min-h-0 gap-2",
                desktopPreviews.length > 1 ? "grid-rows-2" : "grid-rows-1",
              )}
            >
              {desktopPreviews.map((previewIndex, slot) => {
                const slide = desktopSlides[previewIndex];
                const showMore = slot === 1 && remainingBeyondPreview > 0;
                return (
                  <button
                    key={`preview-${previewIndex}-${slot}`}
                    type="button"
                    onClick={() => {
                      if (showMore) {
                        goTo(previewIndex);
                        if (slide?.kind === "image") setLightbox(true);
                        return;
                      }
                      goTo(previewIndex);
                    }}
                    className="group relative min-h-0 overflow-hidden rounded-[1.05rem] border border-white/10"
                    aria-label={
                      showMore
                        ? `${labels.more} ${remainingBeyondPreview}`
                        : slide?.kind === "video"
                          ? labels.video
                          : `${labels.image} ${previewIndex + 1}`
                    }
                  >
                    {slide?.kind === "image" ? (
                      <Image
                        src={slide.src}
                        alt=""
                        fill
                        className="object-cover transition duration-500 group-hover:scale-105"
                        sizes="220px"
                        unoptimized={useUnoptimizedImage(slide.src)}
                        draggable={false}
                      />
                    ) : (
                      <span className="absolute inset-0 flex flex-col items-center justify-center gap-1 bg-gradient-to-br from-violet-800 to-slate-950 text-white">
                        <span className="text-2xl" aria-hidden>
                          ▶
                        </span>
                        <span className="text-xs font-semibold">{labels.video}</span>
                      </span>
                    )}
                    <span
                      className={cn(
                        "absolute inset-0 transition",
                        showMore ? "bg-black/45" : "bg-black/15 group-hover:bg-black/5",
                      )}
                      aria-hidden
                    />
                    {showMore ? (
                      <span className="absolute inset-0 flex flex-col items-center justify-center text-white">
                        <span className="text-2xl font-bold leading-none">
                          +{remainingBeyondPreview}
                        </span>
                        <span className="mt-1 text-xs font-medium text-white/85">
                          {labels.photos}
                        </span>
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </div>
          ) : null}
        </div>
        {filmstrip(desktopSlides, true)}
      </div>

      {showCaption ? (
        <div
          className={cn(
            "mt-4 min-h-[4.5rem]",
            isCream ? "text-slate-800" : "text-white",
          )}
        >
          {eyebrow ? (
            <p
              className={cn(
                "text-[10px] font-semibold uppercase tracking-[0.22em]",
                isCream ? "text-amber-700/80" : "text-cyan-400/90",
              )}
            >
              {eyebrow}
            </p>
          ) : null}
          <h3 className="mt-1 font-serif text-2xl font-semibold tracking-tight sm:text-3xl">
            {title}
          </h3>
          {subtitle ? (
            <p className={cn("mt-1 text-sm", isCream ? "text-slate-600" : "text-slate-400")}>
              {subtitle}
            </p>
          ) : null}
        </div>
      ) : null}

      <AnimatePresence>
        {lightbox && lightboxSrc ? (
          <motion.div
            className="fixed inset-0 z-[100] flex flex-col bg-[#020617]/96 backdrop-blur-xl"
            role="dialog"
            aria-modal="true"
            aria-label={labels.expand}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <div className="flex items-center justify-between gap-3 px-4 py-3 sm:px-6">
              <p className="min-w-0 truncate text-sm font-medium text-slate-200">
                {title}
                <span className="ms-2 text-slate-500" dir="ltr">
                  {Math.min(activeIndex, imageCount - 1) + 1} / {imageCount}
                </span>
              </p>
              <button
                type="button"
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-white/20 bg-white/10 text-2xl text-white transition hover:bg-white/20"
                onClick={() => setLightbox(false)}
                aria-label={labels.close}
              >
                ×
              </button>
            </div>

            <div
              className="relative flex min-h-0 flex-1 items-center justify-center px-3 sm:px-16"
              onPointerDown={onPointerDown}
              onPointerUp={(event) => {
                if (swipeX.current == null || imageCount <= 1) {
                  swipeX.current = null;
                  return;
                }
                const delta = event.clientX - swipeX.current;
                swipeX.current = null;
                if (Math.abs(delta) < SWIPE_PX) return;
                const forward = ar ? delta > 0 : delta < 0;
                stepImages(forward ? 1 : -1);
              }}
            >
              {imageCount > 1 ? (
                <>
                  <button
                    type="button"
                    onClick={() => stepImages(-1)}
                    onPointerDown={(event) => event.stopPropagation()}
                    onPointerUp={(event) => event.stopPropagation()}
                    className="absolute start-2 z-[101] flex h-12 w-12 items-center justify-center rounded-full border border-white/20 bg-black/55 text-white sm:start-4"
                    aria-label={labels.prev}
                  >
                    <span className="rtl:rotate-180">
                      <Chevron direction="prev" />
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => stepImages(1)}
                    onPointerDown={(event) => event.stopPropagation()}
                    onPointerUp={(event) => event.stopPropagation()}
                    className="absolute end-2 z-[101] flex h-12 w-12 items-center justify-center rounded-full border border-white/20 bg-black/55 text-white sm:end-4"
                    aria-label={labels.next}
                  >
                    <span className="rtl:rotate-180">
                      <Chevron direction="next" />
                    </span>
                  </button>
                </>
              ) : null}

              <AnimatePresence mode="wait">
                <motion.div
                  key={lightboxSrc}
                  className="relative max-h-[min(76vh,860px)] w-full max-w-6xl overflow-hidden rounded-2xl border border-white/10 bg-black/40"
                  initial={reduceMotion ? false : { opacity: 0.4, scale: 0.98 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={reduceMotion ? undefined : { opacity: 0 }}
                  transition={{ duration: 0.28 }}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={lightboxSrc}
                    alt={title}
                    className="mx-auto max-h-[min(76vh,860px)] w-full object-contain"
                    draggable={false}
                  />
                </motion.div>
              </AnimatePresence>
            </div>

            {imageCount > 1 ? (
              <div className="flex gap-2 overflow-x-auto px-4 py-4 sm:gap-2.5 sm:px-6">
                {slidesImages.map((src, index) => (
                  <button
                    key={`lb-${src}-${index}`}
                    type="button"
                    onClick={() => goTo(index)}
                    className={cn(
                      "relative h-14 w-20 shrink-0 overflow-hidden rounded-lg border transition sm:h-16 sm:w-24",
                      Math.min(activeIndex, imageCount - 1) === index
                        ? "border-cyan-300 ring-2 ring-cyan-400/40"
                        : "border-white/15 opacity-60 hover:opacity-100",
                    )}
                    aria-label={`${labels.image} ${index + 1}`}
                  >
                    <Image
                      src={src}
                      alt=""
                      fill
                      className="object-cover"
                      sizes="96px"
                      unoptimized={useUnoptimizedImage(src)}
                      draggable={false}
                    />
                  </button>
                ))}
              </div>
            ) : null}
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}
