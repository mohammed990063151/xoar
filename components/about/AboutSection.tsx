"use client";

import type { ReactNode } from "react";
import { useHomeReveal } from "@/components/home/useHomeReveal";

interface AboutSectionProps {
  readonly className?: string;
  readonly labelledBy?: string;
  readonly children: ReactNode;
}

/** A section that rises in on scroll, using the same reveal motion as the home page. */
export function AboutSection({ className, labelledBy, children }: AboutSectionProps): React.ReactElement {
  const ref = useHomeReveal<HTMLElement>();
  return (
    <section ref={ref} data-reveal className={className} aria-labelledby={labelledBy}>
      {children}
    </section>
  );
}
