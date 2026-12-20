"use client";

import { useEffect } from "react";

/** Nudges homepage photos as the visitor scrolls, so sections keep moving after they appear. */
export function HomeScrollMotion(): null {
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    let frame = 0;
    const update = (): void => {
      frame = 0;
      const mid = window.innerHeight / 2;
      document.querySelectorAll<HTMLElement>(".home-page [data-scroll-shift]").forEach((node) => {
        const rect = node.getBoundingClientRect();
        const progress = (rect.top + rect.height / 2 - mid) / window.innerHeight;
        const shift = Math.max(-28, Math.min(28, progress * -36));
        node.style.setProperty("--home-shift", `${shift.toFixed(1)}px`);
      });
    };

    const onScroll = (): void => {
      if (frame) return;
      frame = window.requestAnimationFrame(update);
    };

    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (frame) window.cancelAnimationFrame(frame);
      document.querySelectorAll<HTMLElement>(".home-page [data-scroll-shift]").forEach((node) => {
        node.style.removeProperty("--home-shift");
      });
    };
  }, []);

  return null;
}
