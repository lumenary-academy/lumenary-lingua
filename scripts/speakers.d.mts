/** Types for scripts/speakers.mjs (each of Lingua's languages' speakers, from Unicode CLDR). */
export interface Speakers {
  source: { dataset: string; cldrVersion: string; package: string; url: string };
  method: string;
  languages: { tag: string; speakers: number | null; cldr: string[] }[];
}
export const SPEAKERS_FILE: string;
export function linguaLanguages(): string[];
export function languageScript(code: string, likely: Record<string, string>): string;
export function speakers(tags?: string[]): Speakers;
export function render(s: Speakers): string;
