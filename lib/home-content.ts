import { cache } from "react";
import { getDictionary } from "@/lib/dictionary";
import type { Dictionary } from "@/lib/dictionary";
import type { Locale } from "@/lib/i18n";
import { laravelFetch } from "@/lib/laravel-fetch";
import { skipApiDuringBuild } from "@/lib/skip-api-during-build";
import { normalizeStorageImageUrl } from "@/lib/image-url";
import { eventGallery } from "@/lib/event-gallery";
import {
  normalizeMediaUrl,
  optimizePosterUrl,
  sanitizeHeroVideoUrl,
} from "@/lib/media-url";
import type { ActivityCardData } from "@/components/ui/ActivityCard";
import { normalizeActivityFromApi, toActivityCardData } from "@/lib/activity";
import type { Activity } from "@/types/api";

export type HomeHero = Dictionary["hero"] & {
  videoUrl?: string;
  videoUrlMobile?: string;
  videoPoster?: string;
  gallery?: string[];
};

export type HeroShowcaseGroupKey = "services" | "activities" | "events";

export interface HeroShowcaseItem {
  slug: string;
  title: string;
  subtitle: string;
  image: string;
  href: string;
}

export interface HeroShowcaseGroup {
  key: HeroShowcaseGroupKey;
  label: string;
  href: string;
  items: HeroShowcaseItem[];
}

export interface HeroShowcase {
  enabled: boolean;
  autoplay: boolean;
  intervalSeconds: number;
  groups: HeroShowcaseGroup[];
}

export interface HeroGalleryCopy {
  eyebrow: string;
  title: string;
  subtitle: string;
}

export interface HomeWork {
  slug: string;
  title: string;
  description: string;
  image: string;
  filter?: string;
  filterLabel?: string;
}

export interface WorksSectionCopy {
  title: string;
  subtitle: string;
}

export interface OwnedActivitiesSectionCopy {
  title: string;
  subtitle: string;
}

export interface PartnersSectionCopy {
  eyebrow?: string;
  title: string;
  subtitle: string;
}

export interface HomeContactCopy {
  eyebrow: string;
  title: string;
  subtitle: string;
}

export interface HomePartner {
  id: number;
  name: string;
  logo: string;
  website?: string;
}

export type HomePromoLinkType = "activity" | "event" | "service" | "url";

export interface HomePromoSlide {
  id: number;
  title: string;
  subtitle: string;
  image: string;
  linkType: HomePromoLinkType;
  linkTarget: string;
  durationSeconds: number;
  href: string;
}

export interface EntertainmentActivitiesSectionCopy {
  title: string;
  subtitle: string;
  eventRequestCta?: string;
}

export interface HomeContent {
  hero: HomeHero;
  heroShowcase: HeroShowcase;
  promoSlides: HomePromoSlide[];
  heroGallery: HeroGalleryCopy;
  galleryImages: string[];
  worksSection: WorksSectionCopy;
  works: HomeWork[];
  ownedActivitiesSection: OwnedActivitiesSectionCopy;
  ownedActivities: ActivityCardData[];
  entertainmentActivitiesSection: EntertainmentActivitiesSectionCopy;
  /** From `/api/site/{locale}/home`, in the dashboard display order (sort_order). */
  entertainmentActivities: Activity[];
  partnersSection: PartnersSectionCopy;
  partners: HomePartner[];
  homeContact: HomeContactCopy;
  achievements: Dictionary["achievements"];
}

type HomeApiPayload = {
  hero?: Partial<HomeHero> & Record<string, unknown>;
  heroShowcase?: Partial<HeroShowcase> & { groups?: unknown };
  promoSlides?: HomePromoSlide[];
  worksSection?: Partial<WorksSectionCopy>;
  ownedActivitiesSection?: Partial<OwnedActivitiesSectionCopy>;
  achievements?: Partial<Dictionary["achievements"]>;
  works?: HomeWork[];
  ownedActivities?: Activity[];
  entertainmentActivitiesSection?: Partial<EntertainmentActivitiesSectionCopy>;
  entertainmentActivities?: Activity[];
  partnersSection?: Partial<PartnersSectionCopy>;
  partners?: HomePartner[];
  homeContact?: Partial<HomeContactCopy>;
};

