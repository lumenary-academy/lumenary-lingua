import type { LoadedCourse } from "@lumenary/core/course";
import { PAIRS } from "@/lib/pairs";
import { orderBySpeakers } from "@/lib/speakers";

/**
 * The front page's course picker, "I want to learn [language] in [language]", the list of every
 * course (/<locale>/courses/) with its filters, and the pairs matrix. All of them read the published
 * courses and the planned pairs (src/lib/pairs.ts), so a course that is added appears in them with no
 * edit here or in the picker, and all of them list languages in one order, by number of speakers
 * (src/lib/speakers.ts), the same in every locale. Nothing in this file touches the file system: the
 * page works out the choices when the site is built, with the language names in the reader's
 * language, and the picker (src/components/LearnPicker.tsx) only chooses among them in the browser.
 */

/** The id of the picker's menus and link, which the front page hides when the browser runs no JavaScript, and shows a list instead. */
export const PICKER_ID = "learn-picker";

/** The picker works with languages, not regions or scripts: "zh-Hans" is "zh", as in src/lib/pairs.ts. */
export const baseLanguage = (tag: string) => tag.toLowerCase().split("-")[0]!;

/** A language to learn and what it is (or will be) taught in: a course, or a planned pair with no course yet. */
export interface LearnGroup {
  learn: string;
  through: { via: string; course?: LoadedCourse }[];
}

/**
 * Every language Lingua teaches or plans to teach, each with the languages it is taught in: the
 * pairs of src/lib/pairs.ts, with the course for each pair that has one, and every course whose pair
 * the list does not name yet, so every course is in exactly one group. The languages to learn, and
 * the languages each is taught in, come by number of speakers, most first (`orderBySpeakers`).
 */
export function learnGroups(courses: LoadedCourse[], pairs: { learn: string; via: string[] }[] = PAIRS): LearnGroup[] {
  const groups = new Map<string, LearnGroup>();
  const group = (learn: string) => {
    if (!groups.has(learn)) groups.set(learn, { learn, through: [] });
    return groups.get(learn)!;
  };
  const learns = (c: LoadedCourse) => (c.course.learn ? baseLanguage(c.course.learn) : undefined);
  const placed = new Set<LoadedCourse>();
  for (const pair of pairs) {
    const g = group(baseLanguage(pair.learn));
    for (const via of pair.via.map(baseLanguage)) {
      if (g.through.some((t) => t.via === via)) continue;
      const open = courses.filter((c) => learns(c) === g.learn && baseLanguage(c.course.locale) === via);
      if (open.length === 0) g.through.push({ via });
      for (const course of open) {
        g.through.push({ via, course });
        placed.add(course);
      }
    }
  }
  for (const course of courses) {
    const learn = learns(course);
    if (learn && !placed.has(course)) group(learn).through.push({ via: baseLanguage(course.course.locale), course });
  }
  return orderBySpeakers([...groups.values()], (g) => g.learn).map((g) => ({ ...g, through: orderBySpeakers(g.through, (t) => t.via) }));
}

/** One choice of the second menu ("in …"): a course, which the picker links, or a planned pair, which it says is coming. */
export interface PickerChoice {
  /** The menu's value: the course's path, or the teaching language of a planned pair. */
  value: string;
  /** The language it is taught in. */
  via: string;
  label: string;
  /** The course, where its pages are (`href`) and how the picker describes it. Absent for a pair that is only planned. */
  course?: { href: string; title: string; lang: string; dir: "ltr" | "rtl"; detail: string; start?: string };
}

/** One choice of the first menu ("I want to learn …"), with the choices of the second menu for it. */
export interface PickerLanguage {
  value: string;
  label: string;
  choices: PickerChoice[];
}

/** The pieces of the picker's sentence, in the reader's language's own order: text, and where each menu goes. */
export type SentencePart = { text: string } | { menu: "learn" | "via" };

/**
 * `lingua.picker.sentence` ("I want to learn {learn} in {via}") cut at its two placeholders, so each
 * language puts the menus where its grammar wants them (我想用{via}学习{learn}) and nothing is
 * pieced together from English fragments.
 */
export function sentenceParts(template: string): SentencePart[] {
  return template
    .split(/(\{learn\}|\{via\})/)
    .filter((s) => s !== "")
    .map((s) => (s === "{learn}" ? { menu: "learn" } : s === "{via}" ? { menu: "via" } : { text: s }));
}

/**
 * The second menu's default for a language: the page's own language when that pair is in the menu
 * (open or coming), else the first pair with a course in the menu's order, by number of speakers
 * (French for a reader of Spanish: taught in English, which has more speakers than Arabic), else the
 * first.
 */
export function defaultChoice(language: PickerLanguage, home: string): PickerChoice {
  const { choices } = language;
  return choices.find((c) => c.via === home) ?? choices.find((c) => c.course) ?? choices[0]!;
}

