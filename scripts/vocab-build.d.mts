/** Types for scripts/vocab-build.mjs (the one vocabulary of each course). */
import type { VocabEntry } from "./vocab-answers.mjs";

/** One word of a course, merged from its lessons and its core words. */
export interface UnifiedWord {
  w: string;
  /** Its meaning: the lesson's when a lesson teaches it. */
  m: string;
  /** Its language tag. */
  l: string;
  r?: string;
  ro?: string;
  g?: string;
  /** Regional synonyms, which Write accepts too. */
  y?: string[];
  level: string;
  /** Every lesson that teaches it, in course order. */
  lessons: string[];
  /** Every meaning either source gives it. */
  glosses: string[];
  /** The meaning (and region) a lesson gives it, where that is not `m`. */
  variants?: Record<string, { m: string; g?: string }>;
  /** Its core word's band and frequency, and its readings when they differ from the lesson's. */
  core?: { level: string; n: number; r?: string; ro?: string };
}
export interface UnifiedCourse {
  course: string;
  learn: string;
  teach: string;
  levels: { id: string; words: UnifiedWord[]; coverage: number | null }[];
  moved: Record<string, string>;
}
export interface VocabularySet {
  n: number;
  count: number;
  first: string;
  last: string;
}
/** content/vocabulary/<course>.json */
export interface VocabularyIndex {
  version: 1;
  course: string;
  learn: string;
  teach: string;
  words: number;
  levels: {
    id: string;
    count: number;
    /** How many of them a lesson teaches (any lesson). */
    fromLessons: number;
    /** Share of everyday text this level and those before it cover; null where no core words ship. */
    coverage: number | null;
    sha256: string;
    sets: VocabularySet[];
  }[];
  /** Words whose level is not the one a lesson or a frequency band alone would give: the word, and its level. */
  moved: Record<string, string>;
}
export const SET_SIZE: number;
export const MIN_TAIL: number;
export const VOCABULARY: string;
export function wordKey(w: string): string;
export function lessonWords(id: string): (VocabEntry & { slug: string; level: string })[];
export function coreWords(id: string): { index: unknown; words: { level: string; w: string; m: string; p: string; n: number; r?: string; ro?: string; g?: string; y?: string[] }[] };
export function setSizes(count: number): number[];
export function unifiedCourse(id: string): UnifiedCourse;
export function indexOf(unified: UnifiedCourse): VocabularyIndex;
export function indexPath(id: string): string;
export function stringify(index: VocabularyIndex): string;
export function check(ids?: string[]): string[];
