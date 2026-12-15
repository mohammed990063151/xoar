import type { AnalyticsItem } from "@/lib/analytics/events";
import { parsePriceAmount } from "@/lib/booking";
import type { Activity } from "@/types/api";
import type { EquipmentOffering, EquipmentPackage } from "@/types/equipment-offering";
import type { EventOffering, EventOfferingPackage } from "@/types/event-offering";

/**
 * Stable item ids — the SAME ids are used in:
 *   • GA4 ecommerce `items[].item_id`
 *   • Google Ads dynamic remarketing
 *   • Merchant Center feed `g:id`  (app/feeds/merchant.xml)
 *   • JSON-LD `sku`
 * Never change the format without re-uploading the feed.
 */
export const itemId = {
  activity: (id: number | string): string => `activity_${id}`,
  event: (offeringId: number | string, packageId?: number | string | null): string =>
    packageId != null ? `event_${offeringId}_${packageId}` : `event_${offeringId}`,
  equipment: (offeringId: number | string, packageId?: number | string | null): string =>
    packageId != null ? `equipment_${offeringId}_${packageId}` : `equipment_${offeringId}`,
} as const;

export const ITEM_BRAND = "Xora";

const round2 = (n: number): number => Math.round(n * 100) / 100;

export function activityUnitPrice(activity: Pick<Activity, "price" | "displayPrice" | "adult_price" | "adultPrice">): number {
  return parsePriceAmount(
    activity.price ?? activity.displayPrice ?? activity.adult_price ?? activity.adultPrice ?? undefined,
  );
}

function activityCompareAmount(activity: Activity): number {
  return parsePriceAmount(activity.comparePrice ?? activity.compare_price ?? undefined);
}

export function activityToItem(
  activity: Activity,
  extra: Partial<AnalyticsItem> = {},
): AnalyticsItem {
  const price = activityUnitPrice(activity);
  const compare = activityCompareAmount(activity);
  return {
    item_id: itemId.activity(activity.id),
    item_name: activity.title,
    item_brand: ITEM_BRAND,
    item_category: "activity",
    ...(activity.badge ? { item_category2: activity.badge } : {}),
    ...(activity.city || activity.location ? { item_category3: activity.city ?? activity.location } : {}),
    ...(activity.city ? { location_id: activity.city } : {}),
    price: round2(price),
    ...(compare > price ? { discount: round2(compare - price) } : {}),
    ...(activity.activeCoupon?.code ? { coupon: activity.activeCoupon.code } : {}),
    quantity: 1,
    google_business_vertical: "retail",
    ...extra,
  };
}

export function eventOfferingToItem(
  offering: EventOffering,
  pkg?: EventOfferingPackage | null,
  extra: Partial<AnalyticsItem> = {},
): AnalyticsItem {
  const price = pkg?.priceAmount ?? offering.basePriceAmount ?? parsePriceAmount(pkg?.price ?? offering.basePrice ?? undefined);
  return {
    item_id: itemId.event(offering.id, pkg?.id),
    item_name: pkg ? `${offering.title} — ${pkg.title}` : offering.title,
    item_brand: ITEM_BRAND,
    item_category: "event",
    item_category2: offering.audience,
    ...(offering.category ? { item_category3: offering.category } : {}),
    ...(pkg ? { item_variant: pkg.title } : {}),
    ...(offering.city ? { location_id: offering.city } : {}),
    price: round2(price ?? 0),
    quantity: 1,
    google_business_vertical: "retail",
    ...extra,
  };
}

export function equipmentToItem(
  offering: EquipmentOffering,
  pkg?: EquipmentPackage | null,
  extra: Partial<AnalyticsItem> = {},
): AnalyticsItem {
  const price = pkg?.priceAmount ?? offering.basePriceAmount ?? 0;
  return {
    item_id: itemId.equipment(offering.id, pkg?.id),
    item_name: pkg ? `${offering.title} — ${pkg.title}` : offering.title,
    item_brand: ITEM_BRAND,
    item_category: "equipment",
    item_category2: offering.category,
    item_category3: offering.audience,
    ...(pkg ? { item_variant: pkg.title } : {}),
    ...(offering.city ? { location_id: offering.city } : {}),
    price: round2(price),
    quantity: 1,
    google_business_vertical: "retail",
    ...extra,
  };
}

/**
 * Serialized onto list cards as `data-ga-item` so the click/visibility
 * runtime can report select_item / view_item_list without wiring callbacks.
 */
export function gaItemAttr(item: AnalyticsItem): string {
  return JSON.stringify(item);
}
