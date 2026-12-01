import "server-only";
import path from "node:path";
import { createI18n } from "@lumenary/core/i18n/server";
import { createCourseLoader, type CourseSite } from "@lumenary/core/course";
import { createPageLoader } from "@lumenary/core/pages";
import { createRouting, type RoutingConfig } from "@lumenary/core/routing";
import { LOCALE_META, languageName, type Locale, type TFunction } from "@lumenary/core/i18n";
import en from "@/i18n/messages/en.json";
import { LINGUA_LOCALES } from "@/lib/locales";
import { learnGroups, pairsMatrix, pickerMenus } from "@/lib/picker";
import type { MatrixLabels } from "@/components/PairsMatrix";
import { LANGUAGE_ORDER_ID } from "@/components/OrderNote";

/**
 * Lumenary Lingua, put together from @lumenary/core: its message catalogue (the shared strings plus
 * Lingua's own), its courses (content/lingua/<id>, each at /<teaching locale>/<id>/), the routing that
 * follows from them, and the course pages' settings.
 */

/**
 * Lingua's strings (src/i18n/messages) laid over the strings every Lumenary site shares, in the eleven
 * locales the site is served in (src/lib/locales.ts).
 */
export const i18n = createI18n({
  served: LINGUA_LOCALES,
  en,
  locales: {
    es: () => import("@/i18n/messages/es.json"),
    ar: () => import("@/i18n/messages/ar.json"),
    hi: () => import("@/i18n/messages/hi.json"),
    "zh-Hans": () => import("@/i18n/messages/zh-Hans.json"),
    sw: () => import("@/i18n/messages/sw.json"),
    fr: () => import("@/i18n/messages/fr.json"),
    pt: () => import("@/i18n/messages/pt.json"),
    bn: () => import("@/i18n/messages/bn.json"),
    ru: () => import("@/i18n/messages/ru.json"),
    id: () => import("@/i18n/messages/id.json"),
  },
});

/** The courses: every directory of content/lingua with a course.json. Its site path is its id: /en/spanish/. */
export const courses = createCourseLoader({ root: path.join(process.cwd(), "content/lingua") });

/** Prose pages, each content/pages/<slug>/en.mdx with optional translations: the privacy page. */
export const pages = createPageLoader({ root: path.join(process.cwd(), "content/pages") });

/** Paths that are pages of the site itself, so no course may take them as its id. */
export const RESERVED_PATHS = ["about", "courses", "privacy", "progress", "achievements.json"];

/**
 * Each course's pages exist only in the locale it is taught in, so links from other locales point
 * there; the language menu (which lists the site's locales) sends a reader whose course is not taught
 * in the language they pick to that language's front page, whose picker leads to every course.
 */
export const routingConfig: RoutingConfig = {
  locales: LINGUA_LOCALES,
  courses: courses.courseLocales(),
  fallbacks: Object.fromEntries(courses.getCourses().map((c) => [c.path, ""])),
};
export const routing = createRouting(routingConfig);
export const { href } = routing;

/**
 * The course and lesson pages. Lingua has no cat guides, and no reasoning modes: Lumenary Scientia's
 * human, formal and computational badges mean nothing in a language course, so sections and exercise
 * cards carry none. An optional reflection's note says it is not part of the lesson (the core's default).
 */
export const courseSite: CourseSite = { courses, i18n, routing, cats: false, modes: false };

/**
 * The front page's picker in a locale (src/lib/picker.ts): its two menus, with the language names in
 * the reader's language, built from the courses and the planned pairs. `start` labels a course's link
 * in the language it is taught in.
 */
export async function pickerFor(locale: Locale, start?: Record<string, string>) {
  return pickerMenus(learnGroups(courses.getCourses()), {
    locale,
    name: (tag) => languageName(tag, locale),
    t: await i18n.getT(locale),
    href: (path) => href(locale, path),
    dir: (l) => LOCALE_META[l as Locale]?.dir ?? "ltr",
    start,
  });
}

/** Every language pair in a locale, as the pairs matrix shows it (src/lib/picker.ts, src/components/PairsMatrix.tsx). */
export function matrixFor(locale: Locale) {
  return pairsMatrix(learnGroups(courses.getCourses()), {
    name: (tag) => languageName(tag, locale),
    href: (path) => href(locale, path),
    dir: (l) => LOCALE_META[l as Locale]?.dir ?? "ltr",
  });
}

/** The pairs matrix's strings in the reader's language. */
export const matrixLabels = (t: TFunction): MatrixLabels => ({
  title: t("lingua.matrix.title"),
  learn: t("lingua.pairLearn"),
  via: t("lingua.pairVia"),
  available: t("lingua.matrix.available"),
  coming: t("lingua.matrix.coming"),
  none: t("lingua.matrix.none"),
});

/** The line under every list of languages, "Languages are listed by number of speakers (Unicode CLDR). Why?", with its link to the about page's reasons. */
export const orderNote = (locale: string, t: TFunction) => ({ note: t("lingua.order.note"), why: t("lingua.order.why"), href: href(locale, `about#${LANGUAGE_ORDER_ID}`) });