function nonEmpty(value: unknown): string | undefined {
  return typeof value === "string" && value.trim().length > 0 ? value.trim() : undefined;
}

function mediaUrl(value: unknown): string | undefined {
  const raw = nonEmpty(value);
  if (!raw) return undefined;
  return normalizeMediaUrl(raw);
}

function pickHero(raw?: HomeApiPayload["hero"] & Record<string, unknown>): Partial<HomeHero> {
  if (!raw) return {};

  const videoRaw = raw.videoUrl ?? raw.video_url;
  const videoMobileRaw = raw.videoUrlMobile ?? raw.video_url_mobile;
  const posterRaw = raw.videoPoster ?? raw.video_poster;

  return {
    title: nonEmpty(raw.title),
    titleHighlight: nonEmpty(raw.titleHighlight),
    titleEnd: nonEmpty(raw.titleEnd),
    subtitle: nonEmpty(raw.subtitle),
    primaryCta: nonEmpty(raw.primaryCta),
    secondaryCta: nonEmpty(raw.secondaryCta),
    videoUrl: sanitizeHeroVideoUrl(mediaUrl(videoRaw)),
    videoUrlMobile: sanitizeHeroVideoUrl(mediaUrl(videoMobileRaw)),
    videoPoster: optimizePosterUrl(mediaUrl(posterRaw)),
    gallery: mapGalleryImages(raw.gallery),
  };
}

function mapGalleryImages(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];

  return raw
    .map((item) => mediaUrl(item))
    .filter((url): url is string => Boolean(url));
}

function heroGalleryCopy(dict: Dictionary): HeroGalleryCopy {
  return dict.heroGallery as HeroGalleryCopy;
}

function worksSectionCopy(api: HomeApiPayload, dict: Dictionary): WorksSectionCopy {
  return {
    title: nonEmpty(api.worksSection?.title) ?? dict.pages.works.title,
    subtitle: nonEmpty(api.worksSection?.subtitle) ?? dict.pages.works.intro,
  };
}

function fallbackWorks(locale: Locale): HomeWork[] {
  return eventGallery.slice(0, 6).map((event) => ({
    slug: event.id,
    title: locale === "ar" ? event.titleAr : event.titleEn,
    description: locale === "ar" ? event.descAr : event.descEn,
    image: event.image,
    filter: event.filter,
    filterLabel:
      locale === "ar"
        ? event.filter === "individual"
          ? "أفراد"
          : event.filter === "exhibitions"
            ? "معارض"
            : "ترفيه"
        : event.filter === "individual"
          ? "Individuals"
          : event.filter === "exhibitions"
            ? "Exhibitions"
            : "Entertainment",
  }));
}

function resolveWorks(locale: Locale, raw?: HomeWork[]): HomeWork[] {
  const mapped = mapWorks(raw);
  return mapped.length > 0 ? mapped : fallbackWorks(locale);
}

function ownedActivitiesSectionCopy(
  api: HomeApiPayload,
  dict: Dictionary,
): OwnedActivitiesSectionCopy {
  const fallback = dict.ownedActivitiesSection as OwnedActivitiesSectionCopy;

  return {
    title: nonEmpty(api.ownedActivitiesSection?.title) ?? fallback.title,
    subtitle: nonEmpty(api.ownedActivitiesSection?.subtitle) ?? fallback.subtitle,
  };
}

function entertainmentActivitiesSectionCopy(
  api: HomeApiPayload,
  locale: Locale,
): EntertainmentActivitiesSectionCopy {
  const ar = locale === "ar";
  const fallback = getDictionary(locale).entertainmentActivitiesSection;
  return {
    title:
      nonEmpty(api.entertainmentActivitiesSection?.title) ??
      (ar ? "الأنشطة الترفيهية" : "Entertainment activities"),
    subtitle:
      nonEmpty(api.entertainmentActivitiesSection?.subtitle) ??
      (ar
        ? "اكتشف تجارب حصرية واحجز مكانك خلال ثوانٍ"
        : "Discover exclusive experiences and book in seconds"),
    eventRequestCta:
      nonEmpty(
        (api.entertainmentActivitiesSection as { eventRequestCta?: string } | undefined)
          ?.eventRequestCta,
      ) ?? fallback.eventRequestCta,
  };
}

