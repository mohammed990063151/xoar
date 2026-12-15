import { MediaImage as Image } from "@/components/ui/MediaImage";
import { AboutSection } from "@/components/about/AboutSection";
import { HomeSectionHeader } from "@/components/home/HomeSectionHeader";
import { revealDelay } from "@/components/about/reveal-delay";
import { useUnoptimizedImage } from "@/lib/image-url";
import { cn } from "@/lib/cn";
import { homeSection, siteContainer } from "@/lib/layout";
import type { AboutTeamSection as AboutTeamSectionData } from "@/lib/site-page";
import type { Locale } from "@/lib/i18n";

interface AboutTeamSectionProps {
  readonly locale: Locale;
  readonly team: AboutTeamSectionData;
}

/* Two brand colours only: cards alternate turquoise and purple. */
const TONE = [
  { bar: "bg-brand-teal", text: "text-teal-ink" },
  { bar: "bg-brand-purple", text: "text-purple-ink" },
] as const;

function teamGridClass(count: number): string {
  if (count === 1) return "mx-auto max-w-md grid-cols-1";
  if (count === 2) return "mx-auto max-w-3xl grid-cols-1 sm:grid-cols-2";
  if (count <= 3) return "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3";
  return "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4";
}

type TeamMember = AboutTeamSectionData["members"][number];

function TeamCard({ member, index }: { readonly member: TeamMember; readonly index: number }): React.ReactElement {
  const unoptimized = useUnoptimizedImage(member.image);
  const tone = TONE[index % TONE.length];
  const hasDescription = member.description.trim().length > 0;
  return (
    <article
      className="reveal group flex flex-col overflow-hidden rounded-[1.5rem] border border-white/10 bg-white/[0.03] transition duration-300 hover:-translate-y-1 hover:border-white/20"
      style={revealDelay(index)}
    >
      <div className="relative aspect-[4/5] overflow-hidden bg-slate-900 sm:aspect-[3/4]">
        <Image
          src={member.image}
          alt={member.name}
          fill
          className="object-cover object-[center_15%] transition duration-700 group-hover:scale-105"
          sizes="(max-width: 640px) 100vw, (max-width: 1280px) 50vw, 280px"
          unoptimized={unoptimized}
        />
        <div
          className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#020617] via-[#020617]/40 to-transparent"
          aria-hidden
        />
        <div className={cn("absolute inset-x-0 top-0 h-1", tone.bar)} aria-hidden />
        {/* Light text on the photo: the about-team-overlay rules keep it light in light mode. */}
        <div className="about-team-overlay absolute inset-x-0 bottom-0 p-4 sm:p-5">
          <p className="text-xs font-bold uppercase tracking-[0.12em]">{member.role}</p>
          <h3 className="mt-1.5 text-xl font-bold leading-tight sm:text-[1.35rem]">{member.name}</h3>
        </div>
      </div>
      {hasDescription ? (
        <p className="line-clamp-3 border-t border-white/10 px-4 py-4 text-sm leading-relaxed text-slate-400 sm:px-5 sm:py-5">
          {member.description}
        </p>
      ) : null}
    </article>
  );
}

export function AboutTeamSection({ locale, team }: AboutTeamSectionProps): React.ReactElement | null {
  const members = team.members.filter((m) => m.name.trim() && m.image.trim());
  const ar = locale === "ar";

  if (members.length === 0) return null;

  const sectionTitle = team.title.trim() || (ar ? "فريقنا" : "Our team");
  const sectionSubtitle =
    team.subtitle.trim() ||
    (ar
      ? "فريق متخصص يحوّل كل فكرة إلى تجربة حية لا تُنسى."
      : "A dedicated team turning every idea into an unforgettable live experience.");
  const sectionEyebrow =
    team.eyebrow.trim() || (ar ? "الوجوه خلف زورا" : "The people behind Xora");

  return (
    <AboutSection className={cn(homeSection, "border-y border-white/5")}>
      <div className={siteContainer}>
        <HomeSectionHeader
          eyebrow={sectionEyebrow}
          title={sectionTitle}
          subtitle={sectionSubtitle}
          className="mb-8 sm:mb-12"
        />

        <div className={cn("grid gap-4 sm:gap-5 lg:gap-6", teamGridClass(members.length))}>
          {members.map((member, index) => (
            <TeamCard key={`${member.image}-${member.name}-${index}`} member={member} index={index} />
          ))}
        </div>
      </div>
    </AboutSection>
  );
}
