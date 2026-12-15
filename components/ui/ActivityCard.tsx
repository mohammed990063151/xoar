"use client";

import Link from "next/link";
import { useMemo } from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { cn } from "@/lib/cn";
import { ActivityBadgeRibbon } from "@/components/ui/ActivityBadgeRibbon";
import type { RecommendationHighlightVariant } from "@/components/ui/RecommendationHighlightBadge";
import { ACTIVITY_FALLBACK_IMAGE } from "@/lib/activity";
import { ActivityPriceDisplay } from "@/components/ui/ActivityPriceDisplay";
import { ActivityCardMediaSlider } from "@/components/ui/ActivityCardMediaSlider";
import type { ActivityCardMediaSlide } from "@/components/ui/ActivityCardMediaSlider";
import { ActivityCardMediaOverlays } from "@/components/features/ActivityCardMediaOverlays";
import { ActivityOfferPeriod } from "@/components/features/ActivityOfferPeriod";
import { BookingCountdown } from "@/components/features/BookingCountdown";
import type { ActivityCardSocialProofData } from "@/types/activity-card-social";
import { useWishlist } from "@/hooks/useWishlist";
import type { Locale } from "@/lib/i18n";
import { localizedPath } from "@/lib/i18n";
import { gaItemAttr, ITEM_BRAND, itemId } from "@/lib/analytics/items";
import { ANALYTICS_CURRENCY, safeTrack, track } from "@/lib/analytics/track";
import type { AnalyticsItem } from "@/lib/analytics/events";
import { parsePriceAmount } from "@/lib/booking";

/** GA4 item serialized on the card (read by AnalyticsRuntime for view_item_list / select_item). */
function activityCardGaItem(activity: ActivityCardData): string {
  const price = parsePriceAmount(activity.price);
  const compare = parsePriceAmount(activity.comparePrice);
  return gaItemAttr({
    item_id: activity.id != null ? itemId.activity(activity.id) : `activity_${activity.slug}`,
    item_name: activity.title,
    item_brand: ITEM_BRAND,
    item_category: "activity",
    ...(activity.badge ? { item_category2: activity.badge } : {}),
    ...(activity.city || activity.location ? { item_category3: activity.city ?? activity.location } : {}),
    price,
    ...(compare > price ? { discount: Math.round((compare - price) * 100) / 100 } : {}),
    quantity: 1,
    google_business_vertical: "retail",
  });
}

function trackWishlistAdd(gaItem: string): void {
  safeTrack(() => {
    const item = JSON.parse(gaItem) as AnalyticsItem;
    track("add_to_wishlist", {
      ecommerce: { currency: ANALYTICS_CURRENCY, value: item.price ?? 0, items: [item] },
    });
  });
}

export interface ActivityCardData {
  /** Activity id — used for the analytics/Merchant item id (activity_{id}). */
  readonly id?: number;
  readonly city?: string;
  readonly slug: string;
  readonly title: string;
  readonly description: string;
  readonly image: string;
  readonly organizer?: string;
  readonly location?: string;
  readonly eventDate?: string;
  readonly price?: string;
  readonly comparePrice?: string;
  readonly originalPrice?: string;
  readonly activeCoupon?: {
    readonly code?: string;
    readonly label?: string | null;
    readonly badge?: string;
  } | null;
  readonly shortLabel?: string;
  readonly badge?: string;
  readonly badgeLabel?: string;
  readonly rating?: number;
  readonly reviewsCount?: number;
  readonly socialProofCard?: ActivityCardSocialProofData | null;
  readonly offerPeriod?: string;
  readonly offerPeriodActive?: boolean;
  readonly showWishlist?: boolean;
  readonly cardHighlight?: {
    label: string;
    hint?: string | null;
    variant?: RecommendationHighlightVariant;
  } | null;
  readonly endsAt?: string;
  readonly showCountdown?: boolean;
  readonly mediaSlides?: readonly ActivityCardMediaSlide[];
  readonly promoVideoUrl?: string;
}

interface ActivityCardProps {
  readonly locale: Locale;
  readonly activity: ActivityCardData;
  readonly bookCta: string;
  readonly bookHref?: string;
  /** Detail page path (locale-aware via localizedPath). Defaults to /activities/{slug}. */
  readonly detailHref?: string;
  readonly className?: string;
  readonly onBook?: () => void;
  readonly showWishlist?: boolean;
  /** In-card recommendation tag e.g. «الأكثر حجزاً» */
  readonly highlightLabel?: string;
  readonly highlightVariant?: RecommendationHighlightVariant;
  readonly highlightHint?: string;
  readonly showSocialProof?: boolean;
  /** Minimal listing card: title, price, place, date and the book button only. */
  readonly compact?: boolean;
  readonly showCountdown?: boolean;
  readonly imagePriority?: boolean;
}

function IconPin({ className }: { readonly className?: string }): React.ReactElement {
  return (
    <svg className={className} viewBox="0 0 20 20" fill="none" aria-hidden>
      <path
        d="M10 17s5-4.5 5-9a5 5 0 1 0-10 0c0 4.5 5 9 5 9Z"
        stroke="currentColor"
        strokeWidth="1.4"
      />
      <circle cx="10" cy="8" r="1.8" fill="currentColor" />
    </svg>
  );
}

