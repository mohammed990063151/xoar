import type { CSSProperties } from "react";

/** Stagger step for a `.reveal` child (0 = first). Pure, so it can run on the server. */
export function revealDelay(index: number): CSSProperties {
  return { "--reveal-i": index } as CSSProperties;
}
