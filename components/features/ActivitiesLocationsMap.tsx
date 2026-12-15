"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { LatLngExpression, Map as LeafletMap } from "leaflet";
import Link from "next/link";
import { activityImageUrl } from "@/lib/activity";
import { getApiBaseUrl } from "@/lib/api-base";
import { localizedPath, type Locale } from "@/lib/i18n";
import type { Activity } from "@/types/api";
import "leaflet/dist/leaflet.css";

export type ActivityMapPin = {
  slug: string;
  title: string;
  lat: number;
  lng: number;
  image: string;
  price?: string;
  location?: string;
};

function toMapPins(activities: Activity[]): ActivityMapPin[] {
  return activities.flatMap((a): ActivityMapPin[] => {
    const lat = a.latitude ?? null;
    const lng = a.longitude ?? null;
    if (lat == null || lng == null || Number.isNaN(lat) || Number.isNaN(lng)) {
      return [];
    }
    return [
      {
        slug: a.slug,
        title: a.title,
        lat,
        lng,
        image: activityImageUrl(a),
        price: a.price,
        location: a.location ?? a.city,
      },
    ];
  });
}

function pinsFromMapApi(
  items: {
    slug: string;
    title: string;
    latitude: number;
    longitude: number;
    image?: string;
    price?: string;
    shortLabel?: string;
  }[],
): ActivityMapPin[] {
  return items.map((item) => ({
    slug: item.slug,
    title: item.title,
    lat: item.latitude,
    lng: item.longitude,
    image: item.image ?? "",
    price: item.price,
    location: item.shortLabel,
  }));
}

const DEFAULT_CENTER: [number, number] = [24.7136, 46.6753];

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

interface ActivitiesLocationsMapProps {
  readonly locale: Locale;
  readonly activities?: readonly Activity[];
  readonly enabled?: boolean;
}

