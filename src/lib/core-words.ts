import "server-only";
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { LOCALE_META, type Locale } from "@lumenary/core/i18n";
import { acceptedForms, answerKey, meaningKey, type VocabEntry } from "../../scripts/vocab-answers.mjs";
import { courses } from "@/lib/site";
import type { LevelWord } from "@/lib/vocab-round";
import { NP_LISTS, npIndex, npSetFile, npSetPath } from "@/lib/names-places";
import { PACKS_ORIGIN, type Pack, type PackManifest } from "@/lib/word-packs";

/**
 * Core words, on the server: each course's frequency-ranked vocabulary, A1 to C2, in sets of 100
 * (content/core-words/<course>/, written by scripts/core-words.py from wordfreq and Wiktionary, CC BY-SA
 * 4.0). The browser loads one set at a time, /vocabulary/<course>/core/<level>-<set>.json
 * (src/app/vocabulary/[course]/core/[file]/route.ts); without JavaScript, each set is a plain table at
 * /vocabulary/<course>/core/<level>-<set>.html.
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
export interface CoreSetFile {
  version: 1;
  course: string;
  learn: string;
  level: string;
  set: number;
  words: LevelWord[];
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

/** A set's file name: a1-001. */
export const setName = (level: string, n: number) => `${level}-${String(n).padStart(3, "0")}`;

/** One set's words, as committed. */
export function coreSetWords(coursePath: string, level: string, n: number): CoreWord[] {
  const p = path.join(CORE_ROOT, coursePath, level, `${String(n).padStart(3, "0")}.json`);
  return fs.existsSync(p) ? (JSON.parse(fs.readFileSync(p, "utf8")) as { words: CoreWord[] }).words : [];
}

const entry = (w: CoreWord, lang: string): VocabEntry => ({ word: w.w, meaning: w.m, lang, ...(w.r ? { reading: w.r } : {}), ...(w.ro ? { roman: w.ro } : {}) });

const acceptedCache = new Map<string, Map<string, string[]>>();

/**
 * For each meaning among a course's core words, every way Write accepts a word with it: each word's own
 * widened forms (the course's typed-answer rules, scripts/vocab-answers.mjs) and its regional synonyms.
 */
function acceptedByMeaning(coursePath: string): Map<string, string[]> {
  let out = acceptedCache.get(coursePath);
  if (out) return out;
  out = new Map();
  const c = courses.getCourse(coursePath, "lingua");
  const learn = c?.course.learn ?? "";
  for (const level of shippedLevels(coursePath))
    for (const s of level.sets)
      for (const w of coreSetWords(coursePath, level.id, s.n)) {
        const k = meaningKey(w.m);
        const forms = [...acceptedForms(entry(w, learn), learn, level.id), ...(w.y ?? []).flatMap((y) => acceptedForms({ word: y, meaning: w.m, lang: learn }, learn, level.id))];
        const seen = new Set((out.get(k) ?? []).map(answerKey));
        out.set(k, [...(out.get(k) ?? []), ...forms.filter((f) => !seen.has(answerKey(f)) && seen.add(answerKey(f)))]);
      }
  acceptedCache.set(coursePath, out);
  return out;
}

/** The file the browser loads for one set: its words, each with the answers Write accepts for it. */
export function coreSetFile(coursePath: string, level: string, n: number): CoreSetFile {
  const c = courses.getCourse(coursePath, "lingua");
  const learn = c?.course.learn ?? "";
  const accepted = acceptedByMeaning(coursePath);
  const words = coreSetWords(coursePath, level, n).map((w): LevelWord => {
    const own = answerKey(w.w);
    const a = (accepted.get(meaningKey(w.m)) ?? []).filter((x) => answerKey(x) !== own);
    return { w: w.w, m: w.m, l: learn, ...(w.r ? { r: w.r } : {}), ...(w.ro ? { ro: w.ro } : {}), ...(w.g ? { g: w.g } : {}), s: [], ...(a.length ? { a } : {}) };
  });
  return { version: 1, course: coursePath, learn, level, set: n, words };
}

/** Every set file of every course, for the static export. */
export function allCoreSets(): { course: string; level: string; n: number }[] {
  return courses.getCourses().flatMap((c) => shippedLevels(c.path).flatMap((l) => l.sets.map((s) => ({ course: c.path, level: l.id, n: s.n }))));
}

/** Numbers and shares of text in a page's language (a share rounded down: 97.6% is "97%"). */
export function formatters(locale: Locale) {
  const intl = LOCALE_META[locale]?.intl ?? locale;
  const num = new Intl.NumberFormat(intl);
  const pct = new Intl.NumberFormat(intl, { style: "percent", maximumFractionDigits: 0 });
  return { num: (n: number) => num.format(n), pct: (x: number) => pct.format(Math.floor(x * 100) / 100) };
}

/** What a course's core words amount to, for its course page; null when it has none. */
export function coreSummary(coursePath: string): { words: number; coverage: number; full: boolean; levels: string[] } | null {
  const index = coreIndex(coursePath);
  const shipped = shippedLevels(coursePath);
  if (!index || !shipped.length) return null;
  const last = shipped.at(-1)!;
  return { words: shipped.reduce((a, l) => a + l.count, 0), coverage: last.coverage, full: last.id === "c2" && shipped.length === index.levels.length, levels: shipped.map((l) => l.id) };
}

/** A set file's path on the site. */
export const setPath = (course: string, level: string, n: number) => `/vocabulary/${course}/core/${setName(level, n)}.json`;

/**
 * The word packs (src/lib/word-packs.ts): one per shipped level of each course, listing its set files with
 * their total size and the SHA-256 of their contents (each exactly as the set route serves it).
 */
export function packManifest(): PackManifest {
  const packs: Pack[] = [];
  for (const c of courses.getCourses())
    for (const l of shippedLevels(c.path)) {
      const files = l.sets.map((s) => setPath(c.path, l.id, s.n));
      const bodies = l.sets.map((s) => JSON.stringify(coreSetFile(c.path, l.id, s.n)));
      const all = bodies.join("");
      packs.push({ id: `${c.path}/${l.id}`, course: c.path, level: l.id, files, bytes: Buffer.byteLength(all, "utf8"), hash: createHash("sha256").update(all, "utf8").digest("hex") });
    }
  // names and places: one pack per list (places, people's names) of each course
  for (const c of courses.getCourses())
    for (const list of NP_LISTS) {
      const sets = npIndex(c.path)?.lists[list]?.sets ?? [];
      if (!sets.length) continue;
      const all = sets.map((s) => JSON.stringify(npSetFile(c.path, list, s.n))).join("");
      packs.push({ id: `${c.path}/${list}`, course: c.path, level: list, files: sets.map((s) => npSetPath(c.path, list, s.n)), bytes: Buffer.byteLength(all, "utf8"), hash: createHash("sha256").update(all, "utf8").digest("hex") });
    }
  return { version: 1, origin: PACKS_ORIGIN, packs };
}
