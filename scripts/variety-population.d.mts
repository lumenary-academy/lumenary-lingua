/** Types for scripts/variety-population.mjs (the regional varieties plan, docs/varieties.md). */
export interface Variety {
  id: string;
  language: string;
  name: string;
  cldr: string[];
  countries: string[] | null;
  format: "taught" | "unit" | "course" | "teaching";
  via?: string;
  size?: string;
  mentions?: RegExp;
}
export interface CountedVariety extends Variety {
  population: number | null;
  lessons: { n: number; of: number; course: string } | null;
}
export const DOC: string;
export const COURSES: Record<string, string | null>;
export const VARIETIES: Variety[];
export function population(variety: Variety, territories?: Record<string, unknown>): number | null;
export function varieties(): { cldrVersion: string; rows: CountedVariety[] };
export function queue(rows: CountedVariety[]): CountedVariety[];
export function renderDoc(doc?: string): string;