function partnersSectionCopy(api: HomeApiPayload, dict: Dictionary): PartnersSectionCopy {
  const fallback = dict.partnersSection as PartnersSectionCopy;

  return {
    eyebrow: nonEmpty(api.partnersSection?.eyebrow) ?? fallback.eyebrow,
    title: nonEmpty(api.partnersSection?.title) ?? fallback.title,
    subtitle: nonEmpty(api.partnersSection?.subtitle) ?? fallback.subtitle,
  };
}

function homeContactCopy(api: HomeApiPayload, dict: Dictionary): HomeContactCopy {
  const fallback = dict.homeContact as HomeContactCopy;

  return {
    eyebrow: nonEmpty(api.homeContact?.eyebrow) ?? fallback.eyebrow,
    title: nonEmpty(api.homeContact?.title) ?? fallback.title,
    subtitle: nonEmpty(api.homeContact?.subtitle) ?? fallback.subtitle,
  };
}

function mapPartners(raw?: HomePartner[]): HomePartner[] {
  if (!raw?.length) return [];

  return raw.map((p) => ({
    id: p.id,
    name: p.name,
    logo: p.logo ? normalizeStorageImageUrl(p.logo) : "",
    website: p.website,
  }));
}

function mapActivityCards(raw?: Activity[]): ActivityCardData[] {
  if (!raw?.length) return [];

  return raw.map((item) => toActivityCardData(normalizeActivityFromApi(item)));
}

function mapActivities(raw?: Activity[]): Activity[] {
  if (!raw?.length) return [];

  return raw.map((item) => normalizeActivityFromApi(item));
}

function emptyHeroShowcase(): HeroShowcase {
  return {
    enabled: false,
    autoplay: true,
    intervalSeconds: 5,
    groups: [],
  };
}

function isShowcaseGroupKey(value: unknown): value is HeroShowcaseGroupKey {
  return value === "services" || value === "activities" || value === "events";
}

function mapHeroShowcase(raw?: HomeApiPayload["heroShowcase"]): HeroShowcase {
  if (!raw || raw.enabled === false) {
    return emptyHeroShowcase();
  }

  const groups = Array.isArray(raw.groups) ? raw.groups : [];
  const mapped = groups
    .map((group) => {
      if (!group || typeof group !== "object") return null;
      const row = group as Partial<HeroShowcaseGroup>;
      if (!isShowcaseGroupKey(row.key)) return null;

      const items = Array.isArray(row.items)
        ? row.items
            .map((item) => {
              const title = nonEmpty(item?.title);
              const href = nonEmpty(item?.href);
              const slug = nonEmpty(item?.slug);
              if (!title || !href || !slug) return null;

              return {
                slug,
                title,
                subtitle: nonEmpty(item.subtitle) ?? "",
                image: mediaUrl(item.image) ?? "",
                href,
              };
            })
            .filter((item): item is HeroShowcaseItem => item !== null)
        : [];

      if (items.length === 0) return null;

      return {
        key: row.key,
        label: nonEmpty(row.label) ?? row.key,
        href: nonEmpty(row.href) ?? items[0].href,
        items,
      };
    })
    .filter((group): group is HeroShowcaseGroup => group !== null);

  const interval = typeof raw.intervalSeconds === "number" ? raw.intervalSeconds : 5;

  return {
    enabled: mapped.length > 0,
    autoplay: raw.autoplay !== false,
    intervalSeconds: Math.min(12, Math.max(3, interval)),
    groups: mapped,
  };
}

function mapPromoSlides(raw?: HomePromoSlide[]): HomePromoSlide[] {
  if (!raw?.length) return [];

  return raw
    .map((slide) => {
      const image = mediaUrl(slide.image) ?? "";
      const title = nonEmpty(slide.title) ?? "";
      if (!image || !title) return null;

      const duration = typeof slide.durationSeconds === "number" ? slide.durationSeconds : 6;

      return {
        id: typeof slide.id === "number" ? slide.id : 0,
        title,
        subtitle: nonEmpty(slide.subtitle) ?? "",
        image,
        linkType: (slide.linkType as HomePromoLinkType) ?? "url",
        linkTarget: nonEmpty(slide.linkTarget) ?? "",
        durationSeconds: Math.min(30, Math.max(3, duration)),
        href: nonEmpty(slide.href) ?? "",
      };
    })
    .filter((slide): slide is HomePromoSlide => slide !== null && Boolean(slide.href));
}

