"use client";

import { MediaImage as Image } from "@/components/ui/MediaImage";
import { useEffect, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { SlideInEdge } from "@/components/motion/SlideInEdge";
import { useFormProfileAutofill } from "@/hooks/useFormProfileAutofill";
import { submitInquiry } from "@/services/inquiryService";
import type { Dictionary } from "@/lib/dictionary";
import type { Locale } from "@/lib/i18n";
import { pageBottom, siteContainer } from "@/lib/layout";
import { cn } from "@/lib/cn";
import { BrandCross } from "@/components/brand/BrandCross";
import {
  formatGccE164,
  isValidGccMobile,
  splitGccPhone,
  toAsciiDigits,
  type GccDialCode,
} from "@/lib/phone";
import { GccPhoneField } from "@/components/ui/GccPhoneField";

type Copy = Dictionary["pages"]["annualCorporateEvent"];

interface AnnualCorporateLandingViewProps {
  readonly locale: Locale;
  readonly copy: Copy;
}

/**
 * Realistic event photos (local copies):
 * venues — قاعة مارايا / العلا (سعودية)
 * decor — ديكور قاعة حفل حقيقي
 * catering — تقديم قهوة عربية / ضيافة خليجية
 * entertainment — عرضة سعودية من فعالية بالرياض (TARTEEB)
 * production — مسرح وإضاءة سعودية (4 Stars International)
 * gifts — هدايا شركات
 * hosts — مقدّم فعالية بزيّ سعودي (TARTEEB — الرياض)
 */
const HERO_IMAGE = "/landing/annual-corporate/venue-maraya-1.jpg";

const SERVICE_IMAGES: Record<string, string> = {
  // قاعة مارايا — العلا (قاعة حفلات سعودية)
  venues: "/landing/annual-corporate/venue-maraya-3.jpg",
  // ديكور قاعة حفل حقيقية
  decor: "/landing/annual-corporate/pexels-ballroom-decor.jpg",
  // تقديم قهوة عربية / ضيافة صبابين
  catering: "/landing/annual-corporate/catering-arabic-coffee-served.png",
  // عرض ترفيهي سعودي (عرضة) — فعالية في الرياض
  entertainment: "/landing/annual-corporate/sa-svc-entertainment.jpg",
  // إنتاج فني فخم: سماعات + تروس إضاءة + شاشة LED (ZONEX الرياض)
  production: "/landing/annual-corporate/sa-svc-production-av.webp",
  // هدايا شركات
  gifts: "/landing/annual-corporate/gifts-corporate.jpg",
  // مقدّم فعالية بزيّ سعودي على المنصة — فعالية في الرياض
  hosts: "/landing/annual-corporate/sa-svc-hosts.jpg",
};

const fieldClass =
  "annual-corporate-field mt-1.5 w-full rounded-xl border border-white/12 bg-black/45 px-3.5 py-3 text-sm text-white outline-none transition placeholder:text-slate-500 focus:border-brand-teal/55 focus:shadow-[0_0_0_3px_rgba(31,224,210,0.12)]";

function scrollToForm(): void {
  document.getElementById("lead-form")?.scrollIntoView({ behavior: "smooth", block: "start" });
}

export function AnnualCorporateLandingView({
  locale,
  copy,
}: AnnualCorporateLandingViewProps): React.ReactElement {
  const ar = locale === "ar";
  const reduceMotion = useReducedMotion();

  const [companyName, setCompanyName] = useState("");
  const [contactName, setContactName] = useState("");
  const [jobTitle, setJobTitle] = useState("");
  const [dialCode, setDialCode] = useState<GccDialCode>("966");
  const [phoneNational, setPhoneNational] = useState("");
  const [phoneSeed, setPhoneSeed] = useState("");
  const [email, setEmail] = useState("");
  const [eventDetails, setEventDetails] = useState("");
  const [expandedServiceId, setExpandedServiceId] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useFormProfileAutofill({
    setName: setContactName,
    setEmail,
    setPhone: setPhoneSeed,
  });

  // Apply saved phone once. Avoid re-seeding when the user clears the field.
  useEffect(() => {
    if (!phoneSeed.trim()) return;
    const split = splitGccPhone(phoneSeed);
    setDialCode(split.dial);
    setPhoneNational((prev) =>
      prev.trim() ? prev : split.national.replace(/^0+/, "").slice(0, 9),
    );
  }, [phoneSeed]);

  async function handleSubmit(e: React.FormEvent): Promise<void> {
    e.preventDefault();
    setError("");

    const national = toAsciiDigits(phoneNational).replace(/^0+/, "");
    if (!isValidGccMobile(national, dialCode)) {
      setError(copy.phoneInvalid);
      return;
    }

    const phoneE164 = formatGccE164(dialCode, national);

    setLoading(true);

    const message = [
      ar ? "[طلب حفل سنوي للشركات]" : "[Annual corporate event lead]",
      `${ar ? "الشركة" : "Company"}: ${companyName.trim()}`,
      `${ar ? "المسؤول" : "Contact"}: ${contactName.trim()}`,
      `${ar ? "المسمى الوظيفي" : "Job title"}: ${jobTitle.trim()}`,
      `${ar ? "الجوال" : "Phone"}: ${phoneE164}`,
      `${ar ? "البريد" : "Email"}: ${email.trim()}`,
      `${ar ? "تفاصيل الفعالية" : "Event details"}: ${eventDetails.trim() || "—"}`,
    ].join("\n");

    try {
      await submitInquiry({
        type: "service",
        source: "annual-corporate-landing",
        locale,
        name: contactName.trim(),
        company_name: companyName.trim(),
        job_title: jobTitle.trim(),
        email: email.trim(),
        phone: phoneE164,
        event_type: "corporate",
        title: ar
          ? `حفل سنوي — ${companyName.trim()}`
          : `Annual event — ${companyName.trim()}`,
        message,
        description: eventDetails.trim() || undefined,
      });
      setSent(true);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : ar
            ? "تعذّر الإرسال. حاول مرة أخرى."
            : "Could not send. Please try again.",
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className={cn("annual-corporate-landing", pageBottom)}>
      <section className="annual-corporate-hero relative isolate overflow-hidden pt-8 sm:pt-12 lg:pt-16">
        <div className={cn(siteContainer, "relative flex flex-col justify-center pb-12 sm:pb-16 lg:pb-20")}>
          <div className="grid items-center gap-8 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)] lg:gap-12 xl:gap-16">
            <motion.div
              initial={reduceMotion ? false : { opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
              className="max-w-xl"
            >
              <p className="mb-4 flex items-center gap-2.5 text-sm font-bold text-teal-ink">
                <BrandCross className="h-4 w-4 shrink-0" />
                <span>{copy.eyebrow}</span>
              </p>
              <p className="gradient-text text-3xl font-extrabold tracking-normal sm:text-4xl lg:text-5xl">
                {copy.brand}
              </p>
              <h1 className="mt-3 text-balance text-[clamp(1.6rem,5vw,2.75rem)] font-bold leading-[1.15] tracking-tight text-white">
                {copy.title}
              </h1>
              <p className="mt-4 max-w-lg text-base leading-relaxed text-slate-300 sm:text-lg">
                {copy.intro}
              </p>
              <ul className="mt-6 flex flex-col gap-2.5 sm:mt-7">
                {copy.trust.map((item) => (
                  <li
                    key={item}
                    className="flex items-start gap-2.5 text-sm text-slate-200 sm:text-[15px]"
                  >
                    <BrandCross className="mt-1 h-3.5 w-3.5 shrink-0" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
              <div className="relative isolate mt-8 hidden overflow-hidden rounded-[1.75rem] rounded-se-[5rem] bg-brand-purple p-3 lg:block">
                <div className="relative aspect-[16/9] overflow-hidden rounded-[1.25rem]">
                  <Image
                    src={HERO_IMAGE}
                    alt={ar ? "مركز مؤتمرات في الرياض" : "Conference center in Riyadh"}
                    fill
                    priority
                    sizes="(max-width: 1280px) 50vw, 600px"
                    className="object-cover"
                  />
                </div>
              </div>
            </motion.div>

            <motion.div
              id="lead-form"
              initial={reduceMotion ? false : { opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.55, delay: 0.08, ease: [0.22, 1, 0.36, 1] }}
              className="scroll-mt-24"
            >
              <div className="annual-form-card rounded-[1.5rem] border border-white/12 bg-slate-950/75 p-5 shadow-[0_24px_70px_rgba(0,0,0,0.3)] sm:p-6 lg:p-7">
                {sent ? (
                  <div className="py-6 text-center sm:py-8">
                    <p className="text-lg font-bold text-teal-ink sm:text-xl">
                      {copy.successTitle}
                    </p>
                    <p className="mt-3 text-sm leading-relaxed text-slate-300 sm:text-base">
                      {copy.success}
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setSent(false);
                        setCompanyName("");
                        setContactName("");
                        setJobTitle("");
                        setDialCode("966");
                        setPhoneNational("");
                        setEmail("");
                        setEventDetails("");
                      }}
                      className="mt-6 inline-flex rounded-full border border-white/15 px-4 py-2 text-sm font-semibold text-slate-200 transition hover:border-brand-teal/40 hover:text-white"
                    >
                      {copy.sendAnother}
                    </button>
                  </div>
                ) : (
                  <form data-track-form="annual_corporate_request" onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
                    <div>
                      <h2 className="text-lg font-bold text-white sm:text-xl">
                        {copy.formTitle}
                      </h2>
                      <p className="mt-1 text-sm text-slate-400">{copy.formHint}</p>
                    </div>

                    {error ? (
                      <p className="rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-200">
                        {error}
                      </p>
                    ) : null}

                    <label className="block text-sm text-slate-300">
                      {copy.companyName}
                      <input
                        required
                        name="company"
                        autoComplete="organization"
                        value={companyName}
                        onChange={(e) => setCompanyName(e.target.value)}
                        className={fieldClass}
                      />
                    </label>

                    <div className="grid gap-4 sm:grid-cols-2">
                      <label className="block text-sm text-slate-300">
                        {copy.contactName}
                        <input
                          required
                          name="name"
                          autoComplete="name"
                          value={contactName}
                          onChange={(e) => setContactName(e.target.value)}
                          className={fieldClass}
                        />
                      </label>
                      <label className="block text-sm text-slate-300">
                        {copy.jobTitle}
                        <input
                          required
                          name="jobTitle"
                          autoComplete="organization-title"
                          value={jobTitle}
                          onChange={(e) => setJobTitle(e.target.value)}
                          className={fieldClass}
                        />
                      </label>
                    </div>

                    <div className="grid gap-4 sm:grid-cols-2">
                      <GccPhoneField
                        locale={locale}
                        dialCode={dialCode}
                        national={phoneNational}
                        onDialChange={setDialCode}
                        onNationalChange={setPhoneNational}
                        label={copy.phone}
                        countryLabel={
                          copy.phoneCountry ?? (ar ? "مفتاح الدولة" : "Country code")
                        }
                        placeholder={copy.phonePlaceholder}
                        fieldClassName={fieldClass}
                        id="lead-phone"
                        name="phone"
                      />
                      <label className="block text-sm text-slate-300">
                        {copy.email}
                        <input
                          required
                          type="email"
                          name="email"
                          autoComplete="email"
                          dir="ltr"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          className={cn(fieldClass, "text-start")}
                        />
                      </label>
                    </div>

                    <label className="block text-sm text-slate-300">
                      {copy.eventDetails}
                      <textarea
                        required
                        name="eventDetails"
                        rows={4}
                        value={eventDetails}
                        onChange={(e) => setEventDetails(e.target.value)}
                        placeholder={copy.eventDetailsPlaceholder}
                        className={cn(fieldClass, "resize-y min-h-[6.5rem]")}
                      />
                    </label>

                    <button
                      type="submit" data-track="annual_corporate_request_submit"
                      disabled={loading}
                      className="mt-1 flex w-full items-center justify-center rounded-xl bg-gradient-to-l from-brand-purple to-brand-teal py-3.5 text-sm font-semibold text-snow shadow-[0_10px_30px_rgba(155,59,234,0.3)] transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {loading ? copy.sending : copy.submit}
                    </button>
                  </form>
                )}
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      <section id="services" className="annual-corporate-services relative border-t border-white/5 py-12 sm:py-16 lg:py-20">
        <div
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_60%_40%_at_50%_0%,rgba(155,59,234,0.1),transparent)]"
          aria-hidden
        />
        <div className={cn(siteContainer, "relative")}>
          <SlideInEdge from="bottom" amount={28}>
            <div className="mx-auto max-w-2xl text-center">
              <p className="flex items-center justify-center gap-2.5 text-sm font-bold text-teal-ink">
                <BrandCross className="h-4 w-4 shrink-0" />
                <span>{copy.servicesEyebrow}</span>
              </p>
              <h2 className="mt-3 text-[clamp(1.35rem,4vw,2.25rem)] font-bold tracking-normal text-white">
                {copy.servicesTitle}
              </h2>
              <p className="mt-3 text-base leading-relaxed text-slate-400">
                {copy.servicesIntro}
              </p>
            </div>
          </SlideInEdge>

          <div className="mt-10 grid items-stretch gap-6 sm:mt-12 sm:gap-8 md:grid-cols-2 xl:grid-cols-3">
            {copy.services.map((service, index) => {
              const image = SERVICE_IMAGES[service.id] ?? HERO_IMAGE;
              const isLast = index === copy.services.length - 1;
              return (
                <SlideInEdge
                  key={service.id}
                  from="bottom"
                  delay={Math.min(index * 0.05, 0.25)}
                  amount={36}
                  className={cn(
                    "flex h-full min-h-0 flex-col",
                    isLast &&
                      "md:col-span-2 md:mx-auto md:w-full md:max-w-[calc((100%-2rem)/2)] xl:col-span-1 xl:col-start-2 xl:mx-0 xl:max-w-none",
                  )}
                >
                  <article className="group relative flex h-full min-h-0 flex-col overflow-hidden rounded-[1.5rem] border border-white/10 bg-white/[0.03] p-3 transition duration-300 hover:-translate-y-1 hover:border-white/20 sm:p-4">
                    <span
                      className={cn("absolute inset-x-0 top-0 z-10 h-1", index % 2 === 0 ? "bg-brand-teal" : "bg-brand-purple")}
                      aria-hidden
                    />
                    <div className="relative aspect-[16/10] shrink-0 overflow-hidden rounded-2xl border border-white/10 shadow-sm">
                      <Image
                        src={image}
                        alt={service.title}
                        fill
                        sizes="(max-width: 768px) 100vw, (max-width: 1280px) 50vw, 33vw"
                        className="object-cover transition duration-500 group-hover:scale-[1.03]"
                      />
                      <div
                        className="absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-transparent"
                        aria-hidden
                      />
                    </div>
                    <h3 className="mt-4 px-1 min-h-[3.25rem] text-lg font-bold leading-snug text-white sm:min-h-[3.5rem] sm:text-xl">
                      {service.title}
                    </h3>
                    <p
                      className={cn(
                        "mt-2 px-1 text-sm leading-relaxed text-slate-400 sm:text-[15px]",
                        expandedServiceId === service.id
                          ? "flex-1"
                          : "line-clamp-3 min-h-[4.5rem] sm:min-h-[4.75rem]",
                      )}
                    >
                      {expandedServiceId === service.id && service.fullDescription
                        ? service.fullDescription
                        : service.description}
                    </p>
                    {service.fullDescription &&
                    service.fullDescription !== service.description ? (
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedServiceId((current) =>
                            current === service.id ? null : service.id,
                          )
                        }
                        className="mt-auto px-1 pt-3 text-start text-sm font-bold text-teal-ink underline-offset-4 hover:underline"
                      >
                        {expandedServiceId === service.id
                          ? copy.readLess
                          : copy.readMore}
                      </button>
                    ) : null}
                  </article>
                </SlideInEdge>
              );
            })}
          </div>

          <div className="mt-12 flex justify-center sm:mt-14">
            <button
              type="button"
              onClick={scrollToForm}
              className="annual-service-cta inline-flex items-center justify-center rounded-full bg-brand-purple px-7 py-3.5 text-sm font-bold text-snow transition hover:brightness-110"
            >
              {copy.ctaBack}
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
