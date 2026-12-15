"use client";

import { MediaImage as Image } from "@/components/ui/MediaImage";
import { useEffect, useState } from "react";
import { BrandCross } from "@/components/brand/BrandCross";
import { AboutSection } from "@/components/about/AboutSection";
import { revealDelay } from "@/components/about/reveal-delay";
import { HomeArrow, HomeSectionHeader, homePrimaryButton } from "@/components/home/HomeSectionHeader";
import { cn } from "@/lib/cn";
import type { Locale } from "@/lib/i18n";
import type { PartnerItem, PartnersPageContent } from "@/lib/site-page";
import { PartnerApplyModal } from "@/components/partners/PartnerApplyModal";
import { homeSection, homeSectionTitle, pageBottom, siteContainer } from "@/lib/layout";

interface PartnersPageViewProps {
  readonly locale: Locale;
  readonly content: PartnersPageContent;
}

type Tone = "teal" | "purple";

/* Same rule as the About page: only the two logo colours, alternating. */
const TONE_TEXT: Record<Tone, string> = { teal: "text-teal-ink", purple: "text-purple-ink" };
const TONE_BAR: Record<Tone, string> = { teal: "bg-brand-teal", purple: "bg-brand-purple" };

function toneAt(index: number): Tone {
  return index % 2 === 0 ? "teal" : "purple";
}

/** Logos sit on a white tile so they read the same in both themes. */
function LogoTile({
  partner,
  className,
  sizes,
}: {
  readonly partner: PartnerItem;
  readonly className?: string;
  readonly sizes: string;
}): React.ReactElement {
  return (
    <div className={cn("relative overflow-hidden rounded-xl bg-white", className)}>
      {partner.logo ? (
        <Image
          src={partner.logo}
          alt={partner.name}
          fill
          sizes={sizes}
          className="object-contain object-center p-3 transition duration-500 group-hover:scale-105"
        />
      ) : (
        <span className="flex h-full items-center justify-center px-2 text-center text-sm font-bold text-navy">
          {partner.name}
        </span>
      )}
    </div>
  );
}

function PartnerCard({
  partner,
  index,
}: {
  readonly partner: PartnerItem;
  readonly index: number;
}): React.ReactElement {
  const tone = toneAt(index);
  const className =
    "reveal group relative block overflow-hidden rounded-2xl border border-white/10 bg-white/[0.03] p-4 transition duration-300 hover:-translate-y-1 hover:border-white/20 sm:p-5";
  const inner = (
    <>
      <span className={cn("absolute inset-x-0 top-0 h-1", TONE_BAR[tone])} aria-hidden />
      <LogoTile partner={partner} className="aspect-[4/3]" sizes="(max-width: 640px) 45vw, 240px" />
      <p className="mt-4 truncate text-center text-sm font-bold text-white">{partner.name}</p>
    </>
  );

  if (partner.website) {
    return (
      <a
        href={partner.website}
        target="_blank"
        rel="noopener noreferrer"
        className={className}
        style={revealDelay(index)}
      >
        {inner}
      </a>
    );
  }
  return (
    <div className={className} style={revealDelay(index)}>
      {inner}
    </div>
  );
}

