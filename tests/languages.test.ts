/**
 * The courses page's "All languages" view (`?view=languages`, src/components/AllLanguages.tsx): the
 * world's 100 most spoken languages, among those of Lumenary Scientia's registry, by Unicode CLDR 49's
 * figures (src/lib/speakers.json's `top`, written by scripts/speakers.mjs), in speakers order; each with
 * its name in the reader's language and its own name, and whether it can be learned here and is taught
 * in, always in words; never a figure; in every locale, and without JavaScript after the list and the
 * matrix. The about page links it under the matrix. The picker is unchanged.
 */
import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { makeT } from "@lumenary/core/i18n";
import { courses, href, i18n } from "@/lib/site";
import { LINGUA_LOCALES } from "@/lib/locales";
import { PAIRS } from "@/lib/pairs";
import { COURSES_LANGUAGES_ID, NO_FILTER, baseLanguage, coursesQuery, viewFromQuery } from "@/lib/picker";
import { TOP_COUNT, TOP_LANGUAGES, languageStatus, worldLanguages } from "@/lib/languages";
import data from "@/lib/speakers.json";
import names from "@/lib/language-names.json";
import { SITE_LOCALES, languageNames, linguaLanguages, render } from "../scripts/speakers.mjs";
import CoursesPage from "@/app/[locale]/courses/page";
import AboutPage from "@/app/[locale]/about/page";
import LinguaHome from "@/app/[locale]/page";
import { json, read } from "./helpers";

vi.mock("next/navigation", () => ({ usePathname: () => "/en/", useRouter: () => ({ push() {}, replace() {}, prefetch() {} }) }));

