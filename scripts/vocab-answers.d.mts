/** Types for scripts/vocab-answers.mjs (vocabulary practice's typed answers). */
export interface VocabEntry {
  word: string;
  meaning: string;
  lang: string;
  reading?: string;
  roman?: string;
  region?: string;
}
export function answerKey(s: string): string;
export function looseForms(text: string): string[];
export function bracketed(word: string, reading: string | undefined): string | null;
export function acceptedForms(word: VocabEntry, learn: string, level: string, locale?: string): string[];
export function meaningKey(meaning: string): string;
export function acceptedByMeaning(words: readonly (VocabEntry & { level: string })[], learn: string): Map<string, string[]>;
