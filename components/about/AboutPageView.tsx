import Link from "next/link";
import { MediaImage as Image } from "@/components/ui/MediaImage";
import { BrandCross } from "@/components/brand/BrandCross";
import { AboutSection } from "@/components/about/AboutSection";
import { AboutTeamSection } from "./AboutTeamSection";
import {
  HomeArrow,
  HomeSectionHeader,
  HomeTextLink,
  homePrimaryButton,
} from "@/components/home/HomeSectionHeader";
import { revealDelay } from "@/components/about/reveal-delay";
import type { AboutPageContent } from "@/lib/site-page";
import type { Locale } from "@/lib/i18n";
import { localizedPath } from "@/lib/i18n";
import { useUnoptimizedImage } from "@/lib/image-url";
import { cn } from "@/lib/cn";
import { homeSection, homeSectionTitle, siteContainer, pageBottom } from "@/lib/layout";

interface AboutPageViewProps {
  readonly locale: Locale;
  readonly content: AboutPageContent;
  readonly contactCta: string;
}

type Tone = "teal" | "purple";

/* The page uses only the two logo colours, alternating turquoise and purple. */
const TONE_TEXT: Record<Tone, string> = { teal: "text-teal-ink", purple: "text-purple-ink" };
const TONE_BAR: Record<Tone, string> = { teal: "bg-brand-teal", purple: "bg-brand-purple" };

function toneAt(index: number): Tone {
  return index % 2 === 0 ? "teal" : "purple";
}

function AboutImage({
  src,
  alt,
  className,
  sizes,
}: {
  readonly src: string;
  readonly alt: string;
  readonly className?: string;
  readonly sizes?: string;
}): React.ReactElement {
  return (
    <Image
      src={src}
      alt={alt}
      fill
      className={cn("object-cover transition duration-700 group-hover:scale-105", className)}
      sizes={sizes ?? "(max-width: 1024px) 100vw, 50vw"}
      unoptimized={useUnoptimizedImage(src)}
    />
  );
}

function PillarCard({
  tone,
  label,
  title,
  text,
  index,
}: {
  readonly tone: Tone;
  readonly label: string;
  readonly title: string;
  readonly text: string;
  readonly index: number;
}): React.ReactElement {
  return (
    <article
      className="reveal group relative overflow-hidden rounded-[1.5rem] border border-white/10 bg-white/[0.03] p-6 transition duration-300 hover:-translate-y-1 hover:border-white/20 sm:p-8"
      style={revealDelay(index)}
    >
      <div className={cn("absolute inset-x-0 top-0 h-1", TONE_BAR[tone])} aria-hidden />
      <div className="flex items-center gap-3">
        <BrandCross tone={tone} className="h-5 w-5 shrink-0" />
        <p className={cn("text-sm font-bold", TONE_TEXT[tone])}>{label}</p>
      </div>
      <h3 className="mt-5 text-xl font-bold tracking-tight text-white sm:text-2xl">{title}</h3>
      <p className="mt-3 text-sm leading-relaxed text-slate-400 sm:text-base">{text}</p>
    </article>
  );
}

