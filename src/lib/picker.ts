import type { LoadedCourse } from "@lumenary/core/course";
import { PAIRS } from "@/lib/pairs";

/**
 * The front page's course picker, "I want to learn [language] in [language]", and the list of every
 * course (/<locale>/courses/). Both read the published courses and the planned pairs
 * (src/lib/pairs.ts), so a course that is added appears in them with no edit here or in the picker.
 * Nothing in this file touches the file system: the page works out the choices when the site is
 * built, with the language names in the reader's language, and the picker
 * (src/components/LearnPicker.tsx) only chooses among them in the browser.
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
 * pairs of src/lib/pairs.ts in their order, with the course for each pair that has one, then every
 * course whose pair the list does not name yet. So every course is in exactly one group.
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
  return [...groups.values()];
}

/** One choice of the second menu ("in …"): a course, which the picker links, or a planned pair, which it says is coming. */
export interface PickerChoice {
  /** The menu's value: the course's path, or the teaching language of a planned pair. */
  value: string;
  /** The language it is taught in. */
  via: string;
  label: string;
  /** Its place in src/lib/pairs.ts's order, which the menu (sorted by name) does not show: the first open pair is the default. */
  rank: number;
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
 * (open or coming), else the first pair with a course in src/lib/pairs.ts's order (French for a reader
 * of Spanish: taught in English, which the list names before Arabic), else the first.
 */
export function defaultChoice(language: PickerLanguage, home: string): PickerChoice {
  const ranked = [...language.choices].sort((a, b) => a.rank - b.rank);
  return ranked.find((c) => c.via === home) ?? ranked.find((c) => c.course) ?? ranked[0]!;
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
  /** The language Intl collates the menus in, for the reader's locale. */
  collation: string;
  /** Labels for the link to a course, in the language it is taught in, by course id ("Aprende inglés"). */
  start?: Record<string, string>;
}

/**
 * The picker's two menus, in alphabetical order in the reader's language, and the language the first
 * one starts on: for a reader of English, the first language in src/lib/pairs.ts's order that has a
 * course taught in English (French); for any other reader, the first that is taught, or planned to be
 * taught, in their language (English), never their own language unless nothing else is.
 */
export function pickerMenus(groups: LearnGroup[], o: PickerOptions): { languages: PickerLanguage[]; initial: string } {
  const collator = new Intl.Collator(o.collation);
  const coming = (tag: string) => o.t("lingua.picker.comingOption", { language: o.name(tag) });
  const languages = groups.map((g): PickerLanguage => {
    const choices = g.through.map(({ via, course }, rank): PickerChoice => {
      if (!course) return { value: via, via, label: coming(via), rank };
      const c = course.course;
      const levels = o.t("lingua.levels", { from: c.levels[0]!.short, to: c.levels[c.levels.length - 1]!.short });
      // Two courses of one pair (a regional variety, say) are told apart by their titles.
      const twin = g.through.filter((t) => t.via === via).length > 1;
      return {
        value: course.path,
        via,
        label: twin ? `${o.name(via)} · ${c.title}` : o.name(via),
        rank,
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
    choices.sort((a, b) => collator.compare(a.label, b.label));
    const open = choices.some((c) => c.course);
    return { value: g.learn, label: open ? o.name(g.learn) : coming(g.learn), choices };
  });
  const home = baseLanguage(o.locale);
  const others = groups.filter((g) => g.learn !== home);
  const initial =
    others.find((g) => g.through.some((t) => t.via === home && t.course)) ??
    others.find((g) => g.through.some((t) => t.via === home)) ??
    groups.find((g) => g.through.some((t) => t.course)) ??
    groups[0]!;
  languages.sort((a, b) => collator.compare(a.label, b.label));
  return { languages, initial: initial.learn };
}
