"use client";

import { useState } from "react";
import { HomeSectionHeader } from "@/components/home/HomeSectionHeader";
import { revealDelay, useHomeReveal } from "@/components/home/useHomeReveal";
import { MediaImage } from "@/components/ui/MediaImage";
import type { HomePartner, PartnersSectionCopy } from "@/lib/home-content";
import type { Locale } from "@/lib/i18n";
import { homeSection, siteContainer } from "@/lib/layout";
import { cn } from "@/lib/cn";

interface PartnersMarqueeProps {
  readonly locale: Locale;
  readonly section: PartnersSectionCopy;
  readonly partners: readonly HomePartner[];
}

const TITLE_ID = "home-partners-title";

/* ─── Logo wall layout ──────────────────────────────────────────────────── */

interface WallBreakpoint {
  /** Column counts this breakpoint may use, widest first. */
  readonly options: readonly number[];
  /** Literal class names indexed by column count / span (Tailwind only picks up literal strings). */
  readonly cols: readonly string[];
  readonly span: readonly string[];
}

// Phones: 2 columns. Tablets: 3–4. Desktop: 3–5, depending on how many partners there are.
const WALL_BREAKPOINTS: readonly WallBreakpoint[] = [
  {
    options: [2],
    cols: ["", "grid-cols-1", "grid-cols-2"],
    span: ["", "col-span-1", "col-span-2"],
  },
  {
    options: [4, 3],
    cols: ["", "sm:grid-cols-1", "sm:grid-cols-2", "sm:grid-cols-3", "sm:grid-cols-4"],
    span: ["", "sm:col-span-1", "sm:col-span-2", "sm:col-span-3", "sm:col-span-4"],
  },
  {
    options: [5, 4, 3],
    cols: ["", "lg:grid-cols-1", "lg:grid-cols-2", "lg:grid-cols-3", "lg:grid-cols-4", "lg:grid-cols-5"],
    span: ["", "lg:col-span-1", "lg:col-span-2", "lg:col-span-3", "lg:col-span-4", "lg:col-span-5"],
  },
];

/** Fewest rows first, then fewest empty slots in the last row; ties keep the wider option. */
function pickColumns(count: number, options: readonly number[]): number {
  const usable = options.filter((cols) => cols <= count);
  if (usable.length === 0) return Math.max(1, count);
  const cost = (cols: number): number => {
    const rows = Math.ceil(count / cols);
    return rows * 2 + (rows * cols - count);
  };
  return usable.reduce((best, cols) => (cost(cols) < cost(best) ? cols : best));
}

/** Grid columns per breakpoint, plus a span for the last cell so the table never ends on a lonely cell. */
function wallLayout(count: number): { readonly grid: string; readonly lastCell: string } {
  const grid: string[] = [];
  const lastCell: string[] = [];
  for (const bp of WALL_BREAKPOINTS) {
    const cols = pickColumns(count, bp.options);
    const inLastRow = ((count - 1) % cols) + 1;
    grid.push(bp.cols[cols]);
    lastCell.push(bp.span[cols - inLastRow + 1]);
  }
  return { grid: grid.join(" "), lastCell: lastCell.join(" ") };
}

/* ─── One cell: logo, name below, whole cell links out ──────────────────── */

function PartnerCell({
  partner,
  ar,
}: {
  readonly partner: HomePartner;
  readonly ar: boolean;
}): React.ReactElement {
  const website = partner.website?.trim();
  const logo = partner.logo.trim();
  const linked = Boolean(website);
  // Remember which URL failed (not just "failed") so a changed logo gets a fresh attempt.
  const [failedLogo, setFailedLogo] = useState<string | null>(null);
  const hasLogo = logo !== "" && failedLogo !== logo;

  const body = hasLogo ? (
    <>
      <span
        className={cn(
          // Slightly desaturated at rest; links bring back full colour on hover / focus.
          "relative block h-12 w-full max-w-[8.5rem] grayscale-[0.6] transition duration-300 sm:h-14 sm:max-w-[10rem]",
          // MediaImage paints a placeholder box behind `fill` images; a logo needs a clear background.
          "[&_.media-image]:bg-transparent!",
          linked && "group-hover:grayscale-0 group-focus-visible:grayscale-0",
        )}
      >
        {/* The name is printed right below, so the logo itself is decorative for screen readers. */}
        <MediaImage
          src={logo}
          alt=""
          fill
          sizes="(min-width: 640px) 160px, 136px"
          showLoader={false}
          unoptimized={false}
          className="object-contain"
          onError={() => setFailedLogo(logo)}
        />
      </span>
      <span
        className={cn(
          "line-clamp-2 max-w-full text-xs leading-5 text-slate-400 transition-colors sm:text-sm",
          linked && "group-hover:text-teal-ink group-focus-visible:text-teal-ink",
        )}
      >
        {partner.name}
      </span>
    </>
  ) : (
    // No logo (or it failed to load): the name stands in as a wordmark.
    <span
      className={cn(
        "line-clamp-2 max-w-full text-base font-bold leading-snug text-slate-300 transition-colors sm:text-lg",
        linked && "group-hover:text-teal-ink group-focus-visible:text-teal-ink",
      )}
    >
      {partner.name}
    </span>
  );

  const cell = "flex h-32 flex-col items-center justify-center gap-3 px-4 text-center sm:h-36 lg:h-40";

  if (website) {
    return (
      <a
        href={website}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={
          ar
            ? `${partner.name} (يفتح الموقع في نافذة جديدة)`
            : `${partner.name} (opens website in a new tab)`
        }
        className={cn(
          cell,
          "group outline-none transition-colors hover:bg-brand-purple/[0.06] focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-teal",
        )}
      >
        {body}
      </a>
    );
  }

  return <div className={cell}>{body}</div>;
}

/* ─── Section ───────────────────────────────────────────────────────────── */

export function PartnersMarquee({
  locale,
  section,
  partners,
}: PartnersMarqueeProps): React.ReactElement | null {
  const revealRef = useHomeReveal<HTMLElement>();
  if (partners.length === 0) return null;

  const ar = locale === "ar";
  const eyebrow = section.eyebrow?.trim() || (ar ? "شركاء النجاح" : "Trusted by");
  const layout = wallLayout(partners.length);
  const lastIndex = partners.length - 1;

  return (
    <section ref={revealRef} data-reveal data-home-section="partners" aria-labelledby={TITLE_ID} className={homeSection}>
      <div className={siteContainer}>
        <HomeSectionHeader
          eyebrow={eyebrow}
          title={section.title}
          subtitle={section.subtitle}
          titleId={TITLE_ID}
        />

        {/* Ruled like a table: the list draws the top/start edges, each cell its bottom/end edge, so no line is doubled. */}
        <ul className={cn("mt-8 grid border-s border-t border-white/10 sm:mt-10", layout.grid)}>
          {partners.map((partner, index) => (
            <li
              key={partner.id}
              className={cn(
                "reveal min-w-0 border-b border-e border-white/10",
                index === lastIndex && layout.lastCell,
              )}
              style={revealDelay(index + 1)}
            >
              <PartnerCell partner={partner} ar={ar} />
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
