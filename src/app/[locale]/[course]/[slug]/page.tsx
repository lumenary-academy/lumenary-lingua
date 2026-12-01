import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, BookOpen } from "lucide-react";
import { CourseLessonPage } from "@lumenary/core/course";
import { LOCALE_META } from "@lumenary/core/i18n";
import { courseSite, courses, href, i18n } from "@/lib/site";
import { MIN_ROUND, lessonCount } from "@/lib/vocab";

export const dynamicParams = false;

export function generateStaticParams() {
  return courses.getCourses().flatMap((c) => c.slugs.map((slug) => ({ locale: c.course.locale, course: c.path, slug })));
}

type Params = { params: Promise<{ locale: string; course: string; slug: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { course, slug } = await params;
  const c = courses.getCourse(course, "lingua");
  if (!c?.slugs.includes(slug)) return {};
  const { frontmatter } = courses.getCourseLesson(c, slug);
  return { title: `${frontmatter.title} · ${c.course.title}`, description: frontmatter.subtitle };
}

export default async function LessonPage({ params }: Params) {
  const { course, slug } = await params;
  const locale = await i18n.resolveLocale(params);
  const c = courses.getCourse(course, "lingua");
  if (!c || c.course.locale !== locale || !c.slugs.includes(slug)) notFound();
  const t = await i18n.getT(locale);
  const words = lessonCount(c.path, slug);
  // data-learn names the language taught, for the styles some scripts need (globals.css).
  return (
    <div data-learn={c.course.learn}>
      <CourseLessonPage c={c} slug={slug} locale={locale} site={courseSite} />
      {words >= MIN_ROUND && (
        // The lesson's words, practised on the course's vocabulary page (src/app/[locale]/[course]/vocabulary/).
        <div lang={locale} dir={LOCALE_META[locale].dir} className="container-page no-print pb-12">
          <Link prefetch={false} href={`${href(locale, `${c.path}/vocabulary`)}?lesson=${slug}`} className="card group flex items-center gap-4 p-4 hover:shadow-[var(--shadow-lg)] lg:ms-[17.5rem] lg:max-w-[46rem]">
            <BookOpen size={20} className="shrink-0 text-sky-ink" aria-hidden="true" />
            <span className="min-w-0 flex-1">
              <span className="block font-display text-lg font-semibold text-ink">{t("vocab.lessonLink")}</span>
              <span className="block text-sm text-ink-2">{t("vocab.words", { n: words })}</span>
            </span>
            <ArrowRight size={18} className="shrink-0 text-muted transition-transform group-hover:translate-x-0.5 rtl:rotate-180" aria-hidden="true" />
          </Link>
        </div>
      )}
    </div>
  );
}
