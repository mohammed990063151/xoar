"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { HomeSectionHeader, homeFocusRing } from "@/components/home/HomeSectionHeader";
import { revealDelay, useHomeReveal } from "@/components/home/useHomeReveal";
import { MediaImage } from "@/components/ui/MediaImage";
import { normalizeStorageImageUrl } from "@/lib/image-url";
import type { Locale } from "@/lib/i18n";
import { cn } from "@/lib/cn";
import { homeSection, siteContainer } from "@/lib/layout";

export interface HeroGalleryCopy {
  readonly eyebrow: string;
  readonly title: string;
  readonly subtitle: string;
}

interface HeroImageGalleryProps {
  readonly locale: Locale;
  readonly images: readonly string[];
  readonly copy: HeroGalleryCopy;
}

const MAX_TILES = 7;
const TITLE_ID = "home-gallery-title";

export function HeroImageGallery({
  locale,
  images,
  copy,
}: HeroImageGalleryProps): React.ReactElement | null {
  void copy;
  const ar = locale === "ar";
  const photos = useMemo(
    () => images.map((src) => normalizeStorageImageUrl(src)).filter(Boolean),
    [images],
  );
  const count = photos.length;
  const [openIndex, setOpenIndex] = useState<number | null>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const openerRef = useRef<HTMLElement | null>(null);
  const revealRef = useHomeReveal<HTMLElement>();

  const go = useCallback(
    (delta: number) => {
      setOpenIndex((i) => (i === null || count === 0 ? i : (i + delta + count) % count));
    },
    [count],
  );

  const close = useCallback(() => {
    setOpenIndex(null);
    openerRef.current?.focus();
  }, []);

  const isOpen = openIndex !== null;

  useEffect(() => {
    if (!isOpen) return;
    closeRef.current?.focus();
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (event: KeyboardEvent): void => {
      if (event.key === "Escape") close();
      // Arrow keys follow reading direction: in Arabic, left means "next".
      if (event.key === "ArrowLeft") go(ar ? 1 : -1);
      if (event.key === "ArrowRight") go(ar ? -1 : 1);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = previousOverflow;
    };
  }, [isOpen, ar, go, close]);

  if (count === 0) return null;

  const tiles = photos.slice(0, MAX_TILES);
  const hiddenCount = count - tiles.length;
  const labels = {
    open: (n: number) => (ar ? `عرض الصورة ${n} من ${count}` : `View photo ${n} of ${count}`),
    more: ar ? `عرض ${hiddenCount} صور أخرى` : `View ${hiddenCount} more photos`,
    close: ar ? "إغلاق" : "Close",
    prev: ar ? "الصورة السابقة" : "Previous photo",
    next: ar ? "الصورة التالية" : "Next photo",
    dialog: copy.title || (ar ? "معرض الصور" : "Photo gallery"),
  };

  const openAt = (index: number, opener: HTMLElement): void => {
    openerRef.current = opener;
    setOpenIndex(index);
  };

  return (
    <section ref={revealRef} data-reveal data-home-section="gallery" aria-labelledby={TITLE_ID} className={homeSection}>
      <div className={siteContainer}>
        <HomeSectionHeader
          titleId={TITLE_ID}
          title={ar ? "صور" : "Photos"}
        />

        <ul
          role="list"
          className="mt-8 grid auto-rows-[9rem] grid-cols-2 gap-2 sm:mt-10 sm:auto-rows-[11rem] sm:gap-3 lg:auto-rows-[13rem] lg:grid-cols-4"
        >
          {tiles.map((src, index) => {
            const isMoreTile = index === tiles.length - 1 && hiddenCount > 0;
            return (
              <li
                key={`${src}-${index}`}
                className={cn("reveal min-w-0", index === 0 && "col-span-2 row-span-2")}
                style={revealDelay(index + 1)}
              >
                <button
                  type="button"
                  onClick={(event) => openAt(index, event.currentTarget)}
                  aria-label={isMoreTile ? labels.more : labels.open(index + 1)}
                  className={cn(
                    "home-shot group relative block h-full w-full overflow-hidden rounded-2xl bg-white/[0.04]",
                    index === 0 && "rounded-se-[4rem]",
                    homeFocusRing,
                  )}
                >
                  <span className="absolute inset-0" data-scroll-shift>
                    <MediaImage
                      src={src}
                      alt=""
                      fill
                      sizes={index === 0 ? "(min-width: 1024px) 50vw, 100vw" : "(min-width: 1024px) 25vw, 50vw"}
                      showLoader={false}
                      className="object-cover transition-transform duration-500 ease-out motion-safe:group-hover:scale-[1.04]"
                    />
                  </span>
                  {isMoreTile ? (
                    <span className="on-media absolute inset-0 flex items-center justify-center bg-brand-purple/80 text-2xl font-extrabold text-snow">
                      +{hiddenCount}
                    </span>
                  ) : null}
                </button>
              </li>
            );
          })}
        </ul>
      </div>

      {openIndex !== null ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={labels.dialog}
          className="on-media fixed inset-0 z-[100] flex items-center justify-center bg-black/90 p-4 sm:p-10"
          onClick={close}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={photos[openIndex]}
            alt=""
            className="max-h-[82vh] max-w-full rounded-2xl object-contain"
            onClick={(event) => event.stopPropagation()}
          />

          <div
            className="absolute inset-x-0 bottom-0 flex items-center justify-center gap-3 p-5"
            onClick={(event) => event.stopPropagation()}
          >
            {count > 1 ? (
              <button
                type="button"
                onClick={() => go(-1)}
                aria-label={labels.prev}
                className={cn("flex h-11 w-11 items-center justify-center rounded-full bg-snow/10 text-xl text-snow hover:bg-snow/20", homeFocusRing)}
              >
                <span className="inline-block rtl:-scale-x-100" aria-hidden>‹</span>
              </button>
            ) : null}
            <span className="min-w-16 text-center text-sm font-bold text-snow tabular-nums" dir="ltr">
              {openIndex + 1} / {count}
            </span>
            {count > 1 ? (
              <button
                type="button"
                onClick={() => go(1)}
                aria-label={labels.next}
                className={cn("flex h-11 w-11 items-center justify-center rounded-full bg-snow/10 text-xl text-snow hover:bg-snow/20", homeFocusRing)}
              >
                <span className="inline-block rtl:-scale-x-100" aria-hidden>›</span>
              </button>
            ) : null}
          </div>

          <button
            ref={closeRef}
            type="button"
            onClick={close}
            aria-label={labels.close}
            className={cn(
              "absolute end-4 top-4 flex h-11 w-11 items-center justify-center rounded-full bg-brand-purple text-2xl text-snow",
              homeFocusRing,
            )}
          >
            ×
          </button>
        </div>
      ) : null}
    </section>
  );
}