function mapWorks(raw?: HomeWork[]): HomeWork[] {
  if (!raw?.length) return [];

  return raw.map((item) => ({
    slug: item.slug,
    title: item.title,
    description: item.description,
    image: item.image ? normalizeStorageImageUrl(item.image) : "",
    filter: item.filter,
    filterLabel: item.filterLabel,
  }));
}

function mergeHome(locale: Locale, api: HomeApiPayload): HomeContent {
  const dict = getDictionary(locale);

  const hero = { ...dict.hero, ...pickHero(api.hero) };
  hero.videoUrl = sanitizeHeroVideoUrl(hero.videoUrl);
  hero.videoUrlMobile = sanitizeHeroVideoUrl(hero.videoUrlMobile);
  hero.videoPoster = optimizePosterUrl(hero.videoPoster) ?? hero.videoPoster;

  return {
    hero,
    heroShowcase: mapHeroShowcase(api.heroShowcase),
    promoSlides: mapPromoSlides(api.promoSlides),
    heroGallery: heroGalleryCopy(dict),
    galleryImages: hero.gallery ?? [],
    worksSection: worksSectionCopy(api, dict),
    works: resolveWorks(locale, api.works),
    ownedActivitiesSection: ownedActivitiesSectionCopy(api, dict),
    ownedActivities: mapActivityCards(api.ownedActivities),
    entertainmentActivitiesSection: entertainmentActivitiesSectionCopy(api, locale),
    entertainmentActivities: mapActivities(
      api.entertainmentActivities?.length
        ? api.entertainmentActivities
        : api.ownedActivities,
    ),
    partnersSection: partnersSectionCopy(api, dict),
    partners: mapPartners(api.partners),
    homeContact: homeContactCopy(api, dict),
    achievements: {
      ...dict.achievements,
      ...(api.achievements ?? {}),
    },
  };
}

const HOME_API_TIMEOUT_MS = 8_000;
const HOME_REVALIDATE_SECONDS = 60;

async function fetchHomeApi(locale: Locale): Promise<HomeApiPayload | null> {
  if (skipApiDuringBuild()) {
    return null;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), HOME_API_TIMEOUT_MS);
  try {
    const res = await laravelFetch(`/api/site/${locale}/home`, {
      next: { revalidate: HOME_REVALIDATE_SECONDS },
      signal: controller.signal,
    });
    if (!res.ok) {
      if (process.env.NODE_ENV === "development") {
        console.warn(`[home] API ${res.status} for ${locale}`);
      }
      return null;
    }
    const json = (await res.json()) as { data?: HomeApiPayload };
    return json.data ?? null;
  } catch (error) {
    const aborted = error instanceof Error && error.name === "AbortError";
    if (process.env.NODE_ENV === "development" && !aborted) {
      console.warn("[home] API fetch failed:", error);
    }
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function fetchHomeContent(locale: Locale): Promise<HomeContent> {
  const dict = getDictionary(locale);

  const fallback: HomeContent = {
    hero: {
      ...dict.hero,
      videoUrl: undefined,
      videoUrlMobile: undefined,
      videoPoster: optimizePosterUrl(dict.hero.videoPoster) ?? dict.hero.videoPoster,
    },
    heroShowcase: emptyHeroShowcase(),
    promoSlides: [],
    heroGallery: heroGalleryCopy(dict),
    galleryImages: [],
    worksSection: {
      title: dict.pages.works.title,
      subtitle: dict.pages.works.intro,
    },
    works: fallbackWorks(locale),
    ownedActivitiesSection: dict.ownedActivitiesSection as OwnedActivitiesSectionCopy,
    ownedActivities: [],
    entertainmentActivitiesSection: entertainmentActivitiesSectionCopy({}, locale),
    entertainmentActivities: [],
    partnersSection: dict.partnersSection as PartnersSectionCopy,
    partners: [],
    homeContact: dict.homeContact as HomeContactCopy,
    achievements: dict.achievements,
  };

  const api = await fetchHomeApi(locale);
  if (!api) return fallback;

  return mergeHome(locale, api);
}

export const getHomeContent = cache(fetchHomeContent);
