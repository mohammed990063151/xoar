import type { Metadata } from "next";
import { EventConfiguratorForm } from "@/components/events/EventConfiguratorForm";
import { getDictionary } from "@/lib/dictionary";
import { isLocale } from "@/lib/i18n";
import { pageMetadata } from "@/lib/seo-service";
import { getSiteContent } from "@/services/contentService";
import { eventOfferingService } from "@/services/eventOfferingService";
import { notFound, redirect } from "next/navigation";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}): Promise<Metadata> {
  const { locale: loc, slug } = await params;
  if (!isLocale(loc)) return {};
  const offering = await eventOfferingService.get(loc, slug, "individual");
  return pageMetadata(
    "individual-events",
    loc,
    `/${loc}/individual-events/${slug}`,
    undefined,
    {
      title: offering?.title
        ? `${offering.title} | اكزورا`
        : loc === "ar"
          ? "فعاليات الأفراد | اكزورا"
          : "Individual events | Xora",
      description: offering?.description?.trim() || undefined,
    },
  );
}

export default async function IndividualEventDetailPage({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}): Promise<React.ReactElement> {
  const { locale: loc, slug } = await params;
  if (!isLocale(loc)) notFound();

  const [dict, site, offerings, offering] = await Promise.all([
    Promise.resolve(getDictionary(loc)),
    getSiteContent(loc),
    eventOfferingService.list(loc, "individual", 48),
    eventOfferingService.get(loc, slug, "individual"),
  ]);

  if (!offering) {
    redirect(`/${loc}/individual-events`);
  }

  return (
    <EventConfiguratorForm
      locale={loc}
      audience="individual"
      offerings={offerings}
      initialOfferingSlug={offering.slug}
      copy={dict.pages.requestEvent}
      page={dict.pages.individualEvents}
      budgetOptions={site.settings?.eventBudgetOptions}
      hourOptions={site.settings?.eventHourOptions}
    />
  );
}
