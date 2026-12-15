"use client";

import { useId, useState } from "react";
import { BrandCross } from "@/components/brand/BrandCross";
import { HomeArrow, homeFocusRing, homePrimaryButton } from "@/components/home/HomeSectionHeader";
import { revealDelay, useHomeReveal } from "@/components/home/useHomeReveal";
import { MailIcon, PhoneIcon } from "@/components/ui/ContactChannelIcons";
import { submitInquiry } from "@/services/inquiryService";
import { useFormProfileAutofill } from "@/hooks/useFormProfileAutofill";
import { formatPhoneDisplay, phoneTelHref } from "@/lib/phone";
import { whatsappHref } from "@/lib/whatsapp";
import type { Dictionary } from "@/lib/dictionary";
import type { Locale } from "@/lib/i18n";
import { cn } from "@/lib/cn";
import { homeSection, homeSectionTitle, siteContainer } from "@/lib/layout";

interface HomeContactSectionProps {
  readonly locale: Locale;
  readonly eyebrow: string;
  readonly title: string;
  readonly subtitle: string;
  readonly formCopy: Dictionary["pages"]["contact"];
  readonly whatsapp?: string;
  readonly phone?: string;
  readonly email?: string;
}

/* On the turquoise block a turquoise ring would vanish, so links there get a navy one. */
const onTealFocus =
  "outline-none focus-visible:ring-2 focus-visible:ring-navy focus-visible:ring-offset-2 focus-visible:ring-offset-brand-teal";

/** One direct line (phone / email) inside the turquoise block. */
function ChannelLink({
  href,
  icon,
  children,
}: {
  readonly href: string;
  readonly icon: React.ReactNode;
  readonly children: React.ReactNode;
}): React.ReactElement {
  return (
    <a
      href={href}
      className={cn("group inline-flex min-w-0 max-w-full items-center gap-3 rounded-full text-lg font-bold text-navy sm:text-xl", onTealFocus)}
    >
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-2 border-navy/20 transition-colors group-hover:border-navy group-hover:bg-navy group-hover:text-brand-teal">
        {icon}
      </span>
      <span dir="ltr" className="min-w-0 decoration-2 underline-offset-4 [overflow-wrap:anywhere] group-hover:underline">
        {children}
      </span>
    </a>
  );
}

const inputClass =
  "mt-2 w-full rounded-xl border border-white/15 bg-white/[0.03] px-4 py-3 text-white placeholder:text-slate-500 outline-none transition-colors focus:border-brand-teal focus-visible:ring-2 focus-visible:ring-brand-teal/30";