/**
 * The second menu's choice once the reader picks `next` in the first: the teaching language they
 * picked themselves (`picked`), if `next` is taught in it too, else `next`'s default.
 */
export function choiceAfter(next: PickerLanguage, current: PickerChoice, picked: boolean, home: string): PickerChoice {
  return (picked ? next.choices.find((c) => c.via === current.via) : undefined) ?? defaultChoice(next, home);
}

export interface PickerOptions {
  /** The page's locale, a locale of the site ("zh-Hans"). */
  locale: string;
  /** A language's name in the reader's language (CLDR, from `languageName`). */
  name: (tag: string) => string;
  /** The reader's translations: `lingua.picker.comingOption`, `lingua.levels`, `lingua.lessons`. */
  t: (key: string, vars?: Record<string, string | number>) => string;
  /** The address of a course's page. */
  href: (path: string) => string;
  /** A locale's writing direction. */
  dir: (locale: string) => "ltr" | "rtl";
  /** Labels for the link to a course, in the language it is taught in, by course id ("Aprende inglés"). */
  start?: Record<string, string>;
}

/**
 * The language the first menu starts on for a reader's language, where the order by number of
 * speakers would start on one few of them come to learn: the owner's choice of 2 December 2026
 * (Spanish for a reader of English, not Chinese). It only chooses what is shown first; the menus
 * themselves keep their order.
 */
export const START_LEARN: Readonly<Record<string, string>> = { en: "es" };

/**
 * The picker's two menus, in the groups' order, by number of speakers, and the language the first one
 * starts on: START_LEARN's for the reader's language, when a course teaches it in that language; else
 * the first, in that order, that is taught in the reader's language, with a course if one is (English
 * for a reader of Spanish), else planned to be; never their own language unless nothing else is.
 */
export function pickerMenus(groups: LearnGroup[], o: PickerOptions): { languages: PickerLanguage[]; initial: string } {
  const coming = (tag: string) => o.t("lingua.picker.comingOption", { language: o.name(tag) });
  const languages = groups.map((g): PickerLanguage => {
    const choices = g.through.map(({ via, course }): PickerChoice => {
      if (!course) return { value: via, via, label: coming(via) };
      const c = course.course;
      const levels = o.t("lingua.levels", { from: c.levels[0]!.short, to: c.levels[c.levels.length - 1]!.short });
      // Two courses of one pair (a regional variety, say) are told apart by their titles.
      const twin = g.through.filter((t) => t.via === via).length > 1;
      return {
        value: course.path,
        via,
        label: twin ? `${o.name(via)} · ${c.title}` : o.name(via),
        course: {
          href: o.href(course.path),
          title: c.title,
          lang: c.locale,
          dir: o.dir(c.locale),
          detail: `${levels} · ${o.t("lingua.lessons", { n: course.slugs.length })}`,
          ...(o.start?.[c.id] ? { start: o.start[c.id] } : {}),
        },
      };
    });
    const open = choices.some((c) => c.course);
    return { value: g.learn, label: open ? o.name(g.learn) : coming(g.learn), choices };
  });
  const home = baseLanguage(o.locale);
  const others = groups.filter((g) => g.learn !== home);
  const initial =
    others.find((g) => g.learn === START_LEARN[home] && g.through.some((t) => t.via === home && t.course)) ??
    others.find((g) => g.through.some((t) => t.via === home && t.course)) ??
    others.find((g) => g.through.some((t) => t.via === home)) ??
    groups.find((g) => g.through.some((t) => t.course)) ??
    groups[0]!;
  return { languages, initial: initial.learn };
}

/**
 * The languages to learn and the languages they are taught in, each once, by number of speakers
 * (`orderBySpeakers`): the courses page's two menus and the pairs matrix's rows and columns.
 */
export function pairLanguages(groups: LearnGroup[]): { learn: string[]; via: string[] } {
  return {
    learn: orderBySpeakers([...new Set(groups.map((g) => g.learn))]),
    via: orderBySpeakers([...new Set(groups.flatMap((g) => g.through.map((t) => t.via)))]),
  };
}

/**
 * The courses page's two filters (/<locale>/courses/): the language learned and the language it is
 * taught in, each a base language ("zh") or "" for all. The page lists every course and planned pair
 * when it is built, so without JavaScript it shows them all; in the browser the filters
 * (src/components/CoursesBrowser.tsx) narrow the list, starting from the address
 * (`?learn=pt&via=es`) and writing each choice back to it, so a filtered list can be shared.
 */
export interface CourseFilter {
  learn: string;
  via: string;
}
export const NO_FILTER: CourseFilter = { learn: "", via: "" };

