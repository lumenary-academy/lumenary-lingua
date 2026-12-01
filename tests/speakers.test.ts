/**
 * The order of languages: by total speakers, most first, everywhere the site lists languages, the same
 * in every locale (the owner's rule of 1 December 2026). The figures are Unicode CLDR 49's
 * (src/lib/speakers.json, written by scripts/speakers.mjs from the pinned cldr-core), never shown on
 * the site; every language of a pair or a course needs one, so a new language fails here until the
 * script is run. The about page says why (#language-order), and a line under every list links it.
 */
import { describe, expect, it, vi } from "vitest";
import fs from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { makeT } from "@lumenary/core/i18n";
import { courses, href, i18n, matrixFor, pickerFor } from "@/lib/site";
import { LINGUA_LOCALES } from "@/lib/locales";
import { PAIRS } from "@/lib/pairs";
import { baseLanguage, learnGroups, pairLanguages } from "@/lib/picker";
import { bySpeakers, orderBySpeakers, speakersOf } from "@/lib/speakers";
import data from "@/lib/speakers.json";
import { SPEAKERS_FILE, linguaLanguages, render, speakers } from "../scripts/speakers.mjs";
import { LANGUAGE_ORDER_ID } from "@/components/OrderNote";
import LinguaHome from "@/app/[locale]/page";
import CoursesPage from "@/app/[locale]/courses/page";
import AboutPage from "@/app/[locale]/about/page";
import { ROOT } from "./helpers";

vi.mock("next/navigation", () => ({ usePathname: () => "/en/", useRouter: () => ({ push() {}, replace() {}, prefetch() {} }) }));

