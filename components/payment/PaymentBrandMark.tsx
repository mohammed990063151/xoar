import { MediaImage as Image } from "@/components/ui/MediaImage";
import { cn } from "@/lib/cn";

export function paymentMethodLabel(id: string | undefined, ar: boolean): string {
  switch (id) {
    case "visa":
      return "Visa";
    case "mastercard":
    case "master":
      return "Mastercard";
    case "mada":
      return ar ? "مدى" : "mada";
    case "apple":
    case "apple_pay":
    case "applepay":
      return "Apple Pay";
    case "card":
      return ar ? "بطاقة" : "Card";
    case "google":
    case "google_pay":
      return "Google Pay";
    case "tamara":
      return ar ? "تمارا" : "Tamara";
    case "tabby":
      return ar ? "تابي — تقسيط" : "Tabby — pay later";
    default:
      return id || "—";
  }
}

export function paymentGatewayLabel(id: string | undefined): string {
  switch (id) {
    case "geidea":
      return "Geidea";
    case "moyasar":
      return "Moyasar";
    case "tap":
      return "Tap";
    case "tamara":
      return "Tamara";
    case "tabby":
      return "Tabby";
    case "manual":
      return "Manual";
    default:
      return id || "—";
  }
}

const BRAND_LOGOS: Record<string, { src: string; alt: string; width: number; height: number }> = {
  visa: { src: "/payment-logos/visa.svg", alt: "Visa", width: 1000, height: 324 },
  mastercard: { src: "/payment-logos/mastercard.svg", alt: "Mastercard", width: 999, height: 776 },
  master: { src: "/payment-logos/mastercard.svg", alt: "Mastercard", width: 999, height: 776 },
  mada: { src: "/payment-logos/mada.svg", alt: "mada", width: 796, height: 266 },
  apple: { src: "/payment-logos/apple-pay.svg", alt: "Apple Pay", width: 512, height: 210 },
  apple_pay: { src: "/payment-logos/apple-pay.svg", alt: "Apple Pay", width: 512, height: 210 },
  applepay: { src: "/payment-logos/apple-pay.svg", alt: "Apple Pay", width: 512, height: 210 },
  /** Official badge from Tabby's Marketing Toolkit — keep unmodified, at least 24px high. */
  tabby: { src: "/payment-logos/tabby-badge.svg", alt: "Tabby", width: 254, height: 100 },
  /** Official Arabic Tamara mark with brand gradient plate. */
  tamara: { src: "/payment-logos/tamara.png", alt: "تمارا", width: 512, height: 180 },
};

/** BNPL brand chips — both logos already include their own plate. */
const BRAND_BACKGROUND: Record<string, string> = {
  tabby: "bg-transparent p-0",
  tamara: "bg-transparent p-0",
};

/** Fixed chip sizes for the BNPL logos. */
const BRAND_CHIP_SIZE: Record<string, string> = {
  tamara: "!h-8 !w-[5.5rem] !px-0",
  tabby: "!h-8 !w-[5.1rem] !p-0",
};

export function GeideaWordmark({
  className,
  imageClassName,
}: {
  readonly className?: string;
  readonly imageClassName?: string;
}): React.ReactElement {
  return (
    <span className={cn("inline-flex items-center rounded-lg bg-white px-2.5 py-1", className)}>
      <Image
        src="/payment-logos/geidea.png"
        alt="Geidea"
        width={120}
        height={40}
        className={cn("h-5 w-auto", imageClassName)}
        unoptimized
        showLoader={false}
      />
    </span>
  );
}

export function PaymentBrandMark({
  id,
  className,
}: {
  readonly id?: string;
  readonly className?: string;
}): React.ReactElement | null {
  const logo = id ? BRAND_LOGOS[id] : undefined;
  if (!logo) {
    return null;
  }

  return (
    <span
      className={cn(
        "inline-flex h-7 w-[4.5rem] items-center justify-center rounded-md px-1.5 py-1",
        (id && BRAND_BACKGROUND[id]) || "bg-white",
        className,
        // Chip size last so callers cannot shrink the BNPL logos.
        id && BRAND_CHIP_SIZE[id],
      )}
      title={logo.alt}
    >
      <Image
        src={logo.src}
        alt={logo.alt}
        width={logo.width}
        height={logo.height}
        className="h-full max-h-full w-auto object-contain"
        unoptimized
        showLoader={false}
      />
    </span>
  );
}
