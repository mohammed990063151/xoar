import type { Locale } from "@/lib/i18n";

export type ActivityBadgeId =
  | "exclusive"
  | "bestseller"
  | "special_offer"
  | "new"
  | "limited";

const LABELS: Record<ActivityBadgeId, { ar: string; en: string }> = {
  exclusive: { ar: "حصري", en: "Exclusive" },
  bestseller: { ar: "الأفضل مبيعاً", en: "Bestseller" },
  special_offer: { ar: "عرض خاص", en: "Special offer" },
  new: { ar: "جديد", en: "New" },
  limited: { ar: "محدود", en: "Limited" },
};

const STRIP_COLORS: Record<ActivityBadgeId, string> = {
  exclusive: "from-brand-purple to-brand-purple",
  bestseller: "from-brand-purple to-brand-purple",
  special_offer: "from-brand-purple to-brand-purple",
  new: "from-brand-purple to-brand-purple",
  limited: "from-slate-500 to-slate-700",
};

export function activityBadgeLabel(
  badge: string | undefined | null,
  locale: Locale,
  fallbackLabel?: string,
): string | null {
  if (fallbackLabel?.trim()) return fallbackLabel.trim();
  if (!badge) return null;
  const entry = LABELS[badge as ActivityBadgeId];
  if (!entry) return null;
  return locale === "ar" ? entry.ar : entry.en;
}

export function activityBadgeStripClass(badge: string | undefined | null): string {
  if (!badge) return "from-brand-purple to-brand-purple";
  return STRIP_COLORS[badge as ActivityBadgeId] ?? STRIP_COLORS.exclusive;
}
