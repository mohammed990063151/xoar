import Link from "next/link";

export default function NotFound() {
  return (
    <main
      dir="rtl"
      className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-[#070B14] px-6 py-16 text-white"
    >
      {/* Ambient Xora Glows */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-32 right-1/4 h-96 w-96 rounded-full bg-violet-600/25 blur-[120px]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-32 left-1/4 h-96 w-96 rounded-full bg-cyan-500/20 blur-[120px]"
      />

      <div className="relative z-10 w-full max-w-xl rounded-3xl border border-violet-500/25 bg-[#0F172A]/80 p-8 text-center shadow-[0_24px_80px_rgba(2,6,23,0.75)] backdrop-blur-xl sm:p-12">
        <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-cyan-400/30 bg-cyan-500/10 px-4 py-1.5 text-xs font-bold tracking-wide text-cyan-300">
          <span>XORA EVENTS</span>
          <span className="opacity-50">•</span>
          <span>404</span>
        </div>

        <h1 className="bg-gradient-to-l from-cyan-400 via-violet-400 to-fuchsia-400 bg-clip-text text-7xl font-black tracking-tight text-transparent sm:text-8xl">
          404
        </h1>

        <h2 className="mt-4 text-2xl font-extrabold text-white sm:text-3xl">
          عذراً، الصفحة غير موجودة
        </h2>
        <p className="mt-2 text-sm text-slate-400">
          Sorry, the page you are looking for could not be found.
        </p>

        <p className="mx-auto mt-4 max-w-md text-sm leading-relaxed text-slate-300">
          ربما تم نقل النشاط أو تغيير الرابط، أو أنه غير متاح حالياً. يمكنك استكشاف
          أحدث الأنشطة والفعاليات الترفيهية عبر إكزورا.
        </p>

        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <Link
            href="/ar"
            className="inline-flex items-center justify-center rounded-xl bg-gradient-to-r from-violet-600 to-blue-600 px-6 py-3 text-sm font-bold text-white shadow-lg shadow-violet-600/30 transition hover:-translate-y-0.5 hover:brightness-110"
          >
            العودة للرئيسية
          </Link>
          <Link
            href="/ar/activities"
            className="inline-flex items-center justify-center rounded-xl border border-slate-700 bg-slate-800/70 px-6 py-3 text-sm font-bold text-slate-100 transition hover:border-violet-400/50 hover:bg-slate-800"
          >
            تصفح الأنشطة
          </Link>
        </div>
      </div>
    </main>
  );
}
