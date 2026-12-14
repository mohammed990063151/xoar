"use client";

import { useParams } from "next/navigation";
import { useEffect, useId, useRef } from "react";
import { BrandCross } from "@/components/brand/BrandCross";
import { XoraLogo } from "@/components/brand/XoraLogo";
import { HomeSectionHeader } from "@/components/home/HomeSectionHeader";
import { revealDelay, useHomeReveal } from "@/components/home/useHomeReveal";
import type { Dictionary } from "@/lib/dictionary";
import { homeSection, siteContainer } from "@/lib/layout";
import { cn } from "@/lib/cn";

interface AchievementsProps {
  readonly data: Dictionary["achievements"];
}

interface AchievementFigure {
  readonly key: "clients" | "events" | "cities" | "years";
  readonly value: number;
  readonly suffix: string;
  readonly label: string;
}

/* Dividers only between figures: 2x2 up to tablets, one row of four from lg. */
const CELL_LINES = [
  "",
  "border-s ps-5 sm:ps-8",
  "border-t pt-7 lg:border-s lg:border-t-0 lg:ps-8 lg:pt-0",
  "border-s border-t ps-5 pt-7 sm:ps-8 lg:border-t-0 lg:pt-0",
] as const;

const COUNT_MS = 1400;

/**
 * Counts up from 0 the first time the number scrolls into view. The server renders the
 * final value, so without JS, with reduced motion, or when it is already on screen at
 * load, the real number simply stays. Only the text node changes — no re-renders.
 */
function CountUp({ value }: { readonly value: number }): React.ReactElement {
  const ref = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const el = ref.current;
    const text = el?.firstChild;
    if (!el || !text || typeof IntersectionObserver === "undefined") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const box = el.getBoundingClientRect();
    if (box.top < window.innerHeight && box.bottom > 0) return;

    const final = String(value);
    text.nodeValue = "0";
    let frame = 0;
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        observer.disconnect();
        const start = performance.now();
        const step = (now: number): void => {
          const t = Math.min(1, (now - start) / COUNT_MS);
          text.nodeValue = String(Math.round(value * (1 - (1 - t) ** 3)));
          if (t < 1) frame = requestAnimationFrame(step);
        };
        frame = requestAnimationFrame(step);
      },
      { threshold: 0.6 },
    );
    observer.observe(el);

    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      text.nodeValue = final;
    };
  }, [value]);

  // Reserve the final width so the suffix does not slide while counting.
  return (
    <span ref={ref} className="inline-block text-right" style={{ minWidth: `${String(value).length}ch` }}>
      {value}
    </span>
  );
}

export function Achievements({ data }: AchievementsProps): React.ReactElement {
  const params = useParams();
  const ar = params?.locale !== "en";
  const titleId = useId();
  const revealRef = useHomeReveal<HTMLElement>();
  const title = data.title?.trim() ?? "";
  const vision = data.vision?.trim() ?? "";

  const figures: AchievementFigure[] = [
    { key: "clients", value: Number(data.clientsValue) || 150, suffix: data.clientsSuffix || "+", label: data.clients },
    { key: "events", value: Number(data.eventsValue) || 350, suffix: data.eventsSuffix || "+", label: data.events },
    { key: "cities", value: Number(data.citiesValue) || 20, suffix: data.citiesSuffix || "+", label: data.cities },
    { key: "years", value: Number(data.yearsValue) || 10, suffix: data.yearsSuffix || "+", label: data.years },
  ];

  return (
    <section
      ref={revealRef}
      data-reveal
      data-home-section="achievements"
      className={homeSection}
      aria-labelledby={titleId}
    >
      <div className={siteContainer}>
        {title ? (
          <HomeSectionHeader title={title} titleId={titleId} className="mb-8 sm:mb-10" />
        ) : (
          <h2 id={titleId} className="sr-only">
            {ar ? "إنجازاتنا بالأرقام" : "Our achievements in numbers"}
          </h2>
        )}

        {/* One bold purple block: the numbers are the visual. */}
        <div
          className="reveal relative isolate overflow-hidden rounded-[1.75rem] rounded-se-[5rem] bg-brand-purple px-6 py-10 sm:rounded-se-[7rem] sm:px-10 sm:py-14 lg:px-14"
          style={revealDelay(1)}
        >
          {/* Logo X cropped by the corner. From lg the figures leave it its own space at the end. */}
          <BrandCross
            variant="outline"
            tone="teal"
            className="pointer-events-none absolute -bottom-14 -end-14 -z-10 h-40 w-40 opacity-30 sm:h-52 sm:w-52 lg:-bottom-24 lg:-end-24 lg:h-72 lg:w-72 lg:opacity-90"
          />
          <ul className="grid grid-cols-2 lg:grid-cols-4 lg:pe-36">
            {figures.map((figure, i) => (
              <li key={figure.key} className={cn("min-w-0 border-snow/20 pe-4 sm:pe-6", CELL_LINES[i])}>
                <p className="text-[2.5rem] font-extrabold leading-none tracking-tight text-snow tabular-nums sm:text-[3.25rem] lg:text-[clamp(2.75rem,4.6vw,4rem)]">
                  <span className="sr-only">
                    {figure.value}
                    {figure.suffix}
                  </span>
                  <span dir="ltr" aria-hidden>
                    <CountUp value={figure.value} />
                    <span className="text-brand-teal">{figure.suffix}</span>
                  </span>
                </p>
                <p className="mt-3 text-sm font-semibold text-snow/85 sm:text-base">{figure.label}</p>
              </li>
            ))}
          </ul>
        </div>

        {vision ? (
          <div className="reveal mt-8 flex flex-wrap items-center gap-x-5 gap-y-3 sm:mt-10" style={revealDelay(2)}>
            <span role="img" aria-label={ar ? "اكزورا" : "Xora"} className="shrink-0">
              <XoraLogo size="md" />
            </span>
            <p className="text-lg font-semibold leading-relaxed text-slate-300">{vision}</p>
          </div>
        ) : null}
      </div>
    </section>
  );
}