export function PartnersPageView({ locale, content }: PartnersPageViewProps): React.ReactElement {
  const ar = locale === "ar";
  const partners = content.partners;
  const showcase = partners.filter((p) => p.logo).slice(0, 4);
  const [applyOpen, setApplyOpen] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    if (params.get("apply") === "1") setApplyOpen(true);
  }, []);

  return (
    <div className={cn(pageBottom, "about-page home-page relative overflow-x-hidden")}>
      {/* Hero: copy on one side, a framed purple panel with partner logos on the other. */}
      <AboutSection className={cn(homeSection, "pt-8 sm:pt-12 lg:pt-16")}>
        <div className={cn(siteContainer, "grid items-center gap-10 lg:grid-cols-[1.05fr_0.95fr] lg:gap-14 xl:gap-20")}>
          <div>
            {content.eyebrow ? (
              <p className="reveal mb-4 flex items-center gap-2.5 text-sm font-bold text-teal-ink">
                <BrandCross className="reveal-mark h-4 w-4 shrink-0" />
                <span>{content.eyebrow}</span>
              </p>
            ) : null}
            <h1
              className="reveal text-balance text-[clamp(2rem,6vw,3.75rem)] font-bold leading-[1.1] tracking-tight text-white"
              style={revealDelay(1)}
            >
              {content.title}
            </h1>
            {content.intro ? (
              <p
                className="reveal mt-5 max-w-xl text-base leading-relaxed text-slate-400 sm:text-lg"
                style={revealDelay(2)}
              >
                {content.intro}
              </p>
            ) : null}
            <div className="reveal mt-8" style={revealDelay(3)}>
              <button type="button" onClick={() => setApplyOpen(true)} className={homePrimaryButton}>
                {ar ? "انضم كشريك" : "Become a partner"}
                <HomeArrow />
              </button>
            </div>
          </div>

          <div className="reveal relative" style={revealDelay(2)}>
            <div className="relative isolate overflow-hidden rounded-[1.75rem] rounded-se-[5rem] bg-brand-purple p-4 sm:rounded-se-[7rem] sm:p-6">
              {showcase.length >= 2 ? (
                <div className="grid grid-cols-2 gap-3 sm:gap-4">
                  {showcase.map((partner) => (
                    <LogoTile
                      key={partner.id}
                      partner={partner}
                      className="aspect-[4/3]"
                      sizes="(max-width: 1024px) 45vw, 240px"
                    />
                  ))}
                </div>
              ) : (
                <div className="flex aspect-[5/4] items-center justify-center">
                  <BrandCross variant="outline" tone="snow" className="h-40 w-40 sm:h-52 sm:w-52" />
                </div>
              )}
            </div>
          </div>
        </div>
      </AboutSection>

      {content.stats.length > 0 ? (
        <AboutSection className={cn(homeSection, "mt-6 sm:mt-10")}>
          <div className={siteContainer}>
            <ul className="grid gap-4 sm:grid-cols-3 lg:gap-6">
              {content.stats.map((stat, index) => {
                const tone = toneAt(index);
                return (
                  <li
                    key={`${stat.label}-${index}`}
                    className="reveal relative overflow-hidden rounded-[1.5rem] border border-white/10 bg-white/[0.03] p-6 text-center sm:p-8"
                    style={revealDelay(index)}
                  >
                    <span className={cn("absolute inset-x-0 top-0 h-1", TONE_BAR[tone])} aria-hidden />
                    <p className={cn("text-4xl font-extrabold tracking-tight tabular-nums sm:text-5xl", TONE_TEXT[tone])}>
                      {stat.value}
                    </p>
                    <p className="mt-2 text-sm font-medium text-slate-400">{stat.label}</p>
                  </li>
                );
              })}
            </ul>
          </div>
        </AboutSection>
      ) : null}

      <AboutSection className={cn(homeSection, "border-y border-white/5")}>
        <div className={siteContainer}>
          <HomeSectionHeader
            eyebrow={ar ? "نثق بهم ويثقون بنا" : "Trusted by and with us"}
            title={ar ? "شركاء النجاح" : "Our partners"}
            className="mb-8 sm:mb-12"
          />
          {partners.length > 0 ? (
            <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-4 lg:gap-5">
              {partners.map((partner, index) => (
                <PartnerCard key={partner.id} partner={partner} index={index} />
              ))}
            </div>
          ) : (
            <p className="text-center text-slate-400">
              {ar ? "سيتم عرض الشركاء قريباً." : "Partners will appear here soon."}
            </p>
          )}
        </div>
      </AboutSection>

      {/* Closing band: the one solid purple block, as on About and Home. */}
      <AboutSection className={cn(siteContainer, "pt-12 sm:pt-14 lg:pt-16")}>
        <div className="reveal relative isolate overflow-hidden rounded-[1.75rem] rounded-se-[5rem] bg-brand-purple px-6 py-10 text-center sm:rounded-se-[7rem] sm:px-10 sm:py-14">
          <BrandCross
            variant="outline"
            tone="snow"
            className="pointer-events-none absolute -start-12 -top-12 h-56 w-56 opacity-15"
            aria-hidden
          />
          <h2 className={cn(homeSectionTitle, "relative mx-auto max-w-2xl text-balance text-snow")}>
            {content.closing.title}
          </h2>
          {content.closing.text ? (
            <p className="relative mx-auto mt-3 max-w-2xl text-sm leading-relaxed text-snow/85 sm:text-base">
              {content.closing.text}
            </p>
          ) : null}
          <button
            type="button"
            onClick={() => setApplyOpen(true)}
            className={cn(homePrimaryButton, "relative mt-7 bg-snow text-navy")}
          >
            {ar ? "قدّم طلب الشراكة" : "Apply to partner"}
            <HomeArrow />
          </button>
        </div>
      </AboutSection>

      <PartnerApplyModal open={applyOpen} locale={locale} onClose={() => setApplyOpen(false)} />
    </div>
  );
}