const all = courses.getCourses();
const params = (locale: string) => ({ params: Promise.resolve({ locale }) });
const decode = (html: string) => html.replace(/&#x27;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, "&");

describe("the speakers", () => {
  it("are CLDR 49's, and put the languages in this order", () => {
    expect(data.source.package).toBe("cldr-core@49.0.0");
    expect(data.source.cldrVersion).toBe("49");
    const millions = Object.fromEntries(data.languages.map((l) => [l.tag, Math.round(l.speakers! / 1e6)]));
    expect(millions).toEqual({ en: 1733, zh: 1286, hi: 580, es: 512, ar: 379, fr: 333, bn: 280, pt: 249, ru: 208, sw: 194, id: 181, de: 143, ja: 118 });
    expect(data.languages.map((l) => l.tag)).toEqual(["en", "zh", "hi", "es", "ar", "fr", "bn", "pt", "ru", "sw", "id", "de", "ja"]);
    // Rounded to the nearest thousand, as Lumenary Scientia's figures are.
    for (const l of data.languages) expect(l.speakers! % 1000, l.tag).toBe(0);
  });

  it("cover every language of a pair or a course", () => {
    const tags = new Set([...PAIRS.flatMap((p) => [p.learn, ...p.via]), ...all.flatMap((c) => [c.course.learn!, c.course.locale])].map(baseLanguage));
    for (const tag of tags) expect(speakersOf(tag), tag).toBeGreaterThan(0);
    expect(new Set(linguaLanguages())).toEqual(tags);
    // "zh-Hans" is Chinese, CLDR's zh (Simplified).
    expect(speakersOf("zh-Hans")).toBe(speakersOf("zh"));
  });

  it("are what scripts/speakers.mjs writes from the pinned CLDR", () => {
    expect(SPEAKERS_FILE).toBe(`${ROOT}/src/lib/speakers.json`);
    expect(fs.readFileSync(SPEAKERS_FILE, "utf8")).toBe(render(speakers()));
  });

  it("order languages most first, then by tag, with any language without a figure last", () => {
    expect(orderBySpeakers(["ja", "en", "de", "zh-Hans"])).toEqual(["en", "zh-Hans", "de", "ja"]);
    expect(orderBySpeakers(["xx", "ja", "aa"])).toEqual(["ja", "aa", "xx"]);
    expect(bySpeakers("en", "en")).toBe(0);
    // Two items of one language keep their order.
    expect(orderBySpeakers([{ t: "en", n: 1 }, { t: "zh", n: 2 }, { t: "en", n: 3 }], (x) => x.t).map((x) => x.n)).toEqual([1, 3, 2]);
  });

  it("are read only to order lists: nothing on the site shows them", () => {
    const sources = fs.readdirSync(`${ROOT}/src`, { recursive: true, encoding: "utf8" }).filter((f) => /\.tsx?$/.test(f));
    const using = (re: RegExp) => sources.filter((f) => re.test(fs.readFileSync(`${ROOT}/src/${f}`, "utf8"))).sort();
    // languages.ts reads the 100 for the "All languages" view, in their order, with their names; never their figures.
    expect(using(/speakers\.json/)).toEqual(["lib/languages.ts", "lib/speakers.ts"]);
    // The picker orders the site's lists; pairs.ts orders the build queue (docs only, never shown).
    expect(using(/@\/lib\/speakers"/)).toEqual(["lib/pairs.ts", "lib/picker.ts"]);
  });
});

describe.each(LINGUA_LOCALES)("the order in %s", (locale) => {
  const order = orderBySpeakers(data.languages.map((l) => l.tag));
  const inOrder = (tags: string[]) => expect(tags).toEqual(order.filter((t) => tags.includes(t)));

  it("is the speakers' order, the same as in every other locale, in the picker, the filters, the matrix and the list", async () => {
    const { languages } = await pickerFor(locale);
    inOrder(languages.map((l) => l.value));
    for (const l of languages) inOrder([...new Set(l.choices.map((c) => c.via))]);
    const { learn, via } = pairLanguages(learnGroups(all));
    inOrder(learn);
    inOrder(via);
    const matrix = matrixFor(locale);
    expect(matrix.learn.map((l) => l.value)).toEqual(learn);
    expect(matrix.via.map((v) => v.value)).toEqual(via);
    expect(languages.map((l) => l.value)).toEqual(learn);
    // The list of every course, a section per language to learn.
    const html = decode(renderToStaticMarkup(await CoursesPage(params(locale))));
    expect([...html.matchAll(/<section id="learn-([^"]+)"/g)].map((m) => m[1])).toEqual(learn);
  });

  it("is explained on the about page, which every list's line links", async () => {
    const t = makeT(await i18n.getMessages(locale));
    const about = decode(renderToStaticMarkup(await AboutPage(params(locale))));
    // The section the links land on.
    const at = about.indexOf(`<section id="${LANGUAGE_ORDER_ID}"`);
    expect(at).toBeGreaterThan(-1);
    const section = about.slice(at, about.indexOf("</section>", at));
    expect(section).toContain(`>${t("lingua.order.title")}</h2>`);
    expect(section).toContain(t("lingua.order.text"));
    expect(t("lingua.order.text")).toContain("CLDR");
    // "Why?" under the picker, the filters and the list, and the matrix, each linking that section of the about page.
    expect(href(locale, `about#${LANGUAGE_ORDER_ID}`)).toBe(`/${locale}/about/#${LANGUAGE_ORDER_ID}`);
    const home = decode(renderToStaticMarkup(await LinguaHome(params(locale))));
    const list = decode(renderToStaticMarkup(await CoursesPage(params(locale))));
    for (const [page, html] of [["front", home], ["courses", list], ["about", about]] as const) {
      const link = html.match(new RegExp(`${t("lingua.order.note").replace(/[.*+?^${}()|[\]\\]/g, "\\$&")} <a [^>]*>`))?.[0];
      expect(link, page).toBeDefined();
      expect(link, page).toMatch(new RegExp(`href="/${locale}/about/?#${LANGUAGE_ORDER_ID}"`));
      expect(html, page).toContain(`>${t("lingua.order.why")}</a>`);
    }
  });

  it("is said in the reader's language, with no figure", async () => {
    const t = makeT(await i18n.getMessages(locale));
    const english = makeT(await i18n.getMessages("en"));
    for (const key of ["note", "why", "title", "text"]) {
      expect(t(`lingua.order.${key}`), key).not.toBe(`lingua.order.${key}`);
      if (locale !== "en") expect(t(`lingua.order.${key}`), key).not.toBe(english(`lingua.order.${key}`));
    }
    for (const l of data.languages) for (const key of ["note", "text"]) expect(t(`lingua.order.${key}`)).not.toContain(String(Math.round(l.speakers! / 1e6)));
  });
});
