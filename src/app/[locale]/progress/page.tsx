import type { Metadata } from "next";
import { achievementCatalogue } from "@lumenary/core/achievements/catalogue";
import { resolveLocale } from "@lumenary/core/i18n/server";
import { PageHeader } from "@lumenary/core/ui";
import { LinguaProgress } from "@/components/Achievements";
import { courses, href, i18n } from "@/lib/site";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const t = await i18n.getT(await resolveLocale(params));
  return { title: t("progress.title"), robots: { index: false } };
}

/** /<locale>/progress/: the learner's own progress and achievements, kept in their browser only, if they switch it on. */
export default async function ProgressPage({ params }: { params: Promise<{ locale: string }> }) {
  const locale = await resolveLocale(params);
  const t = await i18n.getT(locale);
  const catalogue = achievementCatalogue(courses);
  const list = courses.getCourses().map((c) => ({ key: c.path, title: c.course.title, lang: c.course.locale, href: href(locale, c.path) }));
  return (
    <i18n.Messages locale={locale} ns={["progress", "achievements"]}>
      <PageHeader title={t("progress.title")} lead={t("progress.lead")} />
      <div className="container-page max-w-4xl py-10">
        <LinguaProgress catalogue={catalogue} courses={list} />
      </div>
    </i18n.Messages>
  );
}
