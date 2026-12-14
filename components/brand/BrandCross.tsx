import { cn } from "@/lib/cn";

interface BrandCrossProps {
  readonly className?: string;
  /** "solid": two filled bars (small marks). "outline": two outlined pills, like the logo's X. */
  readonly variant?: "solid" | "outline";
  /** Swap which bar is turquoise and which is purple. */
  readonly flip?: boolean;
  /** Paint both bars one colour (e.g. on a purple or turquoise surface). */
  readonly tone?: "brand" | "teal" | "purple" | "snow" | "navy";
}

const TONE: Record<"teal" | "purple" | "snow" | "navy", string> = {
  teal: "var(--brand-teal)",
  purple: "var(--brand-purple)",
  snow: "#ffffff",
  navy: "#0b1220",
};

/** The "X" from the Xora logo — two crossing rounded bars, one turquoise and one purple. */
export function BrandCross({
  className,
  variant = "solid",
  flip = false,
  tone = "brand",
}: BrandCrossProps): React.ReactElement {
  const first = tone !== "brand" ? TONE[tone] : flip ? "var(--brand-purple)" : "var(--brand-teal)";
  const second = tone !== "brand" ? TONE[tone] : flip ? "var(--brand-teal)" : "var(--brand-purple)";

  if (variant === "outline") {
    return (
      <svg viewBox="0 0 100 100" className={cn("overflow-visible", className)} aria-hidden focusable="false">
        <rect x="37" y="-4" width="26" height="108" rx="13" transform="rotate(45 50 50)" fill="none" stroke={first} strokeWidth="6" />
        <rect x="37" y="-4" width="26" height="108" rx="13" transform="rotate(-45 50 50)" fill="none" stroke={second} strokeWidth="6" />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 100 100" className={cn("overflow-visible", className)} aria-hidden focusable="false">
      <rect x="38" y="2" width="24" height="96" rx="12" transform="rotate(45 50 50)" fill={first} />
      <rect x="38" y="2" width="24" height="96" rx="12" transform="rotate(-45 50 50)" fill={second} />
    </svg>
  );
}
