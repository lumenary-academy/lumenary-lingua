import "server-only";
import fs from "node:fs";
import path from "node:path";
import { acceptedByMeaning, answerKey, meaningKey, type VocabEntry } from "../../scripts/vocab-answers.mjs";
import { courses } from "@/lib/site";
import type { LevelWord, VocabLevelFile } from "@/lib/vocab-round";

/**
 * Vocabulary practice, on the server: each lesson's words (content/lingua/<course>/lessons/<slug>/vocab.json,
 * written by scripts/vocab-extract.mjs from the lesson's tables), gathered by level, with the answers
 * Write accepts (scripts/vocab-answers.mjs). The browser loads one level at a time, from
 * /vocabulary/<course>/<level>.json (src/app/vocabulary/[course]/[file]/route.ts).
 */

/** A lesson needs this many words for its own round (Read shows a word and three other meanings). */
export const MIN_ROUND = 4;

const ROOT = path.join(process.cwd(), "content/lingua");
const cache = new Map<string, VocabEntry[]>();

/** One lesson's words, as vocab.json lists them (none if it has no file). */
export function lessonWords(coursePath: string, slug: string): VocabEntry[] {
  const key = `${coursePath}/${slug}`;
  let words = cache.get(key);
  if (!words) {
    const c = courses.getCourse(coursePath, "lingua");
    const p = c ? path.join(ROOT, c.dir, "lessons", slug, "vocab.json") : "";
    words = p && fs.existsSync(p) ? (JSON.parse(fs.readFileSync(p, "utf8")) as { words: VocabEntry[] }).words : [];
    cache.set(key, words);
  }
  return words;
}

export interface VocabLevel {
  id: string;
  short: string;
  title: string;
  words: LevelWord[];
}

const built = new Map<string, VocabLevel[]>();

/**
 * A course's words, level by level: a word met in several lessons of a level with the same meaning is
 * listed once, with every lesson it is in. Each word carries the other ways Write accepts it (`a`):
 * its own widened forms, and those of every word of the course with the same meaning.
 */
export function courseVocab(coursePath: string): VocabLevel[] {
  const done = built.get(coursePath);
  if (done) return done;
  const c = courses.getCourse(coursePath, "lingua");
  if (!c) return [];
  const all = c.course.levels.flatMap((level) => level.lessons.flatMap((slug) => lessonWords(coursePath, slug).map((w) => ({ ...w, level: level.id, slug }))));
  const accepted = acceptedByMeaning(all, c.course.learn ?? "");
  const levels = c.course.levels.map((level): VocabLevel => {
    const byKey = new Map<string, LevelWord>();
    for (const w of all) {
      if (w.level !== level.id) continue;
      const k = `${w.word}\u0000${meaningKey(w.meaning)}`;
      const seen = byKey.get(k);
      if (seen) {
        if (!seen.s.includes(w.slug)) seen.s.push(w.slug);
        continue;
      }
      const own = answerKey(w.word);
      const a = (accepted.get(meaningKey(w.meaning)) ?? []).filter((x) => answerKey(x) !== own);
      byKey.set(k, { w: w.word, m: w.meaning, l: w.lang, ...(w.reading ? { r: w.reading } : {}), ...(w.roman ? { ro: w.roman } : {}), ...(w.region ? { g: w.region } : {}), s: [w.slug], ...(a.length ? { a } : {}) });
    }
    return { id: level.id, short: level.short, title: level.title, words: [...byKey.values()] };
  });
  built.set(coursePath, levels);
  return levels;
}

/** The file the browser loads for one level of a course. */
export function levelFile(coursePath: string, levelId: string): VocabLevelFile {
  const c = courses.getCourse(coursePath, "lingua");
  const level = courseVocab(coursePath).find((l) => l.id === levelId);
  return { version: 1, course: coursePath, learn: c?.course.learn ?? "", level: levelId, words: level?.words ?? [] };
}

/** How many words a lesson's own round has (its words, each once). */
export function lessonCount(coursePath: string, slug: string): number {
  return new Set(lessonWords(coursePath, slug).map((w) => w.word)).size;
}