function IconCalendar({ className }: { readonly className?: string }): React.ReactElement {
  return (
    <svg className={className} viewBox="0 0 20 20" fill="none" aria-hidden>
      <rect x="3" y="4.5" width="14" height="12" rx="2" stroke="currentColor" strokeWidth="1.4" />
      <path d="M3 8.5h14M7 2.5v3M13 2.5v3" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  );
}

export function ActivityCard({
  locale,
  activity,
  bookCta,
  bookHref,
  detailHref,
  className,
  onBook,
  showWishlist = true,
  highlightLabel,
  highlightVariant = "trending",
  highlightHint,
  showSocialProof = true,
  compact = false,
  showCountdown = false,
  imagePriority = false,
}: ActivityCardProps): React.ReactElement {
  const router = useRouter();
  const { toggle, has } = useWishlist();
  const path = localizedPath(
    locale,
    detailHref ?? bookHref ?? `/activities/${activity.slug}`,
  );
  const ctaPath = bookHref ? localizedPath(locale, bookHref) : path;
  const slideUrl = (url: string) => typeof url === "string" && url.trim() !== "";
  const fromMedia = (activity.mediaSlides ?? []).filter((s) => slideUrl(s.url));
  const slides =
    fromMedia.length > 0
      ? fromMedia
      : [
          {
            type: "image" as const,
            url: slideUrl(activity.image) ? activity.image.trim() : ACTIVITY_FALLBACK_IMAGE,
          },
        ];
  const wished = has(activity.slug);
  const ar = locale === "ar";
  const highlightLabelResolved = highlightLabel ?? activity.cardHighlight?.label;
  const highlightHintResolved = highlightHint ?? activity.cardHighlight?.hint ?? undefined;
  const highlightVariantResolved = (activity.cardHighlight?.variant ??
    highlightVariant) as RecommendationHighlightVariant;
  const wishlistVisible = showWishlist && (activity.showWishlist ?? true);
  const proofOn = showSocialProof && activity.socialProofCard?.show;
  const cardRating =
    proofOn && typeof activity.socialProofCard?.rating === "number"
      ? activity.socialProofCard.rating
      : null;
  const monthlyBookings = proofOn ? (activity.socialProofCard?.monthlyBookings ?? 0) : 0;
  const offerPeriod =
    activity.offerPeriod?.trim() ||
    (proofOn ? activity.socialProofCard?.offerPeriod?.trim() : "") ||
    "";
  const offerPeriodActive = Boolean(activity.offerPeriodActive);
  const periodHint =
    highlightHintResolved?.trim() && highlightHintResolved.trim() !== offerPeriod
      ? highlightHintResolved.trim()
      : "";
  const periodLabel = offerPeriod || periodHint;
  const hasPriceStats = !compact && (cardRating !== null || monthlyBookings > 0 || Boolean(periodLabel));
  const hasCoupon = Boolean(activity.activeCoupon);
  const hasPrice = Boolean(activity.price?.trim());
  const urgencyMessage =
    !compact && proofOn && activity.socialProofCard?.urgency?.show
      ? activity.socialProofCard.urgency.message?.trim()
      : "";
  const statChipClass =
    "inline-flex items-center gap-1 rounded-full border border-white/15 bg-black/55 px-2 py-0.5 text-[10px] font-semibold text-white shadow-sm backdrop-blur-md";

  const bookButtonClass =
    "flex w-full items-center justify-center rounded-xl bg-gradient-to-l from-brand-purple via-brand-purple to-brand-teal py-2.5 text-sm font-semibold text-white shadow-[0_6px_20px_rgba(99,102,241,0.3)] transition hover:brightness-110";

  const goToDetail = () => router.push(path);
  const gaItem = useMemo(() => activityCardGaItem(activity), [activity]);

  return (
    <motion.div
      data-ga-item={gaItem}
      className={cn("gradient-border group h-full", className)}
      whileHover={{ y: -6, scale: 1.01 }}
      transition={{ type: "spring", stiffness: 320, damping: 22 }}
    >
      <div className="inner flex h-full flex-col overflow-hidden">
        <div className="relative w-full shrink-0">
          <ActivityCardMediaSlider
            slides={slides}
            title={activity.title}
            locale={locale}
            onSlideClick={goToDetail}
            imagePriority={imagePriority}
          />

          <ActivityBadgeRibbon
            badge={activity.badge}
            badgeLabel={activity.badgeLabel}
            locale={locale}
          />

          {wishlistVisible ? (
            <button
              type="button"
              data-track={wished ? "activity_card_wishlist_remove" : "activity_card_wishlist_add"}
              data-ga-select="off"
              onClick={(e) => {
                e.preventDefault();
                if (!wished) trackWishlistAdd(gaItem);
                toggle(activity.slug);
              }}
              className={cn(
                "absolute end-3 top-3 z-30 flex h-8 w-8 items-center justify-center rounded-full border backdrop-blur-md transition",
                wished
                  ? "border-brand-purple/50 bg-brand-purple/25 text-purple-ink"
                  : "border-white/20 bg-black/40 text-white hover:bg-black/60",
              )}
              aria-pressed={wished}
              aria-label={ar ? "أضف للمفضلة" : "Add to wishlist"}
            >
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill={wished ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.8">
                <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
              </svg>
            </button>
          ) : null}

          <ActivityCardMediaOverlays
            locale={locale}
            socialProof={activity.socialProofCard}
            showSocialProof={showSocialProof && !compact}
            highlightLabel={compact ? undefined : highlightLabelResolved}
            highlightVariant={highlightVariantResolved}
          />

          {hasPrice || hasPriceStats ? (
            <div className="activity-card-price-strip pointer-events-none absolute inset-x-0 bottom-0 z-10 border-t border-white/10 bg-gradient-to-t from-[#05050c] to-[#05050c]/85 px-3 py-2 backdrop-blur-sm">
              <div className="flex items-end gap-2">
                {hasPrice ? (
                  <div className="flex min-w-0 flex-col gap-1">
                    <ActivityPriceDisplay
                      locale={locale}
                      price={activity.price}
                      comparePrice={hasCoupon ? activity.comparePrice : undefined}
                      showCompare={hasCoupon}
                      size="md"
                    />
                    {activity.activeCoupon?.badge ? (
                      <span className="w-fit rounded-full border border-brand-teal/35 bg-brand-teal/15 px-2 py-0.5 text-[9px] font-semibold text-teal-ink">
                        {activity.activeCoupon.badge}
                      </span>
                    ) : null}
                  </div>
                ) : null}
                {hasPriceStats ? (
                  <div className="ms-auto flex min-w-0 flex-wrap items-center justify-end gap-1">
                    {cardRating !== null ? (
                      <span className={cn(statChipClass, "text-purple-ink")}>
                        <span aria-hidden>★</span>
                        {cardRating.toFixed(1)}/5
                      </span>
                    ) : null}
                    {monthlyBookings > 0 ? (
                      <span className={cn(statChipClass, "font-medium text-slate-200")}>
                        {ar ? `حجز هذا الشهر: ${monthlyBookings}` : `Booked: ${monthlyBookings}`}
                      </span>
                    ) : null}
                    {periodLabel ? (
                      offerPeriod ? (
                        <ActivityOfferPeriod
                          locale={locale}
                          offerPeriod={offerPeriod}
                          active={offerPeriodActive}
                          variant="card"
                        />
                      ) : (
                        <span className={cn(statChipClass, "border-brand-purple/30 text-purple-ink")}>
                          {periodLabel}
                        </span>
                      )
                    ) : null}
                  </div>
                ) : null}
              </div>
            </div>
          ) : null}
        </div>

        <div className="flex flex-1 flex-col justify-start gap-1.5 p-3">
          {!compact && activity.shortLabel ? (
            <span className="w-fit rounded-full border border-brand-purple/30 bg-brand-purple/10 px-2.5 py-0.5 text-[10px] font-medium text-purple-ink">
              {activity.shortLabel}
            </span>
          ) : null}

          <Link href={path} data-track="activity_card_title">
            <h3 className="line-clamp-2 text-sm font-bold leading-snug text-white transition group-hover:text-purple-ink sm:text-base">
              {activity.title}
            </h3>
          </Link>

          {!compact && activity.description?.trim() ? (
            <p className="line-clamp-2 text-xs leading-relaxed text-slate-300/90">
              {activity.description.trim()}
            </p>
          ) : null}

          <div className="flex flex-wrap gap-x-2 gap-y-0.5 text-[11px] text-slate-400">
            {activity.location ? (
              <span className="inline-flex items-center gap-1">
                <IconPin className="h-3.5 w-3.5 text-purple-ink" />
                {activity.location}
              </span>
            ) : null}
            {activity.eventDate ? (
              <span className="inline-flex items-center gap-1">
                <IconCalendar className="h-3.5 w-3.5 text-purple-ink" />
                {activity.eventDate}
              </span>
            ) : null}
          </div>

          {urgencyMessage ? (
            <p className="text-[10px] font-bold text-purple-ink">
              <span className="inline-flex items-center gap-1 rounded-full border border-brand-purple/40 bg-brand-purple/15 px-2 py-0.5">
                <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-brand-purple" aria-hidden />
                {urgencyMessage}
              </span>
            </p>
          ) : null}

          {!compact && showCountdown && activity.showCountdown && activity.endsAt ? (
            <BookingCountdown
              endsAt={activity.endsAt}
              enabled
              locale={locale}
              compact
            />
          ) : null}

          {onBook ? (
            <button type="button" onClick={onBook} data-track="activity_card_book" className={cn(bookButtonClass, "mt-auto pt-1")}>
              {bookCta}
            </button>
          ) : (
            <Link href={ctaPath} data-track="activity_card_book" className={cn(bookButtonClass, "mt-auto pt-1")}>
              {bookCta}
            </Link>
          )}
        </div>
      </div>
    </motion.div>
  );
}
