/**
 * The front page's picker, "I want to learn [language] in [language]" (src/lib/picker.ts and
 * src/components/LearnPicker.tsx), and the list of every course (/<locale>/courses/). Every course is
 * reachable through the picker; every planned pair without a course shows as coming, with no link; the
 * teaching language starts on the page's own; the sentence is in all eleven locales, with both menus,
 * in each language's own word order; both menus list languages by number of speakers, the same in
 * every locale (src/lib/speakers.ts); without JavaScript the front page lists every course as a link;
 * and the front page itself no longer lists every course, which the courses page does.
 */
import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { languageName } from "@lumenary/core/i18n";
import type { LoadedCourse } from "@lumenary/core/course";
import { courses, href, i18n, pickerFor } from "@/lib/site";
import { LINGUA_LOCALES } from "@/lib/locales";
import { PAIRS, courseFor } from "@/lib/pairs";
import { PICKER_ID, baseLanguage, choiceAfter, defaultChoice, learnGroups, pickerMenus, sentenceParts } from "@/lib/picker";
import { LearnPicker } from "@/components/LearnPicker";
import LinguaHome from "@/app/[locale]/page";
import { read } from "./helpers";
import CoursesPage from "@/app/[locale]/courses/page";

const all = courses.getCourses();
const params = (locale: string) => ({ params: Promise.resolve({ locale }) });
const decode = (html: string) => html.replace(/&#x27;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, "&");
const home = async (locale: string) => decode(renderToStaticMarkup(await LinguaHome(params(locale))));
const count = (html: string, s: string) => html.split(s).length - 1;
/** A link to a page: next/link drops the trailing slash outside the build (which exports with trailingSlash: true); a plain <a> keeps it. */
const linksTo = (html: string, path: string) => html.includes(`href="${path}"`) || html.includes(`href="${path.replace(/\/$/, "")}"`);
/** The picker's own markup, before the no-JavaScript list. */
const pickerOf = (html: string) => html.slice(html.indexOf(`id="${PICKER_ID}"`), html.indexOf("<noscript>"));
const noscriptOf = (html: string) => html.slice(html.indexOf("<noscript>"), html.indexOf("</noscript>"));
/** The value selected in one of the picker's menus. */
const selected = (html: string, menu: "learn" | "via") => {
  const select = html.slice(html.indexOf(`-${menu}" class=`), html.indexOf("</select>", html.indexOf(`-${menu}" class=`)));
  return select.match(/<option value="([^"]+)" selected="">/)?.[1];
};
const labels = { learn: "Language you learn", via: "Taught in", open: "Open the course", coming: "COMING" };

