"use client";

import Link from "next/link";
import { activityToItem, gaItemAttr } from "@/lib/analytics/items";
import { HomeSectionHeader, homeFocusRing } from "@/components/home/HomeSectionHeader";
import { revealDelay, useHomeReveal } from "@/components/home/useHomeReveal";
import { MediaImage } from "@/components/ui/MediaImage";
import { toActivityCardData } from "@/lib/activity";
import { cn } from "@/lib/cn";
import type { Locale } from "@/lib/i18n";
import { localizedPath } from "@/lib/i18n";
import { homeSection, siteContainer } from "@/lib/layout";
import type { Activity } from "@/types/api";

export interface EntertainmentSectionCopy {
  readonly title: string;
  readonly subtitle: string;
  readonly eventRequestCta?: string;
}

interface EntertainmentActivitiesSectionProps {
  readonly locale: Locale;
  readonly section: EntertainmentSectionCopy;
  readonly activities: readonly Activity[];
}

const TITLE_ID = "home-activities-title";

/**
 * Exactly one row at every width: 2 cards on phones, 3 from tablets, 4 from wide desktops.
 * Items past the row are hidden with CSS so server and client render the same markup.
 */
const ROW_VISIBILITY = ["", "", "hidden md:block", "hidden xl:block"] as const;
const MAX_CARDS = ROW_VISIBILITY.length;

function ActivityTile({
  activity,
  locale,
}: {
  readonly activity: Activity;
  readonly locale: Locale;
}): React.ReactElement {
  const card = toActivityCardData(activity);
  const price = card.price?.trim();
  const wasPrice = card.comparePrice?.trim();
  const meta = [activity.city ?? card.location, activity.duration].filter(Boolean).join(" · ");

  return (
    <Link
      href={localizedPath(locale, `/activities/${activity.slug}`)}
      data-track="home_activity_tile"
      data-ga-item={gaItemAttr(activityToItem(activity))}
      className={cn("group block rounded-2xl", homeFocusRing)}
    >
      <div className="relative aspect-[4/5] overflow-hidden rounded-2xl rounded-se-[2.5rem] bg-white/[0.04]">
        <MediaImage
          src={card.image}
          alt={[activity.title, activity.city].filter(Boolean).join(" — ")}
          fill
          sizes="(min-width: 1280px) 22vw, (min-width: 768px) 30vw, 46vw"
          showLoader={false}
          className="object-cover transition-transform duration-500 ease-out motion-safe:group-hover:scale-[1.04]"
        />
        {price ? (
          <span className="absolute bottom-3 start-3 inline-flex items-baseline gap-1.5 rounded-full bg-brand-teal px-3 py-1 text-xs font-bold text-navy sm:text-sm">
            {price}
            {wasPrice && wasPrice !== price ? (
              <s className="text-[0.7rem] font-semibold text-navy/60">{wasPrice}</s>
            ) : null}
          </span>
        ) : null}
      </div>
      <h3 className="mt-3 line-clamp-2 text-sm font-bold leading-snug text-white sm:text-base">
        {activity.title}
      </h3>
      {meta ? <p className="mt-1 truncate text-xs text-slate-400 sm:text-sm">{meta}</p> : null}
    </Link>
  );
}

export function EntertainmentActivitiesSection({
  locale,
  section,
  activities,
}: EntertainmentActivitiesSectionProps): React.ReactElement {
  const ar = locale === "ar";
  const revealRef = useHomeReveal<HTMLElement>();
  const visible = activities.slice(0, MAX_CARDS);

  return (
    <section
      ref={revealRef}
      data-reveal
      id="entertainment-activities"
      data-home-section="activities"
      aria-labelledby={TITLE_ID}
      className={homeSection}
    >
      <div className={siteContainer}>
        <HomeSectionHeader
          titleId={TITLE_ID}
          eyebrow={ar ? "احجز تجربتك" : "Book an experience"}
          title={section.title}
          subtitle={section.subtitle}
          action={{
            href: localizedPath(locale, "/activities"),
            label: ar ? "عرض كل الأنشطة" : "All activities",
          }}
        />

        {visible.length === 0 ? (
          <p className="mt-10 text-slate-400">
            {ar ? "لا توجد أنشطة منشورة حالياً." : "No activities published yet."}
          </p>
        ) : (
          <ul role="list" data-ga-list="home_activities" data-ga-list-name="Home — activities" className="mt-8 grid grid-cols-2 gap-3 sm:mt-10 sm:gap-5 md:grid-cols-3 xl:grid-cols-4">
            {visible.map((activity, index) => (
              <li key={activity.slug} className={cn("reveal min-w-0", ROW_VISIBILITY[index])} style={revealDelay(index + 1)}>
                <ActivityTile activity={activity} locale={locale} />
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
