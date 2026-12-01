/** Types for scripts/vocab-extract.mjs (the lessons' vocabulary, read from their tables). */
import type { VocabEntry } from "./vocab-answers.mjs";

export interface Table {
  line: number;
  header: string[];
  rows: string[][];
}
export interface Skipped {
  reason: string;
  row: string[];
  line?: number;
}
export interface LessonVocab {
  slug: string;
  level: string;
  file: { words: VocabEntry[] };
  skipped: Skipped[];
}
export const CONTENT: string;
export function tablesOf(mdx: string): Table[];
export function plainText(s: string): string;
export function norm(s: string): string;
export function wordsOfTable(table: Table, course: { learn: string; locale: string }): { words: VocabEntry[]; skipped: Skipped[] };
export function readCourse(id: string): { learn: string; locale: string; levels: { id: string; lessons: string[] }[] };
export function courseIds(): string[];
export function lessonVocab(id: string, slug: string): { file: { words: VocabEntry[] }; skipped: Skipped[] };
export function courseVocab(id: string): LessonVocab[];
export function stringify(file: { words: VocabEntry[] }): string;
export function vocabPath(id: string, slug: string): string;
