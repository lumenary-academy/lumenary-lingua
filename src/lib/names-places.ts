import "server-only";
import fs from "node:fs";
import path from "node:path";
import { acceptedForms, answerKey } from "../../scripts/vocab-answers.mjs";
import { courses } from "@/lib/site";
import type { LevelWord } from "@/lib/vocab-round";

/**
 * Names and places, on the server: each course's places (countries, capitals and cities, regions, rivers and
 * mountains) and people's names (given names and surnames), in sets of 100 (content/names-places/<course>/,
 * written by scripts/names-places.py from Unicode CLDR, Wikidata and Wiktionary, ranked with wordfreq).
 * The browser loads one set, /vocabulary/<course>/names-places/<list>-<set>.json; without JavaScript each
 * set is a plain table, …/<list>-<set>.html. In the apps they are word packs, like the core words.
 */

export const NP_ROOT = path.join(process.cwd(), "content/names-places");
export const NP_LISTS = ["places", "names"] as const;
export type NpList = (typeof NP_LISTS)[number];

export interface NpWord {
  w: string;
  m: string;
  /** country, capital, city, region, river, mountain; given, surname */
  k: string;
  n: number;
}
export interface NpIndex {
  version: 1;
  course: string;
  learn: string;
  teach: string;
  groups: Record<string, { glossed: number; total: number; shipped: boolean }>;
  lists: Record<NpList, { count: number; sets: { n: number; count: number; first: string; last: string }[] }>;
  /** Share of running text: core words alone (no proper noun counted), with these names and places, and with every proper noun counted as known. */
  coverage: { core: number; withNamesPlaces: number; allProperNouns: number } | null;
}

const indexes = new Map<string, NpIndex | null>();
export function npIndex(coursePath: string): NpIndex | null {
  if (!indexes.has(coursePath)) {
    const p = path.join(NP_ROOT, coursePath, "index.json");
    indexes.set(coursePath, fs.existsSync(p) ? (JSON.parse(fs.readFileSync(p, "utf8")) as NpIndex) : null);
  }
  return indexes.get(coursePath)!;
}

export const npSetName = (list: NpList, n: number) => `${list}-${String(n).padStart(3, "0")}`;
export const npSetPath = (course: string, list: NpList, n: number) => `/vocabulary/${course}/names-places/${npSetName(list, n)}.json`;

export function npSetWords(coursePath: string, list: NpList, n: number): NpWord[] {
  const p = path.join(NP_ROOT, coursePath, list, `${String(n).padStart(3, "0")}.json`);
  return fs.existsSync(p) ? (JSON.parse(fs.readFileSync(p, "utf8")) as { words: NpWord[] }).words : [];
}

/** One set as the browser loads it: each word keyed `place:<word>` or `name:<word>`; places with Write's answers. */
export function npSetFile(coursePath: string, list: NpList, n: number) {
  const learn = courses.getCourse(coursePath, "lingua")?.course.learn ?? "";
  const words = npSetWords(coursePath, list, n).map((x): LevelWord => {
    const a = list === "places" ? acceptedForms({ word: x.w, meaning: x.m, lang: learn }, learn, "c2").filter((f) => answerKey(f) !== answerKey(x.w)) : [];
    return { w: x.w, m: x.m, l: learn, s: [], k: `${list === "places" ? "place" : "name"}:${x.w}`, ...(a.length ? { a } : {}) };
  });
  return { version: 1 as const, course: coursePath, learn, level: list, set: n, words };
}

/** Every set file of every course, for the static export. */
export function allNpSets(): { course: string; list: NpList; n: number }[] {
  return courses.getCourses().flatMap((c) => NP_LISTS.flatMap((list) => (npIndex(c.path)?.lists[list]?.sets ?? []).map((s) => ({ course: c.path, list, n: s.n }))));
}