/** The id of the courses page's filters, which the page hides when the browser runs no JavaScript. */
export const COURSES_FILTER_ID = "courses-filter";
/** The id of the courses page's matrix view, which the page shows after the list when the browser runs no JavaScript. */
export const COURSES_MATRIX_ID = "courses-matrix";
/** The id of the courses page's "All languages" view, which the page shows after the matrix when the browser runs no JavaScript. */
export const COURSES_LANGUAGES_ID = "courses-languages";

/** One entry of the courses page: a course (`course`, its path) or a planned pair with no course yet. */
export interface PairEntry {
  learn: string;
  via: string;
  course?: string;
}

/** Whether an entry passes the filters: "" lets every language through. */
export const matchesFilter = (entry: { learn: string; via: string }, filter: CourseFilter) => (!filter.learn || entry.learn === filter.learn) && (!filter.via || entry.via === filter.via);

/**
 * What choosing `value` in one menu would show, the other menu staying as it is: how many courses, and
 * how many planned pairs. Each option of the menus shows it.
 */
export function filterCount(entries: PairEntry[], which: keyof CourseFilter, value: string, filter: CourseFilter): { courses: number; coming: number } {
  const next = { ...filter, [which]: value };
  const shown = entries.filter((e) => matchesFilter(e, next));
  const courses = shown.filter((e) => e.course).length;
  return { courses, coming: shown.length - courses };
}

/**
 * The filters an address asks for (`?learn=pt&via=es`). A language is read as its base language
 * ("zh-Hans" is "zh", "PT" is "pt"), and one that no course or planned pair has is ignored, so a
 * stale or mistyped link shows everything rather than nothing.
 */
export function filterFromQuery(search: string, entries: PairEntry[]): CourseFilter {
  const query = new URLSearchParams(search);
  const read = (which: keyof CourseFilter) => {
    const value = baseLanguage(query.get(which) ?? "");
    return entries.some((e) => e[which] === value) ? value : "";
  };
  return { learn: read("learn"), via: read("via") };
}

/** The address's query for the filters, "" for none: "?learn=pt&via=es". */
export function filterQuery(filter: CourseFilter): string {
  const query = new URLSearchParams();
  if (filter.learn) query.set("learn", filter.learn);
  if (filter.via) query.set("via", filter.via);
  const s = query.toString();
  return s ? `?${s}` : "";
}

/** A translation's {placeholders} filled in the browser, which is handed the page's strings rather than the catalogues. */
export const fill = (template: string, vars: Record<string, string | number>) => template.replace(/\{(\w+)\}/g, (m, key: string) => (key in vars ? String(vars[key]) : m));

/** The courses page's three views: the list (the default), the pairs matrix, and the world's most spoken languages. */
export const COURSES_VIEWS = ["list", "matrix", "languages"] as const;
export type CoursesView = (typeof COURSES_VIEWS)[number];

/** The view an address asks for: `?view=matrix` or `?view=languages`, else the list. */
export const viewFromQuery = (search: string): CoursesView => {
  const asked = new URLSearchParams(search).get("view");
  return COURSES_VIEWS.find((v) => v === asked) ?? "list";
};

/** The address's query for the filters and the view: "?learn=pt&via=es&view=matrix", "" for the unfiltered list. */
export const coursesQuery = (filter: CourseFilter, view: CoursesView) => {
  const query = filterQuery(filter);
  return view === "list" ? query : `${query ? `${query}&` : "?"}view=${view}`;
};

/** A course as a cell of the pairs matrix links it. */
export interface MatrixCourse {
  href: string;
  title: string;
  lang: string;
  dir: "ltr" | "rtl";
}

/**
 * Every language pair as a table (src/components/PairsMatrix.tsx, on the about page and the courses
 * page): a row for each language to learn and a column for each language taught in, by number of
 * speakers, as the picker and the filters list them. `cells` has an entry for each
 * pair, keyed by `cellKey`: its courses, or none for a planned pair. A pair with no entry is not offered.
 */
export interface PairsMatrixData {
  learn: { value: string; name: string }[];
  via: { value: string; name: string }[];
  cells: Record<string, MatrixCourse[]>;
}
export const cellKey = (learn: string, via: string) => `${learn}:${via}`;

export function pairsMatrix(groups: LearnGroup[], o: Pick<PickerOptions, "name" | "href" | "dir">): PairsMatrixData {
  const { learn, via } = pairLanguages(groups);
  const cells: Record<string, MatrixCourse[]> = {};
  for (const g of groups) {
    for (const t of g.through) {
      const cell = (cells[cellKey(g.learn, t.via)] ??= []);
      if (t.course) cell.push({ href: o.href(t.course.path), title: t.course.course.title, lang: t.course.course.locale, dir: o.dir(t.course.course.locale) });
    }
  }
  return { learn: learn.map((value) => ({ value, name: o.name(value) })), via: via.map((value) => ({ value, name: o.name(value) })), cells };
}
