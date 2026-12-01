import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import type { LoadedCourse } from "@lumenary/core/course";
import { LOCALE_META, languageName, type TFunction } from "@lumenary/core/i18n";
import { DIVISIONS } from "@lumenary/core/brand";
import { mdInline } from "@lumenary/core/markdown";
import { PageHeader } from "@lumenary/core/ui";
import { courses, href, i18n, matrixFor, matrixLabels, orderNote } from "@/lib/site";
import { COURSES_FILTER_ID, COURSES_LANGUAGES_ID, COURSES_MATRIX_ID, learnGroups, pairLanguages } from "@/lib/picker";
import { TOP_COUNT, worldLanguages } from "@/lib/languages";
import { CoursesBrowser, type BrowserGroup } from "@/components/CoursesBrowser";
import { OrderNote } from "@/components/OrderNote";
import { AllLanguages } from "@/components/AllLanguages";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const t = await i18n.getT(await i18n.resolveLocale(params));
  return { title: t("lingua.coursesTitle"), description: t("lingua.pairsLead") };
}

/** A course's card: its title and subtitle in the language it is taught in, its levels, and its link. */
function CourseCard({ loaded: { course, path, slugs }, locale, t }: { loaded: LoadedCourse; locale: string; t: TFunction }) {
  return (
    <article className="card flex h-full flex-col p-6">
      <div lang={course.locale} dir={LOCALE_META[course.locale].dir}>
        <h3 className="text-2xl font-semibold text-ink">{course.title}</h3>
        <p className="mt-2 leading-relaxed text-ink-2" dangerouslySetInnerHTML={{ __html: mdInline(course.subtitle) }} />
      </div>
      <p className="mt-4 flex flex-wrap gap-2 text-sm">
        <span className="chip">{t("lingua.taughtIn", { language: languageName(course.locale, locale) })}</span>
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
          {t("lingua.open")} <ArrowRight size={16} className="rtl:rotate-180" aria-hidden="true" />
        </Link>
      </div>
    </article>
  );
}

/**
 * /<locale>/courses/: every course, under the language it teaches, and the planned pairs that have no
 * course yet, with two filters, the language learned and the language it is taught in, and a switch
 * to the pairs matrix or to the world's 100 most spoken languages (src/components/CoursesBrowser.tsx;
 * `?learn=pt&via=es&view=matrix` or `?view=languages` sets them).
 * The front page's picker leads to one course; this lists them all, for a reader who wants to browse,
 * for search engines, and for a browser without JavaScript, which shows the whole list, then the
 * matrix, then all languages, without the filters. It reads the courses and src/lib/pairs.ts (through src/lib/picker.ts),
 * so a course that is added appears here, in the filters and in the matrix by itself.
 */
export default async function CoursesPage({ params }: { params: Promise<{ locale: string }> }) {
  const locale = await i18n.resolveLocale(params);
  const t = await i18n.getT(locale);
  const name = (tag: string) => languageName(tag, locale);
  // One order for every list of languages, by number of speakers: the picker's, the menus', the matrix's, the groups'.
  const learned = learnGroups(courses.getCourses());
  const menus = pairLanguages(learned);
  const groups: BrowserGroup[] = learned.map(({ learn, through }) => ({
    learn,
    name: name(learn),
    // The courses first, then the pairs still to come, as before the filters.
    entries: [
      ...through.flatMap(({ via, course }) => (course ? [{ via, key: course.path, card: <CourseCard loaded={course} locale={locale} t={t} /> }] : [])),
      ...through.flatMap(({ via, course }) => (course ? [] : [{ via, key: `${learn}-${via}`, coming: `${t("lingua.taughtIn", { language: name(via) })} · ${t("divisions.pending")}` }])),
    ],
  }));

  return (
    <>
      <PageHeader eyebrow={DIVISIONS.lingua} title={t("lingua.coursesTitle")} lead={t("lingua.pairsLead")} />
      <div className="container-page py-10 sm:py-14">
        {/* Without JavaScript the filters and the switch cannot work: the whole list, as it is built, and then the matrix. */}
        <noscript>
          <style>{`#${COURSES_FILTER_ID}{display:none}#${COURSES_MATRIX_ID},#${COURSES_LANGUAGES_ID}{display:block !important;margin-top:2.5rem}`}</style>
        </noscript>
        <CoursesBrowser
          groups={groups}
          names={Object.fromEntries([...menus.learn, ...menus.via].map((tag) => [tag, name(tag)]))}
          menus={menus}
          matrix={matrixFor(locale)}
          matrixLabels={matrixLabels(t)}
          note={<OrderNote {...orderNote(locale, t)} />}
          languages={
            <AllLanguages
              languages={worldLanguages(courses.getCourses(), locale)}
              link={(which, tag) => `${href(locale, "courses")}?${which}=${tag}`}
              labels={{
                title: t("lingua.languages.title", { n: TOP_COUNT }),
                lead: t("lingua.languages.lead"),
                language: t("lingua.languages.language"),
                learn: t("lingua.languages.learn"),
                via: t("lingua.languages.via"),
                available: t("lingua.matrix.available"),
                coming: t("lingua.matrix.coming"),
                pending: t("lingua.languages.pending"),
              }}
            />
          }
          labels={{
            title: t("lingua.filter.title"),
            learn: t("lingua.pairLearn"),
            via: t("lingua.pairVia"),
            all: t("lingua.filter.all"),
            // Templates, {placeholders} and all: the browser fills in the language and the number.
            option: t("lingua.filter.option"),
            comingOption: t("lingua.picker.comingOption"),
            count: t("lingua.filter.count"),
            planned: t("lingua.filter.planned"),
            reset: t("lingua.filter.reset"),
            none: t("lingua.filter.none"),
            view: t("lingua.matrix.view"),
            list: t("lingua.matrix.list"),
            matrix: t("lingua.matrix.matrix"),
            languages: t("lingua.languages.view"),
          }}
        />
        <p className="mt-8 text-sm text-muted">{t("lingua.planned")}</p>
      </div>
    </>
  );
}