export function HomeContactSection({
  locale,
  eyebrow,
  title,
  subtitle,
  formCopy,
  whatsapp,
  phone: companyPhone,
  email: companyEmail,
}: HomeContactSectionProps): React.ReactElement {
  const ar = locale === "ar";
  const titleId = useId();
  const revealRef = useHomeReveal<HTMLElement>();
  const phoneDisplay = formatPhoneDisplay(companyPhone) || companyPhone?.trim() || "";
  const phoneHref = phoneTelHref(companyPhone);
  const contactEmail = companyEmail?.trim() ?? "";
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [message, setMessage] = useState("");
  const [sent, setSent] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useFormProfileAutofill({ setName, setEmail, setPhone });

  async function handleSubmit(e: React.FormEvent): Promise<void> {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      await submitInquiry({
        type: "contact",
        source: "home-footer",
        locale,
        name,
        email,
        phone,
        message,
      });
      setSent(true);
      setMessage("");
    } catch (err) {
      setError(err instanceof Error ? err.message : ar ? "تعذّر الإرسال" : "Could not send");
    } finally {
      setLoading(false);
    }
  }

  const sendingLabel = (formCopy as { sending?: string }).sending || (ar ? "جارٍ الإرسال…" : "Sending…");

  return (
    <section ref={revealRef} data-reveal data-home-section="contact" aria-labelledby={titleId} className={homeSection}>
      <div className={siteContainer}>
        <div className="grid gap-6 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:gap-10">
          {/* Turquoise invitation block */}
          <div className="reveal relative isolate flex flex-col justify-between gap-8 overflow-hidden rounded-[1.75rem] rounded-se-[5rem] bg-brand-teal p-7 sm:gap-10 sm:rounded-se-[7rem] sm:p-10">
            <BrandCross
              variant="outline"
              tone="navy"
              className="pointer-events-none absolute -bottom-16 -end-14 -z-10 h-56 w-56 opacity-15 sm:h-72 sm:w-72"
            />
            <div>
              {eyebrow.trim() ? (
                <p className="mb-3 flex items-center gap-2.5 text-sm font-bold text-navy">
                  <BrandCross tone="navy" className="reveal-mark h-4 w-4 shrink-0" />
                  {eyebrow}
                </p>
              ) : null}
              <h2 id={titleId} className={cn(homeSectionTitle, "text-balance text-navy!")}>
                {title}
              </h2>
              {subtitle.trim() ? (
                <p className="mt-4 max-w-md text-base font-medium leading-relaxed text-navy/80 sm:text-lg">
                  {subtitle}
                </p>
              ) : null}
            </div>

            {phoneDisplay || contactEmail ? (
              <ul className="flex flex-col gap-3">
                {phoneDisplay && phoneHref ? (
                  <li className="min-w-0">
                    <ChannelLink href={phoneHref} icon={<PhoneIcon className="h-[18px] w-[18px]" />}>
                      <span className="sr-only">{ar ? "اتصل بنا: " : "Call us: "}</span>
                      {phoneDisplay}
                    </ChannelLink>
                  </li>
                ) : null}
                {contactEmail ? (
                  <li className="min-w-0">
                    <ChannelLink href={`mailto:${contactEmail}`} icon={<MailIcon className="h-[18px] w-[18px]" />}>
                      <span className="sr-only">{ar ? "راسلنا بالبريد: " : "Email us: "}</span>
                      {contactEmail}
                    </ChannelLink>
                  </li>
                ) : null}
              </ul>
            ) : null}

            <a
              href={whatsappHref(whatsapp)}
              target="_blank"
              rel="noopener noreferrer"
              className={cn(
                "group inline-flex w-full items-center justify-between gap-4 rounded-full bg-navy px-6 py-4 text-base font-bold text-snow transition hover:brightness-125 sm:w-auto sm:justify-start",
                onTealFocus,
              )}
            >
              <span>{ar ? "راسلنا على واتساب" : "Message us on WhatsApp"}</span>
              <HomeArrow className="text-brand-teal" />
              <span className="sr-only">{ar ? "(يفتح في نافذة جديدة)" : "(opens in a new tab)"}</span>
            </a>
          </div>

          {/* Form */}
          <div className="reveal rounded-[1.75rem] border border-white/10 p-6 sm:p-10" style={revealDelay(1)}>
            {sent ? (
              <div role="status" className="flex h-full flex-col items-start justify-center gap-4 py-10">
                <BrandCross className="h-10 w-10" />
                <p className="text-xl font-bold text-white">{formCopy.success}</p>
                <button
                  type="button"
                  onClick={() => setSent(false)}
                  className={cn("rounded-md text-sm font-bold text-teal-ink hover:text-purple-ink", homeFocusRing)}
                >
                  {ar ? "إرسال رسالة أخرى" : "Send another message"}
                </button>
              </div>
            ) : (
              <form data-track-form="home_contact" className="flex flex-col gap-5" onSubmit={(e) => void handleSubmit(e)}>
                <p className="text-lg font-bold text-white">
                  {ar ? "أو اكتب لنا هنا" : "Or write to us here"}
                </p>
                {error ? (
                  <p role="alert" className="text-sm font-semibold text-red-400">
                    {error}
                  </p>
                ) : null}
                <label className="block text-sm font-semibold text-slate-300">
                  {formCopy.name}
                  <input
                    required
                    autoComplete="name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className={inputClass}
                  />
                </label>
                <div className="grid gap-5 sm:grid-cols-2">
                  <label className="block text-sm font-semibold text-slate-300">
                    {formCopy.email}
                    <input
                      type="email"
                      required
                      autoComplete="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className={inputClass}
                    />
                  </label>
                  <label className="block text-sm font-semibold text-slate-300">
                    {ar ? "الجوال" : "Phone"}
                    <input
                      type="tel"
                      autoComplete="tel"
                      dir="ltr"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      className={cn(inputClass, "text-start")}
                    />
                  </label>
                </div>
                <label className="block text-sm font-semibold text-slate-300">
                  {formCopy.message}
                  <textarea
                    required
                    rows={4}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    className={cn(inputClass, "resize-none")}
                  />
                </label>
                <button type="submit" data-track="home_contact_submit" disabled={loading} className={cn(homePrimaryButton, "w-full py-3.5 sm:w-auto sm:self-start")}>
                  {loading ? sendingLabel : formCopy.send}
                  {loading ? null : <HomeArrow />}
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
