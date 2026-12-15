import Link from "next/link";
import { localizedPath, type Locale } from "@/lib/i18n";

interface HeaderCtaProps {
  readonly locale: Locale;
  readonly label: string;
}

export function HeaderCta({ locale, label }: HeaderCtaProps): React.ReactElement {
  return (
    <Link
      href={localizedPath(locale, "/contact")}
      data-track="header_cta_contact"
      className="hidden h-9 items-center justify-center gap-2 rounded-full bg-brand-purple px-4 text-sm font-bold text-snow transition hover:brightness-110 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-teal lg:inline-flex"
    >
      {label}
    </Link>
  );
}
