import "server-only";
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { LOCALE_META, type Locale } from "@lumenary/core/i18n";
import { acceptedForms, answerKey, meaningKey, type VocabEntry } from "../../scripts/vocab-answers.mjs";
import { unifiedCourse, type UnifiedWord, type VocabularyIndex } from "../../scripts/vocab-build.mjs";
import { courses } from "@/lib/site";
import type { VocabTotals } from "@/lib/achievements";
import { NAME_LISTS, npIndex, npSetFile, npSetPath } from "@/lib/names-places";
import type { LessonWordsFile, LevelWord, VocabSetFile } from "@/lib/vocab-round";
import { PACKS_ORIGIN, type Pack, type PackManifest } from "@/lib/word-packs";

/**
 * The vocabulary, on the server. Each course has one list of words per level: its lessons' words
 * (vocab.json) and the language's commonest words (content/core-words) merged by scripts/vocab-build.mjs, with
 * each level's counts, sets and share of everyday text committed in content/vocabulary/<course>.json.
 *
 * The browser loads one set at a time, /vocabulary/<course>/words/<level>-<set>.json
 * (src/app/vocabulary/[course]/words/[file]/route.ts), and for a lesson's own round the course's lesson
 * words, /vocabulary/<course>/lessons.json, which the apps carry. Without JavaScript each set is a plain table,
 * /vocabulary/<course>/words/<level>-<set>/ (src/lib/word-list-page.ts).
 */

/** A lesson needs this many words for its own round (Read shows a word and three other meanings). */
export const MIN_ROUND = 4;

const ROOT = path.join(process.cwd(), "content/lingua");
const INDEXES = path.join(process.cwd(), "content/vocabulary");

const lessonCache = new Map<string, VocabEntry[]>();

/** One lesson's words, as vocab.json lists them (none if it has no file). */
export function lessonWords(coursePath: string, slug: string): VocabEntry[] {
  const key = `${coursePath}/${slug}`;
  let words = lessonCache.get(key);
  if (!words) {
    const c = courses.getCourse(coursePath, "lingua");
    const p = c ? path.join(ROOT, c.dir, "lessons", slug, "vocab.json") : "";
    words = p && fs.existsSync(p) ? (JSON.parse(fs.readFileSync(p, "utf8")) as { words: VocabEntry[] }).words : [];
    lessonCache.set(key, words);
  }
  return words;
}

/** How many words a lesson's own round has (its words, each once). */
export function lessonCount(coursePath: string, slug: string): number {
  return new Set(lessonWords(coursePath, slug).map((w) => w.word)).size;
}

const indexes = new Map<string, VocabularyIndex>();

/** A course's committed counts: content/vocabulary/<course>.json. */
export function vocabIndex(coursePath: string): VocabularyIndex {
  let index = indexes.get(coursePath);
  if (!index) {
    index = JSON.parse(fs.readFileSync(path.join(INDEXES, `${coursePath}.json`), "utf8")) as VocabularyIndex;
    indexes.set(coursePath, index);
  }
  return index;
}

export interface VocabLevel {
  id: string;
  short: string;
  title: string;
  words: LevelWord[];
}

/** The word as scripts/vocab-answers.mjs widens it, with each reading its sources give. */
function entries(w: UnifiedWord): VocabEntry[] {
  const entry = (r?: string, ro?: string): VocabEntry => ({ word: w.w, meaning: w.m, lang: w.l, ...(r ? { reading: r } : {}), ...(ro ? { roman: ro } : {}) });
  return [entry(w.r, w.ro), ...(w.core?.r || w.core?.ro ? [entry(w.core.r ?? w.r, w.core.ro ?? w.ro)] : [])];
}

const built = new Map<string, VocabLevel[]>();

/**
 * A course's words, level by level, each once. Each word carries the other ways Write accepts it (`a`): its own
 * widened forms and regional synonyms, and those of every word of the course with the same meaning. A word that a
 * lesson teaches is also found by the meaning the core words give it.
 */
export function courseVocab(coursePath: string): VocabLevel[] {
  const done = built.get(coursePath);
  if (done) return done;
  const c = courses.getCourse(coursePath, "lingua");
  if (!c) return [];
  const learn = c.course.learn ?? "";
  const locale = c.course.locale;
  const unified = unifiedCourse(coursePath);

  // for each meaning, every way to write a word that has it
  const accepted = new Map<string, Map<string, string>>();
  for (const { id, words } of unified.levels)
    for (const w of words) {
      const forms = [...entries(w).flatMap((e) => acceptedForms(e, learn, id, locale)), ...(w.y ?? []).flatMap((y) => acceptedForms({ word: y, meaning: w.m, lang: learn }, learn, id, locale))];
      for (const k of new Set([w.m, ...w.glosses].map(meaningKey))) {
        const all = accepted.get(k) ?? new Map<string, string>();
        for (const f of forms) if (!all.has(answerKey(f))) all.set(answerKey(f), f);
        accepted.set(k, all);
      }
    }

  const levels = unified.levels.map(({ id, words }, i): VocabLevel => ({
    id,
    short: c.course.levels[i]!.short,
    title: c.course.levels[i]!.title,
    words: words.map((w): LevelWord => {
      // the meanings it is shown with: its own, and for a lesson's word each lesson's
      const shown = new Set([w.m, ...Object.values(w.variants ?? {}).map((v) => v.m)].map(meaningKey));
      const a = new Map([...shown].flatMap((k) => [...(accepted.get(k) ?? [])]));
      a.delete(answerKey(w.w));
      return {
        w: w.w,
        m: w.m,
        l: w.l,
        ...(w.r ? { r: w.r } : {}),
        ...(w.ro ? { ro: w.ro } : {}),
        ...(w.g ? { g: w.g } : {}),
        s: w.lessons,
        v: id,
        ...(w.variants ? { lm: w.variants } : {}),
        ...(a.size ? { a: [...a.values()] } : {}),
      };
    }),
  }));
  built.set(coursePath, levels);
  return levels;
}

