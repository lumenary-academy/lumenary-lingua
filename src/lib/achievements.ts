import {
  closest,
  courseCompleted,
  courseExplored,
  coursesStarted,
  custom,
  exercisesSolved,
  lessonCompleted,
  lessonsVisited,
  levelCompleted,
  tally,
  type Achievement,
  type Tally,
} from "@lumenary/core/achievements/engine";
import type { StoreWithVocab } from "@/lib/vocab-progress";
import { NAME_PLACE, parseVocabKey, type Mode } from "@/lib/vocab-round";

/**
 * Lumenary Lingua's achievements: small milestones read from the learner's own progress, which is
 * optional and stays in their browser (`@lumenary/core/progress`). They count only learning: lessons
 * opened, exercises solved, levels and courses worked through. Nothing commercial, no streaks, no
 * rankings, no deadlines. "A course" is any one course. docs/achievements.md lists them.
 *
 * The "words" group reads the vocabulary practice's records (`vocab`, src/lib/vocab-progress.ts)
 * through the core's `custom` measure, against each course's committed word lists (`VocabTotals`, in
 * the catalogue's `site` data).
 *
 * Ids are frozen: never rename or reuse one (they are stored in learners' browsers). Titles and
 * descriptions are `achievements.titles.<id>` and `achievements.descriptions.<id>` in
 * src/i18n/messages; group headings come from @lumenary/core, except "words", which is Lingua's.
 */
export const LEVELS = ["a1", "a2", "b1", "b2", "c1", "c2"] as const;

/**
 * How many words each course has, from its committed list (content/vocabulary/<course>.json; src/lib/vocab.ts,
 * `vocabTotals`): per level and in all. A word is in one level only. `moved` gives the level of each word that older
 * records may name under another level.
 */
export interface VocabTotals {
  vocab: Record<string, { levels: Record<string, number>; words: number; moved?: Record<string, string> }>;
}

/**
 * The level a word written right counts for, or null. Records name the level practised (`in`). Older ones name the
 * lesson's level, or `core-<band>` for a core word; since the two lists became one, a word that both had, or that
 * two levels taught, counts for its one level (`moved`). A record with no level counts for none.
 */
export function levelOfRecord(word: string, levels: readonly string[], moved: Record<string, string> = {}): string | null {
  if (levels.length === 0) return null;
  return Object.hasOwn(moved, word) ? moved[word]! : levels.at(-1)!.replace(/^core-/, "");
}

/** The distinct words answered right (Write's or Read's), each with its course and the levels its record names. */
function answeredRight(p: StoreWithVocab, mode: Mode) {
  const out: { course: string; word: string; levels: string[] }[] = [];
  for (const [key, rec] of Object.entries(p.vocab ?? {})) {
    const parsed = parseVocabKey(key);
    if (parsed?.mode === mode && rec && rec.right > 0 && !NAME_PLACE.test(parsed.word)) out.push({ course: parsed.course, word: parsed.word, levels: rec.in ?? [] });
  }
  return out;
}

/**
 * Measures of the vocabulary practice. A word is a course's word (`vocab:<course>/<word>`): the same
 * word in two courses counts twice, once for each. Written right means right at least once, whatever
 * came before or after.
 */
/** Distinct words written correctly in Write, across courses, at least `n`. */
export const wordsWritten = (n: number) => custom<StoreWithVocab>((p) => tally(answeredRight(p, "write").length, n));
/** Distinct words whose meaning was chosen correctly in Read, across courses, at least `n`. */
export const wordsRead = (n: number) => custom<StoreWithVocab>((p) => tally(answeredRight(p, "read").length, n));
/**
 * Every word of one level of one course written correctly (`levelOfRecord` says which level a word counts for). The
 * level nearest to done is shown; totals come from the catalogue.
 */
export const vocabLevel = () =>
  custom<StoreWithVocab, VocabTotals>((p, site) => {
    const done = new Map<string, number>();
    for (const w of answeredRight(p, "write")) {
      const level = levelOfRecord(w.word, w.levels, site?.vocab[w.course]?.moved);
      if (level) done.set(`${w.course}/${level}`, (done.get(`${w.course}/${level}`) ?? 0) + 1);
    }
    return closest(Object.entries(site?.vocab ?? {}).flatMap(([course, c]): Tally[] => Object.entries(c.levels).map(([l, need]) => tally(done.get(`${course}/${l}`) ?? 0, need))));
  });
/** Every word of one course, all its levels, written correctly. The course nearest to done is shown. */
export const vocabCourse = () =>
  custom<StoreWithVocab, VocabTotals>((p, site) => {
    const done = new Map<string, number>();
    for (const w of answeredRight(p, "write")) done.set(w.course, (done.get(w.course) ?? 0) + 1);
    return closest(Object.entries(site?.vocab ?? {}).map(([course, c]) => tally(done.get(course) ?? 0, c.words)));
  });
/** Courses whose words were practised (any answer, in Read or Write), at least `n`. */
export const vocabCourses = (n: number) =>
  custom<StoreWithVocab>((p) => {
    const courses = new Set<string>();
    for (const [key, rec] of Object.entries(p.vocab ?? {})) {
      const parsed = parseVocabKey(key);
      if (parsed && rec && rec.tries > 0 && !NAME_PLACE.test(parsed.word)) courses.add(parsed.course);
    }
    return tally(courses.size, n);
  });

export const ACHIEVEMENTS: readonly Achievement[] = [
  { id: "first-lesson", group: "lessons", measure: lessonsVisited(1) },
  { id: "lessons-10", group: "lessons", measure: lessonsVisited(10) },
  { id: "lessons-25", group: "lessons", measure: lessonsVisited(25) },
  { id: "first-exercise", group: "exercises", measure: exercisesSolved(1) },
  { id: "exercises-10", group: "exercises", measure: exercisesSolved(10) },
  { id: "exercises-100", group: "exercises", measure: exercisesSolved(100) },
  { id: "exercises-250", group: "exercises", measure: exercisesSolved(250) },
  { id: "lesson-complete", group: "exercises", measure: lessonCompleted() },
  ...LEVELS.map((level): Achievement => ({ id: `level-${level}`, group: "levels", measure: levelCompleted(level) })),
  { id: "course-explored", group: "courses", measure: courseExplored() },
  { id: "course-complete", group: "courses", measure: courseCompleted() },
  { id: "courses-2", group: "courses", measure: coursesStarted(2) },
  { id: "first-word", group: "words", measure: wordsWritten(1) },
  { id: "words-50", group: "words", measure: wordsWritten(50) },
  { id: "words-250", group: "words", measure: wordsWritten(250) },
  { id: "words-1000", group: "words", measure: wordsWritten(1000) },
  { id: "words-read-100", group: "words", measure: wordsRead(100) },
  { id: "vocab-level", group: "words", measure: vocabLevel() },
  { id: "vocab-course", group: "words", measure: vocabCourse() },
  { id: "vocab-courses-2", group: "words", measure: vocabCourses(2) },
];

/** Where the catalogue is served (src/app/achievements.json/route.ts). */
export const CATALOGUE_URL = "/achievements.json";