export function ActivitiesLocationsMap({
  locale,
  activities = [],
  enabled = true,
}: ActivitiesLocationsMapProps): React.ReactElement | null {
  const ar = locale === "ar";
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<LeafletMap | null>(null);
  const [apiPins, setApiPins] = useState<ActivityMapPin[]>([]);
  const [mapReady, setMapReady] = useState(false);

  const pinsFromList = useMemo(() => toMapPins([...activities]), [activities]);
  const pins = pinsFromList.length > 0 ? pinsFromList : apiPins;

  useEffect(() => {
    if (!enabled) return;

    const fromList = toMapPins([...activities]);
    if (fromList.length > 0) {
      setApiPins([]);
      return;
    }

    fetch(`${getApiBaseUrl()}/api/activities/${locale}/map`, {
      headers: { Accept: "application/json" },
    })
      .then((r) => r.json())
      .then((json: { data?: Parameters<typeof pinsFromMapApi>[0] }) => {
        setApiPins(pinsFromMapApi(json.data ?? []));
      })
      .catch(() => setApiPins([]));
  }, [locale, enabled, activities]);

  useEffect(() => {
    if (!enabled || pins.length === 0) {
      setMapReady(false);
      return;
    }

    let cancelled = false;
    const timeouts: ReturnType<typeof setTimeout>[] = [];

    const safeInvalidate = (map: LeafletMap) => {
      if (cancelled || mapRef.current !== map) return;

      const container = map.getContainer();
      if (!container?.isConnected) return;

      try {
        map.invalidateSize();
      } catch {
        // Map was torn down while timers were pending.
      }
    };

    void import("leaflet").then((L) => {
      if (cancelled || !containerRef.current) return;

      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }

      const map = L.map(containerRef.current, {
        scrollWheelZoom: true,
        zoomControl: true,
      });

      mapRef.current = map;

      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: "&copy; OpenStreetMap",
        maxZoom: 18,
      }).addTo(map);

      const bounds: LatLngExpression[] = [];

      for (const pin of pins) {
        bounds.push([pin.lat, pin.lng]);
        const href = localizedPath(locale, `/activities/${pin.slug}`);
        const imgSrc = pin.image || "/images/xora-logo.png";

        const icon = L.divIcon({
          className: "activity-map-pin-icon",
          html: `<div class="activity-map-pin-wrap"><div class="activity-map-pin" title="${escapeHtml(pin.title)}"><img src="${escapeHtml(imgSrc)}" alt="" /></div><span class="activity-map-pin-label">${escapeHtml(pin.title)}</span></div>`,
          iconSize: [76, 76],
          iconAnchor: [38, 38],
          popupAnchor: [0, -40],
        });

        const dir = locale === "ar" ? "rtl" : "ltr";
        const ctaLabel = locale === "ar" ? "عرض التفاصيل" : "View details";
        const perPerson = locale === "ar" ? "للشخص" : "per person";
        const popupHtml = `
          <div class="activity-map-popup" dir="${dir}">
            <a href="${href}" class="activity-map-popup-link">
              <div class="activity-map-popup-media">
                <img src="${escapeHtml(imgSrc)}" alt="" class="activity-map-popup-img" />
              </div>
              <div class="activity-map-popup-content">
                <h3 class="activity-map-popup-title">${escapeHtml(pin.title)}</h3>
                ${
                  pin.location
                    ? `<p class="activity-map-popup-loc"><span class="activity-map-popup-pin" aria-hidden="true">📍</span>${escapeHtml(pin.location)}</p>`
                    : ""
                }
                <div class="activity-map-popup-footer">
                  ${
                    pin.price
                      ? `<div class="activity-map-popup-price-wrap"><span class="activity-map-popup-price">${escapeHtml(pin.price)}</span><span class="activity-map-popup-per">${perPerson}</span></div>`
                      : "<span></span>"
                  }
                  <span class="activity-map-popup-cta">${ctaLabel}</span>
                </div>
              </div>
            </a>
          </div>
        `;

        L.marker([pin.lat, pin.lng], { icon })
          .addTo(map)
          .bindPopup(popupHtml, {
            maxWidth: 300,
            minWidth: 260,
            className: "activity-map-popup-wrap",
          });
      }

      if (bounds.length === 1) {
        map.setView(bounds[0], 12);
      } else if (bounds.length > 1) {
        map.fitBounds(L.latLngBounds(bounds), { padding: [48, 48], maxZoom: 12 });
      } else {
        map.setView(DEFAULT_CENTER, 6);
      }

      requestAnimationFrame(() => {
        safeInvalidate(map);
        if (!cancelled) setMapReady(true);
      });

      timeouts.push(setTimeout(() => safeInvalidate(map), 200));
      timeouts.push(setTimeout(() => safeInvalidate(map), 600));
    });

    return () => {
      cancelled = true;
      timeouts.forEach(clearTimeout);
      setMapReady(false);
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
    };
  }, [enabled, pins, locale]);

  useEffect(() => {
    if (!containerRef.current || !mapRef.current) return;
    const map = mapRef.current;
    const ro = new ResizeObserver(() => {
      if (mapRef.current !== map) return;
      try {
        map.invalidateSize();
      } catch {
        // ignore
      }
    });
    ro.observe(containerRef.current);
    return () => ro.disconnect();
  }, [mapReady]);

  if (!enabled) return null;

  if (pins.length === 0) {
    return (
      <section className="rounded-2xl border border-white/10 bg-slate-950/60 px-5 py-8 text-center">
        <h2 className="text-lg font-bold text-white">
          {ar ? "خريطة الأنشطة" : "Activities map"}
        </h2>
        <p className="mt-2 text-sm text-slate-500">
          {ar
            ? "لا توجد أنشطة بموقع محدد. من لوحة الإدارة: عدّل النشاط ← الموقع على الخريطة."
            : "No geolocated activities yet. In admin: edit activity → map location."}
        </p>
      </section>
    );
  }

  return (
    <section className="overflow-hidden rounded-[1.5rem] border border-brand-teal/20 bg-slate-950/80">
      <div className="border-b border-white/10 px-5 py-4">
        <h2 className="text-lg font-bold text-white">
          {ar ? "خريطة الأنشطة" : "Activities map"}
        </h2>
        <p className="mt-1 text-sm text-slate-400">
          {ar
            ? `${pins.length} نشاط — اضغط الصورة للتفاصيل`
            : `${pins.length} activities — tap a photo for details`}
        </p>
      </div>
      <div
        ref={containerRef}
        className="activity-map-canvas relative h-[min(460px,60vh)] w-full min-h-[300px] sm:h-[540px]"
        role="application"
        aria-label={ar ? "خريطة مواقع الأنشطة" : "Activities location map"}
      />
      {!mapReady ? (
        <p className="border-t border-white/10 px-5 py-3 text-center text-xs text-slate-500">
          {ar ? "جاري تحميل الخريطة…" : "Loading map…"}
        </p>
      ) : null}
      <ul className="flex gap-3 overflow-x-auto border-t border-white/10 px-4 py-4 sm:gap-4">
        {pins.map((pin) => (
          <li key={pin.slug} className="shrink-0">
            <Link
              href={localizedPath(locale, `/activities/${pin.slug}`)}
              className="group flex w-60 items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.03] p-2.5 transition hover:border-brand-teal/50 hover:bg-brand-teal/5"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={pin.image || "/images/xora-logo.png"}
                alt={pin.title}
                className="h-20 w-20 shrink-0 rounded-xl object-cover transition group-hover:scale-[1.03]"
              />
              <span className="min-w-0">
                <span className="line-clamp-2 block text-sm font-bold leading-snug text-white">
                  {pin.title}
                </span>
                {pin.price ? (
                  <span className="mt-1 block text-sm font-bold text-teal-ink">{pin.price}</span>
                ) : null}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
