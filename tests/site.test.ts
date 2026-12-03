/** The site's routes: each course at /<teaching locale>/<id>/, the front, courses, about and privacy pages in every locale, and the sitemap. */
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { LOCALES, negotiateLocale } from "@lumenary/core/i18n";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { makeLessonComponents } from "@lumenary/core/lesson";
import { courseSite, courses, href, i18n, routing, routingConfig } from "@/lib/site";
import { LINGUA_LOCALES } from "@/lib/locales";
import { PAIRS, courseFor } from "@/lib/pairs";
import { academyPage } from "@/lib/links";
import sitemap from "@/app/sitemap";

const NEW = ["fr", "pt", "bn", "ru", "id"] as const;
const params = (locale: string) => Promise.resolve({ locale });

describe("routing", () => {
  it("puts each course in its teaching locale only", () => {
    expect(href("es", "spanish")).toBe("/en/spanish/");
    expect(href("en", "ingles")).toBe("/es/ingles/");
    expect(href("es", "english")).toBe("/en/english/");
    // Every localised landing page links each course to its one published home.
    for (const locale of LINGUA_LOCALES) {
      expect(href(locale, "ingles")).toBe("/es/ingles/");
      expect(href(locale, "spanish")).toBe("/en/spanish/");
      expect(href(locale, "english")).toBe("/en/english/");
    }
    expect(href("ar", "ingles/quien-eres")).toBe("/es/ingles/quien-eres/");
    expect(href("hi", "about")).toBe("/hi/about/");
    expect(href("sw", "privacy")).toBe("/sw/privacy/");
    expect(href("fr", "courses")).toBe("/fr/courses/");
    expect(href("zh-Hans")).toBe("/zh-Hans/");
  });
  it("sends the language menu to the front page when a course is not taught in the language picked", () => {
    expect(routing.switchHref("es", "ingles/quien-eres/")).toBe("/es/ingles/quien-eres/");
    expect(routing.switchHref("sw", "ingles/quien-eres/")).toBe("/sw/");
    expect(routing.switchHref("ar", "about/")).toBe("/ar/about/");
    for (const locale of NEW) {
      expect(routing.switchHref(locale, "ingles/quien-eres/")).toBe(`/${locale}/`);
      expect(routing.switchHref(locale, "spanish/")).toBe(`/${locale}/`);
      expect(routing.switchHref(locale, "english/sounds-and-greetings/")).toBe(`/${locale}/`);
      expect(routing.switchHref(locale, "about/")).toBe(`/${locale}/about/`);
      expect(routing.switchHref(locale, "courses/")).toBe(`/${locale}/courses/`);
      expect(routing.switchHref(locale, "progress/")).toBe(`/${locale}/progress/`);
      expect(routing.switchHref(locale, "")).toBe(`/${locale}/`);
    }
    expect(routing.switchHref("en", "spanish/sounds-and-greetings/")).toBe("/en/spanish/sounds-and-greetings/");
    expect(routing.switchHref("en", "english/sounds-and-greetings/")).toBe("/en/english/sounds-and-greetings/");
    expect(routing.switchHref("es", "english/sounds-and-greetings/")).toBe("/es/");
  });
});

describe("the locales", () => {
  it("are @lumenary/core's six and French, Portuguese, Bengali, Russian and Indonesian, everywhere", () => {
    expect(LINGUA_LOCALES).toEqual([...LOCALES, ...NEW]);
    expect(i18n.locales).toEqual(LINGUA_LOCALES);
    // The language menu lists what the routing says.
    expect(routingConfig.locales).toEqual(LINGUA_LOCALES);
    expect(routing.locales).toEqual(LINGUA_LOCALES);
  });
  it("each has its pages, and no other locale does", async () => {
    for (const l of LINGUA_LOCALES) await expect(i18n.resolveLocale(params(l))).resolves.toBe(l);
    for (const l of ["de", "ja", "pt-BR"]) await expect(i18n.resolveLocale(params(l))).rejects.toThrow();
    expect(href("bn", "about")).toBe("/bn/about/");
    expect(href("id")).toBe("/id/");
  });
  it("sends a browser's regional preference to the right front page", () => {
    expect(negotiateLocale(["pt-BR"], LINGUA_LOCALES)).toBe("pt");
    expect(negotiateLocale(["pt-PT"], LINGUA_LOCALES)).toBe("pt");
    expect(negotiateLocale(["fr-CA"], LINGUA_LOCALES)).toBe("fr");
    expect(negotiateLocale(["bn-IN"], LINGUA_LOCALES)).toBe("bn");
    expect(negotiateLocale(["ru-RU"], LINGUA_LOCALES)).toBe("ru");
    expect(negotiateLocale(["id-ID"], LINGUA_LOCALES)).toBe("id");
  });
  it("publishes every course in a locale the site is served in", () => {
    for (const c of courses.getCourses()) expect(LINGUA_LOCALES, c.path).toContain(c.course.locale);
  });
  it("lists the planned pairs taught in the new locales as coming until their course exists", () => {
    const all = courses.getCourses();
    for (const via of NEW) {
      const planned = PAIRS.filter((p) => p.via.includes(via));
      expect(planned.length, via).toBeGreaterThan(0);
      // A pair through these shows as pending on every front page until its course exists, and that course is published in this locale only.
      for (const p of planned) {
        const course = courseFor(all, p.learn, via);
        if (course) expect(href("en", course.path), `${p.learn} via ${via}`).toBe(`/${via}/${course.path}/`);
      }
    }
    // The first course taught in French: English; and in Portuguese: English.
    expect(courseFor(all, "en", "fr")?.path).toBe("anglais");
    expect(courseFor(all, "en", "pt")?.path).toBe("ingles-pt");
    expect(courseFor(all, "es", "pt")?.path).toBe("espanhol");
    // The first course taught in Bengali: English; and in Indonesian: English.
    expect(courseFor(all, "en", "bn")?.path).toBe("ingreji");
    expect(courseFor(all, "en", "id")?.path).toBe("bahasa-inggris");
    // The first course taught in Russian: English.
    expect(courseFor(all, "en", "ru")?.path).toBe("angliyskiy");
    expect(PAIRS.filter((p) => p.via.includes("fr")).map((p) => p.learn)).toEqual(["en", "ar"]);
    expect(PAIRS.filter((p) => p.via.includes("pt")).map((p) => p.learn)).toEqual(["en", "es"]);
  });
  it("links lumenary.academy in the reader's locale where it has one, else in English", () => {
    expect(academyPage("es", "about/")).toBe("https://lumenary.academy/es/about/");
    expect(academyPage("zh-Hans")).toBe("https://lumenary.academy/zh-Hans/");
    for (const l of NEW) expect(academyPage(l, "divisions/")).toBe("https://lumenary.academy/en/divisions/");
  });
});

