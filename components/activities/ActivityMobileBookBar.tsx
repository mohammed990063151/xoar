"use client";

import { useEffect, useState } from "react";
import { cn } from "@/lib/cn";

interface ActivityMobileBookBarProps {
  /** Already formatted price, e.g. "350 ر.س". Empty hides the price. */
  readonly priceText: string;
  readonly perLabel: string;
  readonly cta: string;
}

/**
 * Phone-only bar with the price and a book button. It slides away while the booking
 * panel (#book) is on screen, so it never covers the form it points to.
 */
export function ActivityMobileBookBar({
  priceText,
  perLabel,
  cta,
}: ActivityMobileBookBarProps): React.ReactElement {
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    const target = document.getElementById("book");
    if (!target || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      (entries) => setVisible(!entries.some((entry) => entry.isIntersecting)),
      { threshold: 0.05 },
    );
    observer.observe(target);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      className={cn(
        "fixed inset-x-0 bottom-0 z-40 border-t border-brand-teal/30 bg-[#0b1220]/95 px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 backdrop-blur transition-transform duration-300 lg:hidden",
        // Leave room for the floating chat/WhatsApp buttons pinned to the left edge.
        "pl-[5.5rem]",
        visible ? "translate-y-0" : "invisible translate-y-full",
      )}
    >
      <div className="flex items-center justify-between gap-3">
        {priceText ? (
          <div className="min-w-0">
            <p className="truncate text-lg font-bold leading-tight text-snow">{priceText}</p>
            <p className="text-[11px] leading-tight text-snow/70">{perLabel}</p>
          </div>
        ) : (
          <span />
        )}
        <a
          href="#book"
          data-track="activity_sticky_book"
          className="shrink-0 rounded-full bg-brand-purple px-6 py-3 text-sm font-bold text-snow transition hover:brightness-110"
        >
          {cta}
        </a>
      </div>
    </div>
  );
}