describe.each(LINGUA_LOCALES)("the picker in %s", (locale) => {
  const here = baseLanguage(locale);

  it("reaches every course: under the language it teaches, by the language it is taught in, linked to its one page", async () => {
    const { languages } = await pickerFor(locale);
    for (const c of all) {
      const language = languages.find((l) => l.value === baseLanguage(c.course.learn!));
      expect(language, c.path).toBeDefined();
      const choice = language!.choices.find((x) => x.course?.href === href(locale, c.path));
      expect(choice?.via, c.path).toBe(baseLanguage(c.course.locale));
    }
    // Each course once, and nothing else linked.
    const linked = languages.flatMap((l) => l.choices.flatMap((c) => (c.course ? [c.course.href] : [])));
    expect(linked.sort()).toEqual(all.map((c) => href(locale, c.path)).sort());
    // Every choice can be told apart in its menu.
    expect(new Set(languages.map((l) => l.value)).size).toBe(languages.length);
    for (const l of languages) expect(new Set(l.choices.map((c) => c.value)).size, l.value).toBe(l.choices.length);
  });

  it("shows every planned pair without a course as coming, never as a link", async () => {
    const t = await i18n.getT(locale);
    const { languages } = await pickerFor(locale);
    for (const pair of PAIRS) {
      for (const via of pair.via) {
        if (courseFor(all, pair.learn, via)) continue;
        const choice = languages.find((l) => l.value === pair.learn)!.choices.find((c) => c.via === via);
        expect(choice, `${pair.learn} via ${via}`).toBeDefined();
        expect(choice!.course, `${pair.learn} via ${via}`).toBeUndefined();
        expect(choice!.label).toBe(t("lingua.picker.comingOption", { language: languageName(via, locale) }));
        // Chosen, it says so plainly, with no link.
        const language = languages.find((l) => l.value === pair.learn)!;
        const html = decode(renderToStaticMarkup(createElement(LearnPicker, { languages, initial: language.value, home: via, sentence: sentenceParts(t("lingua.picker.sentence")), labels })));
        expect(selected(html, "via")).toBe(via);
        expect(html).toContain("COMING");
        expect(html).not.toContain("<a ");
      }
    }
  });

  it("starts on the page's own language as the teaching language", async () => {
    const { languages, initial } = await pickerFor(locale);
    // Wherever a language is taught, or planned, in the page's language, that is its default; elsewhere
    // the first pair with a course, by number of speakers.
    for (const l of languages) {
      const own = l.choices.find((c) => c.via === here);
      const pairs = learnGroups(all).find((g) => g.learn === l.value)!.through;
      const firstOpen = pairs.find((p) => p.course);
      const expected = own ?? (firstOpen ? l.choices.find((c) => c.course?.href === href(locale, firstOpen.course!.path)) : l.choices.find((c) => c.via === pairs[0]!.via));
      expect(defaultChoice(l, here), l.value).toBe(expected);
    }
    // …and the picker opens on a language other than the reader's own that is taught in theirs.
    const first = languages.find((l) => l.value === initial)!;
    expect(initial).not.toBe(here);
    // A reader of English starts on Spanish: the owner's choice. The menus keep their order.
    if (here === "en") expect(initial).toBe("es");
    expect(defaultChoice(first, here).via).toBe(here);
    const taughtHere = all.filter((c) => baseLanguage(c.course.locale) === here && baseLanguage(c.course.learn!) !== here);
    if (taughtHere.length > 0) expect(taughtHere.map((c) => href(locale, c.path))).toContain(defaultChoice(first, here).course?.href);
    // The page renders exactly that.
    const html = pickerOf(await home(locale));
    expect(selected(html, "learn")).toBe(initial);
    expect(selected(html, "via")).toBe(defaultChoice(first, here).value);
    const course = defaultChoice(first, here).course;
    if (course) expect(linksTo(html, course.href), course.href).toBe(true);
    else expect(html).not.toContain("<a ");
  });

  it("asks in a whole sentence of the reader's language, with a real label for each menu", async () => {
    const t = await i18n.getT(locale);
    const english = await i18n.getT("en");
    const template = t("lingua.picker.sentence");
    const parts = sentenceParts(template);
    expect(parts.flatMap((p) => ("menu" in p ? [p.menu] : [])).sort(), template).toEqual(["learn", "via"]);
    expect(parts.some((p) => "text" in p && p.text.trim() !== ""), template).toBe(true);
    for (const key of ["sentence", "coming", "comingOption", "all"]) expect(t(`lingua.picker.${key}`), key).not.toBe(`lingua.picker.${key}`);
    if (locale !== "en") for (const key of ["sentence", "coming", "all"]) expect(t(`lingua.picker.${key}`), key).not.toBe(english(`lingua.picker.${key}`));
    // The page puts the text and the menus in the sentence's own order.
    const html = pickerOf(await home(locale));
    let at = 0;
    for (const p of parts) {
      const next = "menu" in p ? html.indexOf(`-${p.menu}" class=`, at) : html.indexOf(`<span>${p.text}</span>`, at);
      expect(next, JSON.stringify(p)).toBeGreaterThan(at);
      at = next;
    }
    for (const menu of ["learn", "via"]) {
      const id = html.match(new RegExp(`<select id="([^"]+-${menu})"`))?.[1];
      expect(id, menu).toBeDefined();
      expect(html).toContain(`<label for="${id}" class="sr-only">${menu === "learn" ? t("lingua.pairLearn") : t("lingua.pairVia")}</label>`);
    }
  });

  it("without JavaScript, gives way to a list of every course as a link and every planned pair as coming", async () => {
    const t = await i18n.getT(locale);
    const list = noscriptOf(await home(locale));
    expect(list).toContain(`<style>#${PICKER_ID}{display:none}</style>`);
    for (const c of all) expect(list, c.path).toContain(`href="${href(locale, c.path)}"`);
    expect(count(list, "<a ")).toBe(all.length);
    for (const pair of PAIRS)
      for (const via of pair.via) if (!courseFor(all, pair.learn, via)) expect(list).toContain(`<span class="text-muted">${t("lingua.picker.comingOption", { language: languageName(via, locale) })}</span>`);
  });

  it("is the front page's only way to a course, with a link to the list of all of them", async () => {
    const t = await i18n.getT(locale);
    const html = await home(locale);
    const page = html.replace(noscriptOf(html), "");
    const courseLinks = all.filter((c) => linksTo(page, href(locale, c.path)));
    expect(courseLinks.length).toBeLessThanOrEqual(1);
    expect(linksTo(page, href(locale, "courses"))).toBe(true);
    expect(page).toContain(t("lingua.picker.all"));
  });

  it("the list of every course has each course and each planned pair, under the language it teaches", async () => {
    const t = await i18n.getT(locale);
    const html = decode(renderToStaticMarkup(await CoursesPage(params(locale))));
    for (const c of all) {
      expect(linksTo(html, href(locale, c.path)), c.path).toBe(true);
      const section = html.slice(html.indexOf(`id="learn-${baseLanguage(c.course.learn!)}"`));
      expect(section.slice(0, section.indexOf("</section>")), c.path).toContain(c.course.title);
    }
    for (const pair of PAIRS) {
      expect(count(html, `id="learn-${pair.learn}"`)).toBe(1);
      for (const via of pair.via) if (!courseFor(all, pair.learn, via)) expect(html).toContain(`${t("lingua.taughtIn", { language: languageName(via, locale) })} · ${t("divisions.pending")}`);
    }
  });
});

