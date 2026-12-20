"use client";

import { useEffect, useRef, type CSSProperties, type RefObject } from "react";

/**
 * Plays a home section's entrance as each piece scrolls into view.
 *
 * Put `data-reveal` and the returned ref on the section, then give the parts that
 * should rise in the `reveal` class (and optionally `revealDelay(i)` to stagger them).
 * The hook sets `data-revealed` on the section and on each `.reveal` child, so React
 * never re-renders for it. The animation itself lives in globals.css ("Entrance motion").
 */
export function useHomeReveal<T extends HTMLElement>(): RefObject<T | null> {
  const ref = useRef<T | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const items = (): HTMLElement[] => [...el.querySelectorAll<HTMLElement>(".reveal")];

    const show = (node: HTMLElement): void => {
      node.dataset.revealed = "";
    };

    const showAll = (): void => {
      el.dataset.revealed = "";
      items().forEach(show);
    };

    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduceMotion || typeof IntersectionObserver === "undefined") {
      showAll();
      return;
    }

    const rails = new Set<HTMLElement>();
    const singles: HTMLElement[] = [];
    items().forEach((item) => {
      const rail = item.closest<HTMLElement>("[data-reveal-rail]");
      if (rail) rails.add(rail);
      else singles.push(item);
    });

    const reached = (node: HTMLElement): boolean => {
      const rect = node.getBoundingClientRect();
      // Show once the piece enters the lower part of the screen, and also if a fast scroll already passed it.
      return rect.top < window.innerHeight * 0.92 && rect.bottom > 0 || rect.bottom <= 0 && rect.top < window.innerHeight;
    };

    const revealNode = (node: HTMLElement): void => {
      if (node.hasAttribute("data-reveal-rail")) {
        node.querySelectorAll<HTMLElement>(".reveal").forEach(show);
      } else {
        show(node);
      }
    };

    const finishIfDone = (): void => {
      if (!items().every((item) => item.dataset.revealed !== undefined)) return;
      el.dataset.revealed = "";
      observer.disconnect();
      window.removeEventListener("scroll", onScroll);
    };

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          revealNode(entry.target as HTMLElement);
          observer.unobserve(entry.target);
        }
        finishIfDone();
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0.01 },
    );

    const onScroll = (): void => {
      singles.forEach((item) => {
        if (item.dataset.revealed === undefined && reached(item)) {
          show(item);
          observer.unobserve(item);
        }
      });
      rails.forEach((rail) => {
        if (reached(rail)) {
          revealNode(rail);
          observer.unobserve(rail);
        }
      });
      finishIfDone();
    };

    if (singles.length === 0 && rails.size === 0) {
      showAll();
      return;
    }

    singles.forEach((item) => observer.observe(item));
    rails.forEach((rail) => observer.observe(rail));
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
    return () => {
      observer.disconnect();
      window.removeEventListener("scroll", onScroll);
    };
  }, []);

  return ref;
}

/** Stagger step for a `.reveal` child (0 = first). */
export function revealDelay(index: number): CSSProperties {
  return { "--reveal-i": index } as CSSProperties;
}
