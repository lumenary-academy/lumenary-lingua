import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CourseOverview } from "@lumenary/core/course";
import { courseSite, courses, i18n } from "@/lib/site";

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
  // data-learn names the language taught, for the styles some scripts need (globals.css).
  return (
    <div data-learn={c.course.learn}>
      <CourseOverview c={c} locale={locale} site={courseSite} />
    </div>
  );
}
