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
  const offering = await eventOfferingService.get(loc, slug, "corporate");
  return pageMetadata(
    "corporate-events",
    loc,
    `/${loc}/corporate-events/${slug}`,
    undefined,
    {
      title: offering?.title
        ? `${offering.title} | اكزورا`
        : loc === "ar"
          ? "فعاليات الشركات | اكزورا"
          : "Corporate events | Xora",
      description: offering?.description?.trim() || undefined,
    },
  );
}

export default async function CorporateEventDetailPage({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}): Promise<React.ReactElement> {
  const { locale: loc, slug } = await params;
  if (!isLocale(loc)) notFound();

  const [dict, site, offerings, offering] = await Promise.all([
    Promise.resolve(getDictionary(loc)),
    getSiteContent(loc),
    eventOfferingService.list(loc, "corporate", 48),
    eventOfferingService.get(loc, slug, "corporate"),
  ]);

  if (!offering) {
    redirect(`/${loc}/corporate-events`);
  }

  return (
    <EventConfiguratorForm
      locale={loc}
      audience="corporate"
      offerings={offerings}
      initialOfferingSlug={offering.slug}
      copy={dict.pages.requestEvent}
      page={dict.pages.corporateEvents}
      budgetOptions={site.settings?.eventBudgetOptions}
      hourOptions={site.settings?.eventHourOptions}
    />
  );
}
