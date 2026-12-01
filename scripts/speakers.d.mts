/** Types for scripts/speakers.mjs (each of Lingua's languages' speakers, from Unicode CLDR). */
export interface Speakers {
  source: { dataset: string; cldrVersion: string; package: string; url: string };
  method: string;
  languages: { tag: string; speakers: number | null; cldr: string[] }[];
  /** The world's 100 most spoken languages among Lumenary Scientia's registry, and any of Lingua's not among them. */
  top: { tag: string; registry?: string; speakers: number | null; cldr: string[] }[];
}
export interface LanguageNames {
  source: { dataset: string; package: string };
  method: string;
  languages: Record<string, { endonym?: string; names: Record<string, string> }>;
}
export const NAMES_FILE: string;
export function languageNames(): LanguageNames;
export const TOP: number;
export const SITE_LOCALES: string[];
export function registryLanguages(): { tag: string; name: string }[];
export function topLanguages(lingua?: string[], registry?: { tag: string; name: string }[]): (Speakers["top"][number] & { endonym?: string; names: Record<string, string> })[];
export const SPEAKERS_FILE: string;
export function linguaLanguages(): string[];
export function languageScript(code: string, likely: Record<string, string>): string;
export function speakers(tags?: string[]): Speakers;
export function render(s: Speakers | LanguageNames): string;
