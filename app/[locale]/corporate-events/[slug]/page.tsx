import type { Metadata } from "next";
import { EventConfiguratorForm } from "@/components/events/EventConfiguratorForm";
import { getDictionary } from "@/lib/dictionary";
import { isLocale } from "@/lib/i18n";
import { pageMetadata } from "@/lib/seo-service";
import { getSiteContent } from "@/services/contentService";
import { eventOfferingService } from "@/services/eventOfferingService";
import { notFound, redirect } from "next/navigation";
import { TrackEvent } from "@/components/analytics/TrackEvent";
import { JsonLd } from "@/components/seo/JsonLd";
import { eventOfferingToItem } from "@/lib/analytics/items";
import { breadcrumbSchema, eventOfferingSchema, faqSchema, graph } from "@/lib/seo/structured-data";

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

  const ar = loc === "ar";
  const item = eventOfferingToItem(offering);

  return (
    <>
      <JsonLd
        data={graph(
          eventOfferingSchema(offering, loc, "/corporate-events"),
          faqSchema(offering.faq),
          breadcrumbSchema([
            { name: ar ? "الرئيسية" : "Home", path: `/${loc}` },
            { name: ar ? "فعاليات الشركات" : "Corporate events", path: `/${loc}/corporate-events` },
            { name: offering.title, path: `/${loc}/corporate-events/${offering.slug}` },
          ]),
        )}
      />
      <TrackEvent
        event="view_item"
        dedupeKey={item.item_id}
        params={{
          ecommerce: { currency: "SAR", value: item.price ?? 0, items: [item] },
          booking_type: "event",
        }}
      />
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
    </>
  );
}
