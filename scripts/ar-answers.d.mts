/** Types for scripts/ar-answers.mjs (the Arabic course's typed-answer variants). */
export interface Feedback {
  match: string;
  message: string;
}
export function variantsOf(answer: string): string[];
export function expandAnswers(answers: readonly string[]): string[];
export function expandFeedback(feedback: readonly Feedback[], answers: readonly string[]): Feedback[];
export function isArabic(exercise: { type: string; lang?: string }): boolean;
export function expandFile<T extends { exercises: unknown[] }>(file: T): T;
export function stringify(file: unknown): string;
export const COURSE_DIR: string;
export const TAA_MARBUTA_HINT: string;
export const ALIF_MAQSURA_HINT: string;
export const YAA_HINT: string;
