import Link from "next/link";
import { BrandCross } from "@/components/brand/BrandCross";
import { cn } from "@/lib/cn";
import { homeSectionTitle } from "@/lib/layout";

/**
 * Shared building blocks for every home-page section. The page uses only the two
 * logo colours (turquoise + purple) on top of neutral navy / white.
 */

/** Direction-aware arrow. Put it inside an element with the `group` class to get the hover nudge. */
export function HomeArrow({ className }: { readonly className?: string }): React.ReactElement {
  return (
    <span
      className={cn(
        "inline-block transition-transform duration-200 group-hover:translate-x-1 rtl:-scale-x-100 rtl:group-hover:-translate-x-1",
        className,
      )}
      aria-hidden
    >
      →
    </span>
  );
}

/** Focus ring used by every interactive element on the home page. */
export const homeFocusRing =
  "outline-none focus-visible:ring-2 focus-visible:ring-brand-teal focus-visible:ring-offset-2 focus-visible:ring-offset-transparent";

/** Solid purple call-to-action button classes. */
export const homePrimaryButton = cn(
  "group inline-flex items-center justify-center gap-2 rounded-full bg-brand-purple px-6 py-3 text-sm font-bold text-snow transition hover:brightness-110 disabled:opacity-60",
  homeFocusRing,
);

interface HomeTextLinkProps {
  readonly href: string;
  readonly children: React.ReactNode;
  readonly external?: boolean;
  readonly className?: string;
}

/** Quiet text link with an arrow — the default call-to-action style on the home page. */
export function HomeTextLink({ href, children, external, className }: HomeTextLinkProps): React.ReactElement {
  const classes = cn(
    "group inline-flex shrink-0 items-center gap-2 rounded-md text-sm font-bold text-teal-ink transition-colors hover:text-purple-ink",
    homeFocusRing,
    className,
  );

  if (external) {
    return (
      <a href={href} target="_blank" rel="noopener noreferrer" className={classes}>
        {children}
        <HomeArrow />
      </a>
    );
  }

  return (
    <Link href={href} className={classes}>
      {children}
      <HomeArrow />
    </Link>
  );
}

export interface HomeSectionAction {
  readonly href: string;
  readonly label: string;
  readonly external?: boolean;
}

interface HomeSectionHeaderProps {
  /** Optional small label above the title. */
  readonly eyebrow?: string;
  readonly title: string;
  readonly subtitle?: string;
  /** Optional "view all"-style link shown at the end side. */
  readonly action?: HomeSectionAction;
  /** Id for the <h2>, so the section can use aria-labelledby. */
  readonly titleId?: string;
  readonly className?: string;
}

/**
 * Section heading: brand X mark + label, title, one-line explanation, optional link at the end.
 * Inside a section using useHomeReveal() it rises in and the X mark twists into place.
 */
export function HomeSectionHeader({
  eyebrow,
  title,
  subtitle,
  action,
  titleId,
  className,
}: HomeSectionHeaderProps): React.ReactElement {
  return (
    <div className={cn("reveal flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between sm:gap-8", className)}>
      <div className="min-w-0 max-w-2xl">
        <p className="mb-3 flex items-center gap-2.5 text-sm font-bold text-teal-ink">
          <BrandCross className="reveal-mark h-4 w-4 shrink-0" />
          {eyebrow?.trim() ? <span>{eyebrow}</span> : null}
        </p>
        <h2 id={titleId} className={cn(homeSectionTitle, "text-balance")}>
          {title}
        </h2>
        {subtitle?.trim() ? (
          <p className="mt-3 text-base leading-relaxed text-slate-400">{subtitle}</p>
        ) : null}
      </div>
      {action ? (
        <HomeTextLink href={action.href} external={action.external}>
          {action.label}
        </HomeTextLink>
      ) : null}
    </div>
  );
}
