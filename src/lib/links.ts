/** Links from Lumenary Lingua to the rest of Lumenary Academy and to its own source. */
import { LOCALES } from "@lumenary/core/i18n";
export { ACADEMY_URL, SCIENTIA_URL } from "@lumenary/core/site";

/** The canonical origin of this site, for metadata and the sitemap. */
export const SITE_URL = "https://lingua.lumenary.academy";

/**
 * Tutors and classes on Gideon Tasks, a separate marketplace run by Gideon Solutions, LLC. The site
 * links it once, from one section of the front page, and never from a lesson.
 */
export const TUTORING_URL = "https://www.gideontasks.com/tutoring";

/**
 * The owner's other projects, listed under a blunt disclosure in one section of the front page, "From
 * the same owner" (#same-owner, `lingua.sameOwner.*`, one line each), right after "Tutors & classes",
 * which already covers Gideon Tasks. The footer links that section. They are never linked or named in
 * a lesson, an exercise or a course page. The owner's rule of 22 November 2026, replacing his rule of
 * 19 November 2026 (no promotion beyond "Tutors & classes"). Since 1 December 2026, by the owner's
 * rule, the paid Lumenary Prep is not among them, and the site neither links nor names it anywhere:
 * Lingua is free and does not advertise it.
 */
export const OWNER_PROJECTS = [
  { key: "games", name: "Peace Cat Games", url: "https://www.peacecatgames.com" },
  { key: "tax", name: "Gideon Tax", url: "https://www.gideontax.com" },
] as const;

export const SOURCE_URL = "https://github.com/lumenary-academy/lumenary-lingua";
export const CODE_LICENCE_URL = `${SOURCE_URL}/blob/main/LICENSE`;
export const CONTENT_LICENCE_URL = `${SOURCE_URL}/blob/main/LICENSE-CONTENT`;

/**
 * A page of lumenary.academy in a locale. Its pages exist in @lumenary/core's six default locales
 * (`LOCALES`); a reader of one of Lingua's other locales (French, Bengali, …) gets the English page.
 */
export const academyPage = (locale: string, path = "") => `https://lumenary.academy/${(LOCALES as readonly string[]).includes(locale) ? locale : "en"}/${path}`;
