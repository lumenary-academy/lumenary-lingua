/** Types for scripts/ar-answers.mjs (the Arabic courses' typed-answer variants). */
export interface Feedback {
  match: string;
  message: string;
}
export function variantsOf(answer: string, locale?: string): string[];
export function expandAnswers(answers: readonly string[], locale?: string): string[];
export function expandFeedback(feedback: readonly Feedback[], answers: readonly string[], locale?: string): Feedback[];
export function isArabic(exercise: { type: string; lang?: string }): boolean;
export function expandFile<T extends { exercises: unknown[] }>(file: T, locale?: string): T;
export function stringify(file: unknown): string;
export const COURSES: Record<string, string>;
export const FRENCH_HINTS: { taa: string; maqsura: string; yaa: string };
export const TAA_MARBUTA_HINT: string;
export const ALIF_MAQSURA_HINT: string;
export const YAA_HINT: string;
