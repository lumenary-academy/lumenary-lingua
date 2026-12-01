import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Clock, Languages } from "lucide-react";
import { LOCALE_META, languageName } from "@lumenary/core/i18n";
import { DIVISIONS } from "@lumenary/core/brand";
import { mdInline } from "@lumenary/core/markdown";
import { PageHeader } from "@lumenary/core/ui";
import { courses, href, i18n } from "@/lib/site";
import { learnGroups } from "@/lib/picker";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const t = await i18n.getT(await i18n.resolveLocale(params));
  return { title: t("lingua.coursesTitle"), description: t("lingua.pairsLead") };
}

/**
 * /<locale>/courses/: every course, under the language it teaches, and the planned pairs that have no
 * course yet. The front page's picker leads to one course; this lists them all, for a reader who wants
 * to browse, for search engines, and for a browser without JavaScript. It reads the courses and
 * src/lib/pairs.ts (through src/lib/picker.ts), so a course that is added appears here by itself.
 */
export default async function CoursesPage({ params }: { params: Promise<{ locale: string }> }) {
  const locale = await i18n.resolveLocale(params);
  const t = await i18n.getT(locale);
  const name = (tag: string) => languageName(tag, locale);
  const collator = new Intl.Collator(LOCALE_META[locale].intl);
  const groups = learnGroups(courses.getCourses()).sort((a, b) => collator.compare(name(a.learn), name(b.learn)));
  const arrow = <ArrowRight size={16} className="rtl:rotate-180" aria-hidden="true" />;

  return (
    <>
      <PageHeader eyebrow={DIVISIONS.lingua} title={t("lingua.coursesTitle")} lead={t("lingua.pairsLead")} />
      <div className="container-page py-10 sm:py-14">
        {groups.map(({ learn, through }) => {
          const open = through.flatMap((x) => (x.course ? [x.course] : []));
          const coming = through.filter((x) => !x.course);
          return (
            <section key={learn} id={`learn-${learn}`} className="scroll-mt-20 border-b border-line py-10 first:pt-0 last:border-b-0" aria-labelledby={`learn-${learn}-title`}>
              <h2 id={`learn-${learn}-title`} className="flex items-center gap-3 text-2xl font-semibold text-ink sm:text-3xl">
                <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-paper-2 text-ink">
                  <Languages size={20} aria-hidden="true" />
                </span>
                {name(learn)}
              </h2>
              {open.length > 0 && (
                <ul className="mt-6 grid gap-5 md:grid-cols-2">
                  {open.map(({ course, path, slugs }) => (
                    <li key={path}>
                      <article className="card flex h-full flex-col p-6">
                        <div lang={course.locale} dir={LOCALE_META[course.locale].dir}>
                          <h3 className="text-2xl font-semibold text-ink">{course.title}</h3>
                          <p className="mt-2 leading-relaxed text-ink-2" dangerouslySetInnerHTML={{ __html: mdInline(course.subtitle) }} />
                        </div>
                        <p className="mt-4 flex flex-wrap gap-2 text-sm">
                          <span className="chip">{t("lingua.taughtIn", { language: name(course.locale) })}</span>
                          <span className="chip">{t("lingua.levels", { from: course.levels[0]!.short, to: course.levels[course.levels.length - 1]!.short })}</span>
                          <span className="chip">{t("lingua.lessons", { n: slugs.length })}</span>
                        </p>
                        <nav className="mt-4 flex flex-wrap gap-1.5" aria-label={course.ui.levels} lang={course.locale}>
                          {course.levels.map((l) => (
                            <Link key={l.id} href={href(locale, `${path}#${l.id}`)} title={l.title} className="chip border-sky/40 bg-sky-soft text-sky-ink hover:border-sky">
                              {l.short}
                            </Link>
                          ))}
                        </nav>
                        <div className="mt-auto pt-6">
                          <Link href={href(locale, path)} className="btn btn-primary">
                            {t("lingua.open")} {arrow}
                          </Link>
                        </div>
                      </article>
                    </li>
                  ))}
                </ul>
              )}
              {coming.length > 0 && (
                <ul className="mt-5 flex flex-wrap gap-2 text-sm">
                  {coming.map(({ via }) => (
                    <li key={via} className="chip">
                      <Clock size={14} aria-hidden="true" />
                      {t("lingua.taughtIn", { language: name(via) })} · {t("divisions.pending")}
                    </li>
                  ))}
                </ul>
              )}
            </section>
          );
        })}
        <p className="mt-8 text-sm text-muted">{t("lingua.planned")}</p>
      </div>
    </>
  );
}
