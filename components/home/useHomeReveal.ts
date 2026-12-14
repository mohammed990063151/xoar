"use client";

import { useEffect, useRef, type CSSProperties, type RefObject } from "react";

/**
 * Plays a home section's entrance once, when it scrolls into view.
 *
 * Put `data-reveal` and the returned ref on the section, then give the parts that
 * should rise in the `reveal` class (and optionally `revealDelay(i)` to stagger them).
 * The hook only sets `data-revealed` on the element, so React never re-renders for it.
 * The animation itself lives in globals.css ("Entrance motion").
 */
export function useHomeReveal<T extends HTMLElement>(): RefObject<T | null> {
  const ref = useRef<T | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const reveal = (): void => {
      el.dataset.revealed = "";
    };

    if (typeof IntersectionObserver === "undefined") {
      reveal();
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          reveal();
          observer.disconnect();
        }
      },
      // Start a little before the section is fully in view.
      { rootMargin: "0px 0px -10% 0px", threshold: 0.01 },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return ref;
}

/** Stagger step for a `.reveal` child (0 = first). */
export function revealDelay(index: number): CSSProperties {
  return { "--reveal-i": index } as CSSProperties;
}
