import type { Metadata } from "next";
import { PageHeader } from "@lumenary/core/ui";
import { LinguaProgress } from "@/components/Achievements";
import { linguaCatalogue } from "@/lib/catalogue";
import { courses, href, i18n } from "@/lib/site";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const t = await i18n.getT(await i18n.resolveLocale(params));
  return { title: t("progress.title"), robots: { index: false } };
}

/** /<locale>/progress/: the learner's own progress and achievements, kept in their browser only, if they switch it on. */
export default async function ProgressPage({ params }: { params: Promise<{ locale: string }> }) {
  const locale = await i18n.resolveLocale(params);
  const t = await i18n.getT(locale);
  const catalogue = linguaCatalogue();
  const list = courses.getCourses().map((c) => ({ key: c.path, title: c.course.title, lang: c.course.locale, href: href(locale, c.path) }));
  return (
    <i18n.Messages locale={locale} ns={["progress", "achievements", "vocab.progressWords"]}>
      <PageHeader title={t("progress.title")} lead={t("progress.lead")} />
      <div className="container-page max-w-4xl py-10">
        <LinguaProgress catalogue={catalogue} courses={list} />
      </div>
    </i18n.Messages>
  );
}