/** A set's file name: a1-001. */
export const setName = (level: string, n: number) => `${level}-${String(n).padStart(3, "0")}`;
/** A set file's path on the site. */
export const setPath = (course: string, level: string, n: number) => `/vocabulary/${course}/words/${setName(level, n)}.json`;

/** The file the browser loads for one set. (A set's words all have its level, and no lesson's own wording.) */
export function setFile(coursePath: string, levelId: string, n: number): VocabSetFile {
  const index = vocabIndex(coursePath);
  const sets = index.levels.find((l) => l.id === levelId)?.sets ?? [];
  const from = sets.slice(0, n - 1).reduce((sum, s) => sum + s.count, 0);
  const words = courseVocab(coursePath).find((l) => l.id === levelId)?.words.slice(from, from + (sets[n - 1]?.count ?? 0)) ?? [];
  return { version: 1, course: coursePath, learn: index.learn, level: levelId, set: n, words: words.map(({ v: _v, lm: _lm, ...w }) => w) };
}

/** Every set file of every course, for the static export. */
export function allSets(): { course: string; level: string; n: number }[] {
  return courses.getCourses().flatMap((c) => vocabIndex(c.path).levels.flatMap((l) => l.sets.map((s) => ({ course: c.path, level: l.id, n: s.n }))));
}

/** The words a course's lessons teach, for the lessons' own rounds: one small file, which the apps carry. */
export function lessonWordsFile(coursePath: string): LessonWordsFile {
  return { version: 1, course: coursePath, learn: vocabIndex(coursePath).learn, words: courseVocab(coursePath).flatMap((l) => l.words.filter((w) => w.s.length > 0)) };
}

/** Whether a level has words that no lesson teaches. In the apps those come in a word pack; the rest the apps carry. */
export const hasPack = (level: VocabularyIndex["levels"][number]) => level.count > level.fromLessons;

/**
 * How many words each course teaches, for the vocabulary achievements (the catalogue's `site` data): per level and
 * in all, from the committed counts. `moved` places the words whose old records name another level.
 */
export function vocabTotals(): VocabTotals {
  return {
    vocab: Object.fromEntries(
      courses.getCourses().map((c) => {
        const index = vocabIndex(c.path);
        return [c.path, { levels: Object.fromEntries(index.levels.map((l) => [l.id, l.count])), words: index.words, moved: index.moved }];
      }),
    ),
  };
}

/** Numbers and shares of text in a page's language (a share rounded down: 97.6% is "97%"). */
export function formatters(locale: Locale) {
  const intl = LOCALE_META[locale]?.intl ?? locale;
  const num = new Intl.NumberFormat(intl);
  const pct = new Intl.NumberFormat(intl, { style: "percent", maximumFractionDigits: 0 });
  return { num: (n: number) => num.format(n), pct: (x: number) => pct.format(Math.floor(x * 100) / 100) };
}

/**
 * What a course's words amount to, for its course page: how many words its levels with core words have, and the
 * share of everyday text they cover; null when no level has core words.
 */
export function vocabSummary(coursePath: string): { words: number; coverage: number; levels: string[] } | null {
  const covered = vocabIndex(coursePath).levels.filter((l) => l.coverage !== null);
  const last = covered.at(-1);
  return last ? { words: covered.reduce((n, l) => n + l.count, 0), coverage: last.coverage!, levels: covered.map((l) => l.id) } : null;
}

/**
 * The word packs (src/lib/word-packs.ts): one per level with words that no lesson teaches, listing its set files with
 * their total size and the SHA-256 of their contents (each exactly as the set route serves it); and one per list
 * of names and places.
 */
export function packManifest(): PackManifest {
  const packs: Pack[] = [];
  const add = (course: string, level: string, files: string[], bodies: string[]) => {
    const all = bodies.join("");
    packs.push({ id: `${course}/${level}`, course, level, files, bytes: Buffer.byteLength(all, "utf8"), hash: createHash("sha256").update(all, "utf8").digest("hex") });
  };
  for (const c of courses.getCourses())
    for (const l of vocabIndex(c.path).levels)
      if (hasPack(l))
        add(
          c.path,
          l.id,
          l.sets.map((s) => setPath(c.path, l.id, s.n)),
          l.sets.map((s) => JSON.stringify(setFile(c.path, l.id, s.n))),
        );
  for (const c of courses.getCourses())
    for (const [pack, lists] of [["places", ["places"]], ["names", NAME_LISTS]] as const) {
      const sets = lists.flatMap((list) => (npIndex(c.path)?.lists[list]?.sets ?? []).map((s) => [list, s.n] as const));
      if (!sets.length) continue;
      add(
        c.path,
        pack,
        sets.map(([list, n]) => npSetPath(c.path, list, n)),
        sets.map(([list, n]) => JSON.stringify(npSetFile(c.path, list, n))),
      );
    }
  return { version: 1, origin: PACKS_ORIGIN, packs };
}
