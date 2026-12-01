import type { LoadedCourse } from "@lumenary/core/course";
import data from "@/lib/speakers.json";
import names from "@/lib/language-names.json";
import { PAIRS } from "@/lib/pairs";

/**
 * The courses page's "All languages" view (`?view=languages`): the world's 100 most spoken languages,
 * by Unicode CLDR 49's figures, among those of Lumenary Scientia's registry (src/lib/speakers.json's
 * `top`, written by scripts/speakers.mjs), most speakers first, with their names from CLDR
 * (src/lib/language-names.json, which only the server reads). Each says whether it can be learned
 * here, and whether courses are taught in it: "available" (a course exists), "coming" (a planned pair,
 * src/lib/pairs.ts) or "pending" (neither yet). The figures order the list and are never shown.
 */
export type LanguageStatus = "available" | "coming" | "pending";

export interface WorldLanguage {
  /** Lingua's tag for one of its own languages ("zh"), else the registry's ("zh-Hant", "pa-Arab"). */
  tag: string;
  /** The language's name in the reader's language, from CLDR (English where CLDR has none). */
  name: string;
  /** Its own name, where CLDR has its locale: "বাংলা". */
  endonym?: string;
  learn: LanguageStatus;
  via: LanguageStatus;
}

/** The languages in the view, in order: the 100 and any of Lingua's that are not among them. */
export const TOP_LANGUAGES: readonly (typeof data.top)[number][] = data.top;

/** How many of the world's languages the view lists (100). */
export const TOP_COUNT = 100;

/** Whether `tag` can be learned here, or is taught in: a course, a planned pair, or neither. */
export function languageStatus(courses: LoadedCourse[], tag: string, which: "learn" | "via"): LanguageStatus {
  const base = (t: string | undefined) => (t ?? "").toLowerCase().split("-")[0];
  if (courses.some((c) => base(which === "learn" ? c.course.learn : c.course.locale) === tag)) return "available";
  if (PAIRS.some((p) => (which === "learn" ? [p.learn] : p.via).includes(tag))) return "coming";
  return "pending";
}

/** Every language of the view for a reader of `locale`, with its statuses. */
export function worldLanguages(courses: LoadedCourse[], locale: string): WorldLanguage[] {
  const all = names.languages as Record<string, { endonym?: string; names: Record<string, string> }>;
  return TOP_LANGUAGES.map((l) => {
    const own = all[l.tag]!;
    const name = own.names[locale] ?? own.names.en!;
    const endonym = own.endonym && own.endonym !== name ? own.endonym : undefined;
    return { tag: l.tag, name, ...(endonym ? { endonym } : {}), learn: languageStatus(courses, l.tag, "learn"), via: languageStatus(courses, l.tag, "via") };
  });
}