const all = courses.getCourses();
const params = (locale: string) => ({ params: Promise.resolve({ locale }) });
const decode = (html: string) => html.replace(/&#x27;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, "&");
const count = (html: string, s: string) => html.split(s).length - 1;
const coursesHref = (locale: string) => href(locale, "courses");

describe("the world's most spoken languages", () => {
  it("are exactly 100, in speakers order, from CLDR 49", () => {
    expect(TOP_COUNT).toBe(100);
    expect(TOP_LANGUAGES).toHaveLength(100);
    expect(new Set(TOP_LANGUAGES.map((l) => l.tag)).size).toBe(100);
    for (let i = 1; i < TOP_LANGUAGES.length; i++) expect(TOP_LANGUAGES[i - 1]!.speakers!).toBeGreaterThanOrEqual(TOP_LANGUAGES[i]!.speakers!);
    expect(TOP_LANGUAGES.slice(0, 10).map((l) => l.tag)).toEqual(["en", "zh", "hi", "es", "ar", "fr", "ur", "bn", "pt", "ru"]);
    // Lingua's Chinese is CLDR's zh, Simplified, the registry's zh-Hans; Traditional is a language of its own here, as in the registry.
    expect(TOP_LANGUAGES.find((l) => l.tag === "zh")).toMatchObject({ registry: "zh-Hans" });
    expect(TOP_LANGUAGES.some((l) => l.tag === "zh-Hant")).toBe(true);
  });

  it("include every language of a course or a pair, with the figure the site orders it by", () => {
    const tags = new Set([...PAIRS.flatMap((p) => [p.learn, ...p.via]), ...all.flatMap((c) => [c.course.learn!, c.course.locale])].map(baseLanguage));
    for (const tag of tags) {
      const row = TOP_LANGUAGES.find((l) => l.tag === tag);
      expect(row, tag).toBeDefined();
      expect(row!.speakers).toBe(data.languages.find((l) => l.tag === tag)!.speakers);
    }
    expect(new Set(linguaLanguages())).toEqual(tags);
  });

  it("have their names from CLDR in every locale, and their own names where CLDR has their locale", () => {
    expect(read("src/lib/language-names.json")).toBe(render(languageNames()));
    expect(SITE_LOCALES).toEqual([...LINGUA_LOCALES]);
    const all = names.languages as Record<string, { endonym?: string; names: Record<string, string> }>;
    expect(Object.keys(all)).toEqual(TOP_LANGUAGES.map((l) => l.tag));
    for (const l of TOP_LANGUAGES) for (const locale of LINGUA_LOCALES) expect(all[l.tag]!.names[locale], `${l.tag} ${locale}`).toBeTruthy();
    expect(all.bn!.endonym).toBe("বাংলা");
    expect(all.bn!.names.ru).toBe("бенгальский");
    // Hassaniya has no name in CLDR: the registry's English name stands in, in every locale.
    expect(all.mey!.names.fr).toBe("Hassaniya Arabic");
  });

  it("say whether each can be learned here and is taught in, as the courses and the planned pairs say", () => {
    const learned = new Set(all.map((c) => baseLanguage(c.course.learn!)));
    const taughtIn = new Set(all.map((c) => baseLanguage(c.course.locale)));
    for (const l of TOP_LANGUAGES) {
      const learn = languageStatus(all, l.tag, "learn");
      const via = languageStatus(all, l.tag, "via");
      expect(learn, l.tag).toBe(learned.has(l.tag) ? "available" : PAIRS.some((p) => p.learn === l.tag) ? "coming" : "pending");
      expect(via, l.tag).toBe(taughtIn.has(l.tag) ? "available" : PAIRS.some((p) => p.via.includes(l.tag)) ? "coming" : "pending");
    }
    const status = (tag: string) => worldLanguages(all, "en").find((l) => l.tag === tag)!;
    expect(status("en")).toMatchObject({ learn: "available", via: "available" });
    expect(status("bn")).toMatchObject({ learn: "pending", via: "available" });
    expect(status("ru")).toMatchObject({ learn: "available", via: "available" });
    expect(status("sw")).toMatchObject({ learn: "pending", via: "available" });
    expect(status("de")).toMatchObject({ learn: "available", via: "pending" });
    expect(status("ur")).toMatchObject({ learn: "pending", via: "pending" });
    expect(status("zh-Hant")).toMatchObject({ learn: "pending", via: "pending" });
  });

  it("are a view of the courses page that an address can ask for", () => {
    expect(viewFromQuery("?view=languages")).toBe("languages");
    expect(viewFromQuery("?view=nonsense")).toBe("list");
    expect(coursesQuery(NO_FILTER, "languages")).toBe("?view=languages");
    expect(coursesQuery({ learn: "pt", via: "" }, "languages")).toBe("?learn=pt&view=languages");
  });
});

describe.each(LINGUA_LOCALES)("the All languages view in %s", async (locale) => {
  const t = makeT(await i18n.getMessages(locale));

  it("has its strings", () => {
    const messages = json<{ lingua: { languages: Record<string, string> } }>(`src/i18n/messages/${locale}.json`).lingua.languages;
    expect(Object.keys(messages).sort()).toEqual(["language", "lead", "learn", "pending", "seeAll", "title", "via", "view"]);
    for (const value of Object.values(messages)) expect(value.trim()).not.toBe("");
    expect(messages.title).toContain("{n}");
    expect(messages.seeAll).toContain("{n}");
  });

  it("lists the 100 in words, links what is available, shows no figure, and follows the matrix without JavaScript", async () => {
    const html = decode(renderToStaticMarkup(await CoursesPage(params(locale))));
    expect(html).toContain(`#${COURSES_LANGUAGES_ID}{display:block !important;margin-top:2.5rem}`);
    expect(html).toContain(`<div id="${COURSES_LANGUAGES_ID}" class="hidden">`);
    expect(html.indexOf(`id="${COURSES_LANGUAGES_ID}"`)).toBeGreaterThan(html.indexOf('id="courses-matrix"'));
    const view = html.slice(html.indexOf(`id="${COURSES_LANGUAGES_ID}"`));
    expect(view).toContain(t("lingua.languages.title", { n: 100 }));
    expect(count(view, "data-language=")).toBe(100);
    const rows = worldLanguages(all, locale);
    for (const l of rows) {
      const row = view.slice(view.indexOf(`data-language="${l.tag}"`), view.indexOf("</tr>", view.indexOf(`data-language="${l.tag}"`)));
      expect(row, l.tag).toContain(l.name);
      if (l.endonym) expect(row).toContain(l.endonym);
      for (const which of ["learn", "via"] as const) {
        const s = l[which];
        if (s === "available") expect(row).toContain(`href="${coursesHref(locale)}?${which}=${l.tag}"`);
        expect(row).toContain(s === "available" ? t("lingua.matrix.available") : s === "coming" ? t("lingua.matrix.coming") : t("lingua.languages.pending"));
      }
    }
    for (const l of TOP_LANGUAGES) {
      expect(html).not.toContain(String(l.speakers));
      expect(html).not.toContain(l.speakers!.toLocaleString("en"));
    }
    expect(html).toContain(t("lingua.order.note"));
  });

  it("is linked from the about page, under the matrix", async () => {
    const html = decode(renderToStaticMarkup(await AboutPage(params(locale))));
    const link = `<a href="${coursesHref(locale)}?view=languages" class="link font-semibold">${t("lingua.languages.seeAll", { n: 100 })}</a>`;
    expect(html).toContain(link);
    expect(html.indexOf(link)).toBeGreaterThan(html.indexOf('id="pairs"'));
  });

  it("leaves the picker alone: it offers only languages with a course or a planned pair", async () => {
    const html = decode(renderToStaticMarkup(await LinguaHome(params(locale))));
    expect(html).not.toContain(`value="ur"`);
    expect(html).not.toContain(COURSES_LANGUAGES_ID);
  });
});