describe("the sitemap", () => {
  const urls = sitemap().map((u) => u.url);
  const lessons = courses.getCourses().reduce((n, c) => n + c.slugs.length, 0);
  it("lists every page once, on lingua.lumenary.academy", () => {
    expect(urls.every((u) => u.startsWith("https://lingua.lumenary.academy/") && u.endsWith("/"))).toBe(true);
    expect(new Set(urls).size).toBe(urls.length);
    // each course's front page and its vocabulary page, and its lessons
    expect(urls.length).toBe(LINGUA_LOCALES.length * 4 + courses.getCourses().length * 2 + lessons);
    for (const l of LINGUA_LOCALES) expect(urls).toContain(`https://lingua.lumenary.academy/${l}/courses/`);
    for (const l of NEW) {
      expect(urls).toContain(`https://lingua.lumenary.academy/${l}/`);
      expect(urls).toContain(`https://lingua.lumenary.academy/${l}/about/`);
      expect(urls).toContain(`https://lingua.lumenary.academy/${l}/privacy/`);
    }
  });
  it("never lists a course page outside its teaching locale", () => {
    expect(urls).toContain("https://lingua.lumenary.academy/es/ingles/");
    expect(urls).toContain("https://lingua.lumenary.academy/en/spanish/sounds-and-greetings/");
    expect(urls).toContain("https://lingua.lumenary.academy/en/english/sounds-and-greetings/");
    expect(urls).toContain("https://lingua.lumenary.academy/ar/injiliziya/vocabulary/");
    expect(urls.some((u) => /\/(?!es\/)[a-zA-Z-]+\/ingles\//.test(u.replace("https://lingua.lumenary.academy", "")))).toBe(false);
  });
});

describe("the course pages", () => {
  it("have no cat guides and no reasoning modes: Scientia's human, formal and computational badges mean nothing in a language course", () => {
    expect(courseSite.cats).toBe(false);
    expect(courseSite.modes).toBe(false);
  });
  it("say in every locale that an optional reflection is not part of the lesson, not of the mathematics", async () => {
    const text = (html: string) => html.replaceAll("&#x27;", "'").replaceAll("&quot;", '"').replaceAll("&amp;", "&");
    for (const locale of LINGUA_LOCALES) {
      const t = await i18n.getT(locale);
      const { Reflection } = makeLessonComponents({ t, cats: courseSite.cats, modes: courseSite.modes, reflectionNote: courseSite.reflectionNote });
      const html = text(renderToStaticMarkup(createElement(Reflection!, {}, "…")));
      expect(html, locale).toContain(t("blocks.reflectionNoteLesson"));
      expect(html, locale).not.toContain(t("blocks.reflectionNote"));
    }
  });
});

describe("the stylesheet", () => {
  // Letter-spacing pulls apart Devanagari's and Bengali's headline and conjuncts and Arabic's joined
  // letters, and Chinese and Japanese have no capitals: their small uppercase labels keep their natural
  // spacing and case, and so do headings (src/app/globals.css), outside any layer so the core's .eyebrow cannot win.
  it("gives the uppercase labels and headings natural spacing in the scripts that letter-spacing breaks", () => {
    const css = readFileSync(join(import.meta.dirname, "../src/app/globals.css"), "utf8");
    const rule = css.match(/^:is\(\.eyebrow, \[class\*="tracking-"\], h1, h2, h3, h4\):is\(([^)]*\)(?:, :lang\([^)]*\))*)\) \{\n  letter-spacing: normal;\n  text-transform: none;\n\}/m);
    expect(rule, "the rule in globals.css").not.toBeNull();
    for (const lang of ["hi", "bn", "ar", "zh", "ja"]) expect(rule![1], lang).toContain(`:lang(${lang})`);
    expect(css.slice(0, rule!.index), "outside any @layer").not.toMatch(/@layer[^;]*\{/);
  });
});
