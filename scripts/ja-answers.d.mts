/** Types for scripts/ja-answers.mjs (the Japanese course's typed-answer variants). */
export interface Feedback {
  match: string;
  message: string;
}
export function variantsOf(answer: string): string[];
export function expandAnswers(answers: readonly string[]): string[];
export function expandFeedback(feedback: readonly Feedback[], answers: readonly string[]): Feedback[];
export function isJapanese(exercise: { type: string; lang?: string }): boolean;
export function isRomanised(answer: string): boolean;
export function hasKanji(answer: string): boolean;
export function hasKana(answer: string): boolean;
export function inJapaneseScript(answer: string): boolean;
export function expandFile<T extends { exercises: unknown[] }>(file: T): T;
export const COURSE_DIR: string;
