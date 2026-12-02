import "server-only";
import fs from "node:fs";
import path from "node:path";

/**
 * Core words, on the server: each course's frequency-ranked vocabulary as committed, A1 to C2, in files of 100
 * (content/core-words/<course>/, written by scripts/core-words.py from wordfreq and Wiktionary, CC BY-SA
 * 4.0). They are a source of the one vocabulary (src/lib/vocab.ts, scripts/vocab-build.mjs), which is what
 * the pages and the practice show.
 */

export const CORE_ROOT = path.join(process.cwd(), "content/core-words");

export interface CoreSetMeta {
  n: number;
  count: number;
  first: string;
  last: string;
}
export interface CoreLevel {
  id: string;
  /** Ranks in the language's list (cumulative bands: A1 1–500, A2 501–1,000 …). */
  from: number;
  to: number;
  /** Words shipped: every ranked word with a meaning in the teaching language. */
  count: number;
  /** Share of the band's words with a meaning in the teaching language. */
  glossed: number;
  /** A level of a course taught in another language than English ships only when 95% of it is glossed. */
  shipped: boolean;
  /** Share of running words of general text that this level and those below it cover. */
  coverage: number;
  sets: CoreSetMeta[];
}
export interface CoreIndex {
  version: 1;
  course: string;
  learn: string;
  teach: string;
  total: number;
  credited: number;
  c2: { target: number; words: number; reached: boolean; exhausted?: boolean; ranked?: number; coverage: number };
  levels: CoreLevel[];
  excluded: string[];
}
/** One core word as committed: the lemma, its gloss, its part of speech and its frequency (parts per billion). */
export interface CoreWord {
  w: string;
  m: string;
  p: string;
  n: number;
  /** Reading in kana (Japanese). */
  r?: string;
  /** Romanisation: pinyin (Chinese), Wiktionary's transliteration (Arabic, Hindi). */
  ro?: string;
  /** The region Wiktionary gives the word's main sense (ES, 419, BR, GB …). */
  g?: string;
  /** Regional synonyms Wiktionary gives, which Write accepts too (coche · carro). */
  y?: string[];
}
const indexes = new Map<string, CoreIndex | null>();

/** A course's core-word index, or null when it has none. */
export function coreIndex(coursePath: string): CoreIndex | null {
  if (!indexes.has(coursePath)) {
    const p = path.join(CORE_ROOT, coursePath, "index.json");
    indexes.set(coursePath, fs.existsSync(p) ? (JSON.parse(fs.readFileSync(p, "utf8")) as CoreIndex) : null);
  }
  return indexes.get(coursePath)!;
}

/** The levels of a course that ship core words. */
export function shippedLevels(coursePath: string): CoreLevel[] {
  return coreIndex(coursePath)?.levels.filter((l) => l.shipped && l.count > 0) ?? [];
}

/** One set's words, as committed. */
export function coreSetWords(coursePath: string, level: string, n: number): CoreWord[] {
  const p = path.join(CORE_ROOT, coursePath, level, `${String(n).padStart(3, "0")}.json`);
  return fs.existsSync(p) ? (JSON.parse(fs.readFileSync(p, "utf8")) as { words: CoreWord[] }).words : [];
}
