import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, BookOpen } from "lucide-react";
import { CourseOverview } from "@lumenary/core/course";
import { coreSummary, formatters } from "@/lib/core-words";
import { courseSite, courses, href, i18n } from "@/lib/site";

export const dynamicParams = false;

/** Each course is generated only in the locale it is taught in: /en/spanish/, /es/ingles/. */
export function generateStaticParams() {
  return courses.getCourses().map((c) => ({ locale: c.course.locale, course: c.path }));
}

type Params = { params: Promise<{ locale: string; course: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const c = courses.getCourse((await params).course, "lingua");
  return c ? { title: c.course.title, description: c.course.subtitle } : {};
}

export default async function CoursePage({ params }: Params) {
  const { course } = await params;
  const locale = await i18n.resolveLocale(params);
  const c = courses.getCourse(course, "lingua");
  if (!c || c.course.locale !== locale) notFound();
  const t = await i18n.getT(locale);
  // The course's vocabulary practice, under the course's header (src/app/[locale]/[course]/vocabulary/),
  // with what its core words amount to: what C2 means, plainly.
  const core = coreSummary(c.path);
  const { num, pct } = formatters(locale);
  const short = (id: string) => c.course.levels.find((l) => l.id === id)?.short ?? id.toUpperCase();
  const coreText = core
    ? core.full
      ? t("vocab.core.courseText", { n: num(core.words), pct: pct(core.coverage) })
      : t("vocab.core.coursePartial", { n: num(core.words), levels: core.levels.length > 1 ? `${short(core.levels[0]!)}–${short(core.levels.at(-1)!)}` : short(core.levels[0]!) })
    : null;
  const vocabulary = (
    <div className="container-page pt-10">
      <Link prefetch={false} href={href(locale, `${c.path}/vocabulary`)} className="card group flex max-w-3xl items-center gap-4 p-5 hover:shadow-[var(--shadow-lg)]">
        <BookOpen size={22} className="shrink-0 text-sky-ink" aria-hidden="true" />
        <span className="min-w-0 flex-1">
          <span className="block font-display text-lg font-semibold text-ink">{t("vocab.courseLink")}</span>
          <span className="mt-0.5 block text-sm text-ink-2">{t("vocab.courseText")}</span>
          {coreText && <span className="mt-1 block text-sm font-semibold text-ink-2">{coreText}</span>}
        </span>
        <ArrowRight size={18} className="shrink-0 text-muted transition-transform group-hover:translate-x-0.5 rtl:rotate-180" aria-hidden="true" />
      </Link>
    </div>
  );
  // data-learn names the language taught, for the styles some scripts need (globals.css).
  return (
    <div data-learn={c.course.learn}>
      <CourseOverview c={c} locale={locale} site={courseSite} extra={vocabulary} />
    </div>
  );
}
