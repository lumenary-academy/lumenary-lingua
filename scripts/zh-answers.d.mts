/** Types for scripts/zh-answers.mjs (the Chinese course's typed-answer variants). */
export interface Feedback {
  match: string;
  message: string;
}
export function variantsOf(answer: string): string[];
export function expandAnswers(answers: readonly string[]): string[];
export function expandFeedback(feedback: readonly Feedback[], answers: readonly string[]): Feedback[];
export function isChinese(exercise: { type: string; lang?: string }): boolean;
export function expandFile<T extends { exercises: unknown[] }>(file: T): T;
export function stringify(file: unknown): string;
export const COURSE_DIR: string;