export function AboutPageView({
  locale,
  content,
  contactCta,
}: AboutPageViewProps): React.ReactElement {
  const contactPath = localizedPath(locale, "/contact");
  const activitiesPath = localizedPath(locale, "/activities");
  const ar = locale === "ar";
  const [heroImage, ...galleryRest] = content.images;
  const sideImage = galleryRest[0];
  const hasStory = content.p1.trim() || content.p2.trim();

  return (
    <div className={cn(pageBottom, "about-page home-page relative overflow-x-hidden")}>
      {/* Hero: copy on one side, a framed photo on the other, with the brand X mark. */}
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
            <div className="reveal mt-8 flex flex-wrap items-center gap-x-6 gap-y-4" style={revealDelay(3)}>
              <Link href={contactPath} className={homePrimaryButton}>
                {contactCta}
                <HomeArrow />
              </Link>
              <HomeTextLink href={activitiesPath}>
                {ar ? "استكشف الأنشطة" : "Explore activities"}
              </HomeTextLink>
            </div>
          </div>

          <div className="reveal relative" style={revealDelay(2)}>
            {heroImage ? (
              <div className="relative isolate overflow-hidden rounded-[1.75rem] rounded-se-[5rem] bg-brand-purple p-3 sm:rounded-se-[7rem] sm:p-4">
                <div className="group relative aspect-[4/5] overflow-hidden rounded-[1.25rem] sm:aspect-[5/4]">
                  <AboutImage
                    src={heroImage}
                    alt={content.title}
                    sizes="(max-width: 1024px) 100vw, 560px"
                    className="object-[center_30%]"
                  />
                </div>
              </div>
            ) : (
              <div className="flex aspect-[5/4] items-center justify-center rounded-[1.75rem] rounded-se-[5rem] bg-brand-purple sm:rounded-se-[7rem]">
                <BrandCross variant="outline" tone="snow" className="h-40 w-40 sm:h-52 sm:w-52" />
              </div>
            )}
            {sideImage ? (
              <div className="absolute -bottom-6 -start-4 hidden w-44 overflow-hidden rounded-2xl border-4 border-bg-deep bg-bg-deep shadow-2xl sm:block lg:-start-10">
                <div className="group relative aspect-[4/3] overflow-hidden rounded-xl">
                  <AboutImage src={sideImage} alt={`${content.title} — 2`} sizes="176px" />
                </div>
              </div>
            ) : null}
          </div>
        </div>
      </AboutSection>

      {/* Story: a header on one side, the text on the other. */}
      {hasStory ? (
        <AboutSection className={cn(homeSection, "mt-6 sm:mt-10")}>
          <div className={cn(siteContainer, "grid gap-8 lg:grid-cols-[0.9fr_1.1fr] lg:gap-16")}>
            <HomeSectionHeader
              eyebrow={ar ? "قصتنا" : "Our story"}
              title={ar ? "من نحن" : "Who we are"}
            />
            <div className="reveal space-y-5" style={revealDelay(1)}>
              {content.p1.trim() ? (
                <p className="text-lg leading-relaxed text-white sm:text-xl">{content.p1}</p>
              ) : null}
              {content.p2.trim() ? (
                <p className="text-base leading-relaxed text-slate-400 sm:text-lg">{content.p2}</p>
              ) : null}
            </div>
          </div>
        </AboutSection>
      ) : null}

      {/* Vision and mission, one card per brand colour. */}
      <AboutSection className={homeSection}>
        <div className={siteContainer}>
          <div className="grid gap-5 sm:grid-cols-2 sm:gap-6 lg:gap-8">
            <PillarCard
              tone="purple"
              label={ar ? "رؤيتنا" : "Our vision"}
              title={content.vision.title}
              text={content.vision.text}
              index={0}
            />
            <PillarCard
              tone="teal"
              label={ar ? "رسالتنا" : "Our mission"}
              title={content.mission.title}
              text={content.mission.text}
              index={1}
            />
          </div>
        </div>
      </AboutSection>

      {content.values.length > 0 ? (
        <AboutSection className={cn(homeSection, "border-y border-white/5")}>
          <div className={siteContainer}>
            <HomeSectionHeader
              eyebrow={ar ? "ما يميزنا" : "What sets us apart"}
              title={ar ? "قيمنا في العمل" : "Our values"}
              className="mb-8 sm:mb-12"
            />
            <ul className="grid gap-4 sm:grid-cols-2 lg:gap-6">
              {content.values.map((value, index) => {
                const tone = toneAt(index);
                return (
                  <li
                    key={`${value.title}-${index}`}
                    className="reveal group relative flex gap-5 overflow-hidden rounded-2xl border border-white/10 bg-white/[0.03] p-5 transition duration-300 hover:border-white/20 sm:p-6"
                    style={revealDelay(index)}
                  >
                    <span
                      className={cn("absolute inset-y-0 start-0 w-1", TONE_BAR[tone])}
                      aria-hidden
                    />
                    <span
                      className={cn("shrink-0 text-2xl font-bold tabular-nums", TONE_TEXT[tone])}
                      aria-hidden
                    >
                      {String(index + 1).padStart(2, "0")}
                    </span>
                    <div className="min-w-0">
                      <h3 className="text-lg font-bold text-white">{value.title}</h3>
                      {value.description ? (
                        <p className="mt-2 text-sm leading-relaxed text-slate-400">{value.description}</p>
                      ) : null}
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        </AboutSection>
      ) : null}

      <AboutTeamSection locale={locale} team={content.team} />

      {/* Closing band: the one solid purple block, as on the home page. */}
      <AboutSection className={cn(siteContainer, "pt-12 sm:pt-14 lg:pt-16")}>
        <div className="reveal relative isolate overflow-hidden rounded-[1.75rem] rounded-se-[5rem] bg-brand-purple px-6 py-10 text-center sm:rounded-se-[7rem] sm:px-10 sm:py-14">
          <BrandCross
            variant="outline"
            tone="snow"
            className="pointer-events-none absolute -start-12 -top-12 h-56 w-56 opacity-15"
            aria-hidden
          />
          <h2 className={cn(homeSectionTitle, "relative mx-auto max-w-2xl text-balance text-snow")}>
            {ar ? "جاهزون لتحويل فكرتك إلى تجربة لا تُنسى." : "Ready to turn your idea into an unforgettable experience."}
          </h2>
          <Link
            href={contactPath}
            className={cn(homePrimaryButton, "relative mt-7 bg-snow text-navy")}
          >
            {contactCta}
            <HomeArrow />
          </Link>
        </div>
      </AboutSection>
    </div>
  );
}
