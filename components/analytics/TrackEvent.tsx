"use client";

import { useEffect } from "react";
import type { AnalyticsEventName, AnalyticsEventParams } from "@/lib/analytics/events";
import { safeTrack, track } from "@/lib/analytics/track";

interface TrackEventProps<K extends AnalyticsEventName> {
  readonly event: K;
  readonly params: AnalyticsEventParams[K];
  /** Change this to fire again (e.g. the slug); defaults to the event name. */
  readonly dedupeKey?: string;
}

/**
 * Fire one analytics event when a (server-rendered) page mounts.
 * Usage in a Server Component:
 *   <TrackEvent event="view_item" params={{ ecommerce: {…}, booking_type: "activity" }} />
 */
export function TrackEvent<K extends AnalyticsEventName>({
  event,
  params,
  dedupeKey,
}: TrackEventProps<K>): null {
  const key = dedupeKey ?? event;
  useEffect(() => {
    // Wait for page_data (pushed 50ms after navigation) so view events carry page context.
    const id = window.setTimeout(() => safeTrack(() => track(event, params)), 120);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- params are serialized server props; key controls re-firing.
  }, [key]);
  return null;
}
