/** Types for scripts/ru-answers.mjs (the Russian course's typed-answer variants and checks). */
export interface Feedback {
  match: string;
  message: string;
}
export interface Options {
  /** An A1 lesson: the transliteration is accepted too. */
  a1?: boolean;
}
export const ACUTE: string;
export function dropStress(text: string): string;
export function transliterate(text: string, options?: { acute?: boolean; kh?: string; ye?: boolean }): string;
export function variantsOf(answer: string, options?: Options): string[];
export function expandAnswers(answers: readonly string[], options?: Options): string[];
export function expandFeedback(feedback: readonly Feedback[], answers: readonly string[], options?: Options): Feedback[];
export function isRussian(exercise: { type: string; lang?: string }): boolean;
export function isCyrillic(text: string): boolean;
export function isLatin(text: string): boolean;
export function expandFile<T extends { exercises: unknown[] }>(file: T, options?: Options): T;
export function scriptProblems(text: string): string[];
export function stressProblems(text: string): string[];
export function translitProblems(mdx: string, options?: { allowed?: boolean }): string[];
export function readableStrings(file: { exercises: unknown[] }): string[];
export function readableLesson(mdx: string): string;
export function lintLesson(slug: string, level: string | undefined): string[];
export function levels(): Map<string, string>;
export const STRESSED: Set<string>;
export const SOFT_SIGN_HINT: string;
export const APOSTROPHE_HINT: string;
export const COURSE: string;
export const COURSE_DIR: string;
