import { LOCALES, type Locale } from "@lumenary/core/i18n";

/**
 * The interface languages Lumenary Lingua is served in, in the order the language menu lists them:
 * @lumenary/core's six, and five more that planned courses are taught in (French, Portuguese, Bengali,
 * Russian and Indonesian; see src/lib/pairs.ts). A course's pages exist only in its teaching locale,
 * so a course taught in one of these needs the locale first. The interface strings of all eleven are
 * in src/i18n/messages.
 */
export const LINGUA_LOCALES = [...LOCALES, "fr", "pt", "bn", "ru", "id"] as const satisfies readonly Locale[];
export type LinguaLocale = (typeof LINGUA_LOCALES)[number];
