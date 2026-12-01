import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { LOCALE_META, languageName, type Locale } from "@lumenary/core/i18n";
import { PageHeader } from "@lumenary/core/ui";
import { VocabListsOpen } from "@/components/VocabListsOpen";
import { VocabPractice, type CoreInfo, type NamesPlacesInfo, type VocabLessonInfo } from "@/components/VocabPractice";
import { NP_LISTS, npIndex, npSetName } from "@/lib/names-places";
import { coreIndex, formatters, setName, shippedLevels, type CoreLevel } from "@/lib/core-words";
import { courses, href, i18n } from "@/lib/site";
import { courseVocab, lessonCount } from "@/lib/vocab";
import type { LevelWord } from "@/lib/vocab-round";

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
  return { title: `${t("vocab.title")} · ${c.course.title}`, description: t("vocab.lead") };
}

/** A region's name in the page's language (BR → Brazil, Brasil, البرازيل). */
function regionNamer(locale: Locale) {
  let names: Intl.DisplayNames | null = null;
  try {
    names = new Intl.DisplayNames([LOCALE_META[locale].intl], { type: "region" });
  } catch {}
  return (code: string) => names?.of(code) ?? code;
}

/**
 * A level's words as a plain table: the page's word list without JavaScript, and a list to read with it.
 * Its rows carry no classes (`.vocab-table` in globals.css styles them): a level can have hundreds.
 */
function WordTable({ words, locale, labels }: { words: LevelWord[]; locale: Locale; labels: { list: string; word: string; meaning: string } }) {
  const region = regionNamer(locale);
  return (
    <details data-vocab-list open className="mt-5">
      <summary className="cursor-pointer text-sm font-semibold text-ink-2 hover:text-ink">
        {labels.list} ({words.length})
      </summary>
      <div className="mt-3 overflow-x-auto">
        <table className="vocab-table">
          <thead>
            <tr>
              <th scope="col">{labels.word}</th>
              <th scope="col">{labels.meaning}</th>
            </tr>
          </thead>
          <tbody>
            {words.map((w, i) => (
              <tr key={i}>
                <td lang={w.l} dir="auto">
                  {w.w}
                  {(w.r || w.ro) && <small dir="auto">{[w.r, w.ro].filter(Boolean).join(" · ")}</small>}
                  {w.g && <small lang={locale}>{region(w.g)}</small>}
                </td>
                <td>{w.m}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}

/**
 * A level's sets of core words as a plain table, each linking to its word list (a plain HTML page): the
 * core words without JavaScript. Folded away once the page runs, like the lesson words' lists.
 */
function SetTable({ level, link, labels }: { level: Pick<CoreLevel, "sets">; link: (n: number) => string; labels: { sets: string; set: string; words: string; list: string } }) {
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
 * /<locale>/<course>/vocabulary/: the words of the course's lessons, level by level, to practise in two
 * ways, Read (a word, choose its meaning) and Write (a meaning, type the word); ?lesson=<slug> adds a
 * round of one lesson's words. Without JavaScript it is a list of each level's words.
 */
export default async function VocabularyPage({ params }: Params) {
  const { course } = await params;
  const locale = await i18n.resolveLocale(params);
  const c = courses.getCourse(course, "lingua");
  if (!c || c.course.locale !== locale) notFound();
  const t = await i18n.getT(locale);
  const levels = courseVocab(c.path);
  const lessons: VocabLessonInfo[] = c.course.levels.flatMap((l) => l.lessons.map((slug) => ({ slug, level: l.id, title: courses.getCourseLesson(c, slug).frontmatter.title, count: lessonCount(c.path, slug) })));
  const labels = { list: t("vocab.list"), word: t("vocab.word"), meaning: t("vocab.meaning") };
  const learnName = languageName(c.course.learn ?? "", locale);
  const index = coreIndex(c.path);
  const shipped = shippedLevels(c.path);
  const { num, pct } = formatters(locale);
  const short = (id: string) => c.course.levels.find((l) => l.id === id)?.short ?? id.toUpperCase();
  const missing = index?.levels.filter((l) => !l.shipped).map((l) => short(l.id)) ?? [];
  const npi = npIndex(c.path);
  const setLabels = { sets: t("vocab.core.sets"), set: t("vocab.core.set"), words: t("vocab.core.range"), list: t("vocab.core.list") };
  const np: NamesPlacesInfo = {
    lists: NP_LISTS.filter((id) => npi?.lists[id]?.count).map((id) => ({ id, title: t(`vocab.np.${id}`), note: t(`vocab.np.${id}Note`, { language: learnName }), count: npi!.lists[id].count, sets: npi!.lists[id].sets })),
    ...(npi?.coverage ? { coverage: t("vocab.np.coverage", { core: pct(npi.coverage.core), with: pct(npi.coverage.withNamesPlaces) }) } : {}),
    tables: Object.fromEntries(NP_LISTS.filter((id) => npi?.lists[id]?.count).map((id) => [id, <SetTable key={id} level={npi!.lists[id]} link={(n) => `/vocabulary/${c.path}/names-places/${npSetName(id, n)}.html`} labels={setLabels} />])),
  };
  const core: CoreInfo = {
    levels: shipped.map((l) => ({
      id: l.id,
      short: short(l.id),
      title: c.course.levels.find((x) => x.id === l.id)?.title ?? "",
      count: l.count,
      note: t("vocab.core.levelCoverage", { n: num(l.count), pct: pct(l.coverage) }),
      sets: l.sets,
    })),
    ...(index && shipped.some((l) => l.id === "c2") ? { c2: t("vocab.core.c2", { n: num(index.c2.words), pct: pct(index.c2.coverage) }) } : {}),
    ...(missing.length && shipped.length ? { notShipped: t("vocab.core.notShipped", { levels: missing.join(", ") }) } : {}),
    tables: Object.fromEntries(shipped.map((l) => [l.id, <SetTable key={l.id} level={l} link={(n) => `/vocabulary/${c.path}/core/${setName(l.id, n)}.html`} labels={{ sets: t("vocab.core.sets"), set: t("vocab.core.set"), words: t("vocab.core.range"), list: t("vocab.core.list") }} />])),
  };
  return (
    <i18n.Messages locale={locale} ns={["vocab", "lingua.say", "exercise", "common"]}>
      <div data-learn={c.course.learn}>
        <PageHeader eyebrow={c.course.title} title={t("vocab.title")} lead={t("vocab.lead")}>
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
            levels={levels.map((l) => ({ id: l.id, short: l.short, title: l.title, count: l.words.length }))}
            lessons={lessons}
            tables={Object.fromEntries(levels.map((l) => [l.id, <WordTable key={l.id} words={l.words} locale={locale} labels={labels} />]))}
            core={core}
            np={np}
          />
        </div>
      </div>
    </i18n.Messages>
  );
}
