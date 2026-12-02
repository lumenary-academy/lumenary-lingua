import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { languageName } from "@lumenary/core/i18n";
import { PageHeader } from "@lumenary/core/ui";
import { VocabListsOpen } from "@/components/VocabListsOpen";
import { VocabPractice, type NamesPlacesInfo, type SetInfo, type VocabLessonInfo, type VocabLevelInfo, type WordNotes } from "@/components/VocabPractice";
import { NP_LISTS, npIndex, npSetName } from "@/lib/names-places";
import { courses, href, i18n } from "@/lib/site";
import { formatters, hasPack, lessonCount, lessonWords, setName, vocabIndex, vocabSummary } from "@/lib/vocab";

export const dynamicParams = false;

/** Each course's vocabulary page, in the locale it is taught in: /en/spanish/vocabulary/. */
export function generateStaticParams() {
  return courses.getCourses().map((c) => ({ locale: c.course.locale, course: c.path }));
}

type Params = { params: Promise<{ locale: string; course: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { course } = await params;
  const locale = await i18n.resolveLocale(params);
  const c = courses.getCourse(course, "lingua");
  if (!c) return {};
  const t = await i18n.getT(locale);
  return { title: `${t("vocab.title")} · ${c.course.title}`, description: lead(c.path, languageName(c.course.learn ?? "", locale), t) };
}

/** What the page says its words are: the lessons' words and the language's commonest words, or the lessons' words alone. */
const lead = (coursePath: string, language: string, t: (key: string, values?: Record<string, string>) => string) => (vocabSummary(coursePath) ? t("vocab.core.lead", { language }) : t("vocab.lead"));

/**
 * The sets of a level as a plain table, each linking to its word list (a plain HTML page): the words
 * without JavaScript. Folded away once the page runs.
 */
function SetTable({ level, link, labels }: { level: { sets: SetInfo[] }; link: (n: number) => string; labels: { sets: string; set: string; words: string; list: string } }) {
  return (
    <details data-vocab-list open className="mt-5">
      <summary className="cursor-pointer text-sm font-semibold text-ink-2 hover:text-ink">
        {labels.sets} ({level.sets.length})
      </summary>
      <div className="mt-3 overflow-x-auto">
        <table className="vocab-table">
          <thead>
            <tr>
              <th scope="col">{labels.set}</th>
              <th scope="col">{labels.words}</th>
              <th scope="col">{labels.list}</th>
            </tr>
          </thead>
          <tbody>
            {level.sets.map((s) => (
              <tr key={s.n}>
                <td>{s.n}</td>
                <td dir="auto">
                  {s.first} … {s.last}
                </td>
                <td>
                  <a className="link" href={link(s.n)}>
                    {labels.list}
                  </a>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}

/**
 * /<locale>/<course>/vocabulary/: the course's words, level by level, to practise in two ways, Read (a word, choose
 * its meaning) and Write (a meaning, type the word), in sets of 100 or by lesson; ?lesson=<slug> adds a round of
 * one lesson's words. Without JavaScript it lists each level's sets, each with its word list.
 */
export default async function VocabularyPage({ params }: Params) {
  const { course } = await params;
  const locale = await i18n.resolveLocale(params);
  const c = courses.getCourse(course, "lingua");
  if (!c || c.course.locale !== locale) notFound();
  const t = await i18n.getT(locale);
  const lessons: VocabLessonInfo[] = c.course.levels.flatMap((l) => l.lessons.map((slug) => ({ slug, level: l.id, title: courses.getCourseLesson(c, slug).frontmatter.title, count: lessonCount(c.path, slug) })));
  const learnName = languageName(c.course.learn ?? "", locale);
  const { num, pct } = formatters(locale);
  const index = vocabIndex(c.path);
  const setLabels = { sets: t("vocab.core.sets"), set: t("vocab.core.set"), words: t("vocab.core.range"), list: t("vocab.core.list") };
  const levels: VocabLevelInfo[] = index.levels.map((l, i) => {
    const { short, title, lessons: slugs } = c.course.levels[i]!;
    return {
      id: l.id,
      short,
      title,
      note: l.coverage === null ? t("vocab.words", { n: num(l.count) }) : t("vocab.core.levelCoverage", { n: num(l.count), pct: pct(l.coverage) }),
      sets: l.sets,
      pack: hasPack(l),
      fromLessons: new Set(slugs.flatMap((slug) => lessonWords(c.path, slug).map((w) => w.word))).size,
    };
  });
  const covered = index.levels.filter((l) => l.coverage !== null);
  const missing = levels.filter((l) => !covered.some((x) => x.id === l.id)).map((l) => l.short);
  const notes: WordNotes = {
    ...(covered.at(-1)?.id === "c2" ? { c2: t("vocab.core.c2", { n: num(index.words), pct: pct(covered.at(-1)!.coverage!) }) } : {}),
    ...(missing.length && covered.length ? { notShipped: t("vocab.core.notShipped", { levels: missing.join(", ") }) } : {}),
    ...(covered.length ? { credit: t("vocab.core.credit") } : {}),
  };
  const tables = Object.fromEntries(index.levels.map((l) => [l.id, <SetTable key={l.id} level={l} link={(n) => `/vocabulary/${c.path}/words/${setName(l.id, n)}.html`} labels={setLabels} />]));
  const npi = npIndex(c.path);
  const np: NamesPlacesInfo = {
    lists: NP_LISTS.filter((id) => npi?.lists[id]?.count).map((id) => ({ id, title: t(`vocab.np.${id}`), note: t(`vocab.np.${id}Note`, { language: learnName }), count: npi!.lists[id].count, sets: npi!.lists[id].sets })),
    ...(npi?.coverage ? { coverage: t("vocab.np.coverage", { core: pct(npi.coverage.core), with: pct(npi.coverage.withNamesPlaces) }) } : {}),
    tables: Object.fromEntries(NP_LISTS.filter((id) => npi?.lists[id]?.count).map((id) => [id, <SetTable key={id} level={npi!.lists[id]} link={(n) => `/vocabulary/${c.path}/names-places/${npSetName(id, n)}.html`} labels={setLabels} />])),
  };
  return (
    <i18n.Messages locale={locale} ns={["vocab", "lingua.say", "exercise", "common"]}>
      <div data-learn={c.course.learn}>
        <PageHeader eyebrow={c.course.title} title={t("vocab.title")} lead={lead(c.path, learnName, t)}>
          <p className="mt-4 max-w-2xl text-sm text-muted">{t("vocab.progressNote")}</p>
          <p className="mt-4">
            <Link href={href(locale, c.path)} className="link text-sm">
              {c.course.ui.backTo} {c.course.title}
            </Link>
          </p>
        </PageHeader>
        <div className="container-page max-w-4xl py-10">
          <VocabListsOpen />
          <VocabPractice
            course={c.path}
            learn={c.course.learn ?? ""}
            learnName={learnName}
            levels={levels}
            lessons={lessons}
            notes={notes}
            tables={tables}
            np={np}
          />
        </div>
      </div>
    </i18n.Messages>
  );
}