describe("the sentence's word order", () => {
  it("is the language's own: Chinese, Hindi and Bengali name the teaching language first", async () => {
    const order = async (locale: string) => sentenceParts((await i18n.getT(locale as "en"))("lingua.picker.sentence")).flatMap((p) => ("menu" in p ? [p.menu] : []));
    for (const locale of ["zh-Hans", "hi", "bn"]) expect(await order(locale), locale).toEqual(["via", "learn"]);
    for (const locale of ["en", "es", "fr", "pt", "ar", "sw", "ru", "id"]) expect(await order(locale), locale).toEqual(["learn", "via"]);
  });
});

describe("the picker's choices", () => {
  const fake = (id: string, learn: string, locale: string): LoadedCourse => ({ ...all[0]!, course: { ...all[0]!.course, id, title: id, learn, locale: locale as "en" }, dir: id, path: id });
  const options = { locale: "en", name: (tag: string) => languageName(tag, "en"), t: (key: string, vars?: Record<string, string | number>) => `${key}:${JSON.stringify(vars ?? {})}`, href: (p: string) => `/x/${p}/`, dir: () => "ltr" as const };

  it("take in a course whose pair is not planned, with no edit to the picker", () => {
    const groups = learnGroups([...all, fake("italian", "it", "en")]);
    expect(groups.find((g) => g.learn === "it")?.through.map((t) => [t.via, t.course?.path])).toEqual([["en", "italian"]]);
    // A course of a planned pair replaces its "coming"; the teaching languages come by number of speakers, whatever the list's order.
    const planned = [{ learn: "it", via: ["es", "en"] }];
    expect(learnGroups([], planned)[0]!.through).toEqual([{ via: "en" }, { via: "es" }]);
    expect(learnGroups([fake("italiano", "it", "es")], planned)[0]!.through.map((t) => [t.via, t.course?.path])).toEqual([["en", undefined], ["es", "italiano"]]);
  });

  it("tell two courses of one pair apart", () => {
    const { languages } = pickerMenus(learnGroups([fake("one", "it", "en"), fake("two", "it-CH", "en")], []), options);
    expect(languages[0]!.choices.map((c) => c.value)).toEqual(["one", "two"]);
    expect(new Set(languages[0]!.choices.map((c) => c.label)).size).toBe(2);
  });

  it("fall back, where the page's language is not offered, on the first pair with a course by number of speakers", async () => {
    // French is taught in English and in Arabic: English has more speakers, so it comes first, in every locale, and is the default.
    for (const locale of LINGUA_LOCALES.filter((l) => !["en", "ar"].includes(l))) {
      const french = (await pickerFor(locale)).languages.find((l) => l.value === "fr")!;
      expect(french.choices.map((c) => c.via), locale).toEqual(["en", "ar"]);
      expect(defaultChoice(french, baseLanguage(locale)).course?.href, locale).toBe(href(locale, "french"));
    }
    // A reader of Portuguese starts English on its planned Portuguese pair; a reader of a language English is not
    // taught in would start on the first pair with a course, by number of speakers: English, taught in English.
    const english = (await pickerFor("pt")).languages.find((l) => l.value === "en")!;
    expect(defaultChoice(english, "pt").via).toBe("pt");
    expect(defaultChoice(english, "de").course?.href).toBe(href("pt", "english"));
  });

  it("keep the teaching language the reader picked when they change the language to learn, where it can", async () => {
    const { languages } = await pickerFor("en");
    const lang = (v: string) => languages.find((l) => l.value === v)!;
    const englishInArabic = lang("en").choices.find((c) => c.via === "ar")!;
    // Picked by the reader: French is taught in Arabic too, so it stays; Chinese is not, so the default.
    expect(choiceAfter(lang("fr"), englishInArabic, true, "en").via).toBe("ar");
    expect(choiceAfter(lang("zh"), englishInArabic, true, "en")).toBe(defaultChoice(lang("zh"), "en"));
    // Not picked (the default for another language): the page's language again.
    expect(choiceAfter(lang("fr"), englishInArabic, false, "en").via).toBe("en");
  });

  it("are not kept by hand: the picker and the list name no course", () => {
    const sources = ["src/lib/picker.ts", "src/components/LearnPicker.tsx", "src/app/[locale]/courses/page.tsx"].map(read);
    for (const c of all) for (const s of sources) expect(s, c.path).not.toMatch(new RegExp(`["'\`]${c.path}["'\`]`));
  });
});
