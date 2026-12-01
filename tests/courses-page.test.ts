/**
 * The list of every course (/<locale>/courses/), its two filters, the pairs matrix, and the footer's
 * one link to the list. The footer no longer lists every course on every page: it links "All courses".
 * The courses page lists every course and planned pair when the site is built, and then the matrix,
 * which is what a browser without JavaScript shows; in the browser two menus, the language learned
 * and the language it is taught in (src/components/CoursesBrowser.tsx), each "All languages" or one
 * language with the number of courses it would show, narrow it, starting from the address
 * (?learn=pt&via=es), and a switch shows the matrix instead of the list. The matrix
 * (src/components/PairsMatrix.tsx), also on the about page, has a row for each language to learn and
 * a column for each language taught in, in the picker's order: each course a link marked "Available",
 * each planned pair "Coming", every other cell "Not offered". All of it comes from the courses and
 * src/lib/pairs.ts, so every course's languages are in it with no edit.
 */
import { describe, expect, it, vi } from "vitest";
import { cloneElement, isValidElement, type ReactElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { languageName, makeT } from "@lumenary/core/i18n";
import { courses, href, i18n, matrixFor, pickerFor } from "@/lib/site";
import { LINGUA_LOCALES } from "@/lib/locales";
import { PAIRS, courseFor } from "@/lib/pairs";
import { COURSES_FILTER_ID, COURSES_MATRIX_ID, NO_FILTER, baseLanguage, coursesQuery, fill, filterFromQuery, filterQuery, learnGroups, viewFromQuery, type CourseFilter, type CoursesView, type PairEntry } from "@/lib/picker";
import { CoursesBrowser } from "@/components/CoursesBrowser";
import CoursesPage from "@/app/[locale]/courses/page";
import AboutPage from "@/app/[locale]/about/page";
import LocaleLayout from "@/app/[locale]/layout";
import { read } from "./helpers";

// The layout's chrome outside Next: no router, and no next/font.
vi.mock("next/navigation", () => ({ usePathname: () => "/en/", useRouter: () => ({ push() {}, replace() {}, prefetch() {} }) }));
vi.mock("@lumenary/core/fonts", () => ({ fontVariables: "" }));

const all = courses.getCourses();
const params = (locale: string) => ({ params: Promise.resolve({ locale }) });
const count = (html: string, s: string) => html.split(s).length - 1;
const decode = (html: string) => html.replace(/&#x27;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, "&");
/** A link to a page: next/link drops the trailing slash outside the build (which exports with trailingSlash: true). */
const linksTo = (html: string, path: string) => html.includes(`href="${path}"`) || html.includes(`href="${path.replace(/\/$/, "")}"`);
const learnOf = (c: (typeof all)[number]) => baseLanguage(c.course.learn!);
const viaOf = (c: (typeof all)[number]) => baseLanguage(c.course.locale);
/** Every planned pair with no course yet, as "learn:via". */
const planned = [...new Set(PAIRS.flatMap((p) => p.via.filter((via) => !courseFor(all, p.learn, via)).map((via) => `${p.learn}:${via}`)))];

/** The element of a type in a server component's tree (the page's CoursesBrowser, with the props the page gives it). */
function find(node: ReactNode, type: unknown): ReactElement<Record<string, unknown>> | undefined {
  if (Array.isArray(node)) return node.map((n) => find(n, type)).find(Boolean);
  if (!isValidElement<{ children?: ReactNode }>(node)) return undefined;
  if (node.type === type) return node as ReactElement<Record<string, unknown>>;
  return find(node.props.children, type);
}
const page = async (locale: string) => {
  const tree = await CoursesPage(params(locale));
  const browser = find(tree, CoursesBrowser)!;
  return { tree, browser, props: browser.props as Parameters<typeof CoursesBrowser>[0] };
};
/** The page as the browser shows it once the filters (and the view) are set. */
const filtered = (browser: ReactElement<Record<string, unknown>>, initial: CourseFilter, initialView: CoursesView = "list") =>
  decode(renderToStaticMarkup(cloneElement(browser, { initial, initialView })));
/** The courses page's list, and its matrix, which follows it. */
const listOf = (html: string) => html.slice(0, html.indexOf(`id="${COURSES_MATRIX_ID}"`));
const matrixOf = (html: string) => html.slice(html.indexOf('role="region"'), html.indexOf("</table>") + 8);
/** A matrix's rows, columns and cells ("learn:via" → the cell's markup). */
const table = (html: string) => {
  const rows = [...html.matchAll(/<tr data-learn="([^"]+)">([\s\S]*?)<\/tr>/g)];
  const cells = new Map<string, string>(rows.flatMap(([, learn, row]) => [...row!.matchAll(/<td data-via="([^"]+)"[^>]*>([\s\S]*?)<\/td>/g)].map(([, via, cell]) => [`${learn}:${via}`, cell!] as const)));
  const head = html.slice(html.indexOf("<thead>"), html.indexOf("</thead>"));
  return { rows: rows.map((r) => r[1]!), cols: [...new Set([...cells.keys()].map((k) => k.split(":")[1]!))], head, cells };
};
/** One menu's options: value, text, disabled, selected. */
const options = (html: string, menu: keyof CourseFilter) => {
  const at = html.indexOf(`name="${menu}"`);
  const select = html.slice(at, html.indexOf("</select>", at));
  return [...select.matchAll(/<option ([^>]*)>([^<]*)<\/option>/g)].map(([, attrs, text]) => ({
    value: attrs!.match(/value="([^"]*)"/)![1]!,
    text: text!,
    disabled: attrs!.includes("disabled"),
    selected: attrs!.includes("selected"),
  }));
};

describe.each(LINGUA_LOCALES)("the footer in %s", (locale) => {
  it("links the list of every course once, in the reader's language, and lists no course", async () => {
    const t = makeT(await i18n.getMessages(locale));
    const html = decode(renderToStaticMarkup(await LocaleLayout({ children: null, params: Promise.resolve({ locale }) })));
    const footer = html.slice(html.indexOf("<footer"), html.indexOf("</footer>"));
    expect(footer.match(new RegExp(`href="/${locale}/courses/?"[^>]*>${t("lingua.allCourses")}<`, "g"))).toHaveLength(1);
    for (const c of all) {
      expect(linksTo(footer, href(locale, c.path)), c.path).toBe(false);
      expect(footer, c.path).not.toContain(`>${c.course.title}<`);
    }
    // Its other links stay: About, Privacy and the owner's other projects.
    for (const key of ["nav.about", "lingua.privacy", "lingua.sameOwner.footer"]) expect(footer, key).toContain(`>${t(key)}<`);
  });
});

describe.each(LINGUA_LOCALES)("the courses page in %s", (locale) => {
  it("offers, in each menu, every language a course or a planned pair has, by its CLDR name", async () => {
    const { browser, props } = await page(locale);
    const learns = new Set([...all.map(learnOf), ...PAIRS.map((p) => p.learn)]);
    const vias = new Set([...all.map(viaOf), ...PAIRS.flatMap((p) => p.via)]);
    expect(new Set(props.menus.learn)).toEqual(learns);
    expect(new Set(props.menus.via)).toEqual(vias);
    expect(props.menus.learn).toHaveLength(learns.size);
    expect(props.menus.via).toHaveLength(vias.size);
    for (const tag of [...learns, ...vias]) expect(props.names[tag], tag).toBe(languageName(tag, locale));
    // By number of speakers (tests/speakers.test.ts), after "All languages", which both start on.
    const html = filtered(browser, NO_FILTER);
    const t = makeT(await i18n.getMessages(locale));
    for (const menu of ["learn", "via"] as const) {
      const opts = options(html, menu);
      expect(opts.map((o) => o.value)).toEqual(["", ...props.menus[menu]]);
      expect(opts[0]!.selected, menu).toBe(true);
      expect(opts[0]!.text).toBe(t("lingua.filter.option", { language: t("lingua.filter.all"), n: all.length }));
      // A language with a course shows how many; one with only planned pairs says it is coming; none is unavailable.
      for (const o of opts.slice(1)) {
        const n = all.filter((c) => (menu === "learn" ? learnOf(c) : viaOf(c)) === o.value).length;
        const label = n > 0 ? t("lingua.filter.option", { language: languageName(o.value, locale), n }) : t("lingua.picker.comingOption", { language: languageName(o.value, locale) });
        expect(o.text, o.value).toBe(label);
        expect(o.disabled, o.value).toBe(false);
      }
    }
    // Each menu has a real label, in the reader's language.
    for (const [menu, key] of [["learn", "lingua.pairLearn"], ["via", "lingua.pairVia"]] as const) {
      const id = html.match(new RegExp(`<select id="([^"]+)" name="${menu}"`))?.[1];
      expect(id, menu).toBeDefined();
      expect(html).toContain(`<label for="${id}" class="block text-sm font-semibold text-ink-2">${t(key)}</label>`);
    }
  });

  it("shows, for each choice of the two menus, exactly the matching courses and planned pairs", async () => {
    const t = makeT(await i18n.getMessages(locale));
    const { browser, props } = await page(locale);
    for (const learn of ["", ...props.menus.learn]) {
      for (const via of ["", ...props.menus.via]) {
        const both = filtered(browser, { learn, via });
        const html = listOf(both);
        const label = `learn=${learn} via=${via}`;
        const courses = all.filter((c) => (!learn || learnOf(c) === learn) && (!via || viaOf(c) === via));
        const pairs = planned.filter((p) => (!learn || p.split(":")[0] === learn) && (!via || p.split(":")[1] === via));
        expect(all.filter((c) => linksTo(html, href(locale, c.path))).map((c) => c.path).sort(), label).toEqual(courses.map((c) => c.path).sort());
        const chips = [...html.matchAll(/<li data-learn="([^"]+)" data-via="([^"]+)" class="chip">/g)].map(([, l, v]) => `${l}:${v}`);
        expect(chips.sort(), label).toEqual(pairs.sort());
        // Only the languages with something to show keep their heading.
        expect([...html.matchAll(/<section id="learn-([^"]+)"/g)].map((m) => m[1]).sort(), label).toEqual([...new Set([...courses.map(learnOf), ...pairs.map((p) => p.split(":")[0]!)])].sort());
        // The count, said aloud when it changes.
        const status = html.slice(html.indexOf('role="status" aria-live="polite"'), html.indexOf("</p>", html.indexOf('role="status"')));
        expect(status, label).toContain(t("lingua.filter.count", { n: courses.length, total: all.length }));
        if (pairs.length > 0) expect(status, label).toContain(t("lingua.filter.planned", { n: pairs.length }));
        else expect(status, label).not.toContain(t("lingua.filter.planned", { n: 0 }));
        expect(html.includes(t("lingua.filter.none")), label).toBe(courses.length + pairs.length === 0);
        // Each option counts what it would show with the other menu as it is; one that would show nothing cannot be picked, unless it is the choice.
        for (const menu of ["learn", "via"] as const) {
          for (const o of options(html, menu)) {
            const f = { learn, via, [menu]: o.value };
            const n = all.filter((c) => (!f.learn || learnOf(c) === f.learn) && (!f.via || viaOf(c) === f.via)).length;
            const m = planned.filter((p) => (!f.learn || p.split(":")[0] === f.learn) && (!f.via || p.split(":")[1] === f.via)).length;
            expect(o.selected, `${label} ${menu}=${o.value}`).toBe(o.value === (menu === "learn" ? learn : via));
            expect(o.disabled, `${label} ${menu}=${o.value}`).toBe(n + m === 0 && !o.selected);
            const name = o.value ? languageName(o.value, locale) : t("lingua.filter.all");
            expect(o.text, `${label} ${menu}=${o.value}`).toBe(n === 0 && m > 0 ? t("lingua.picker.comingOption", { language: name }) : t("lingua.filter.option", { language: name, n }));
          }
        }
        // The matrix keeps the rows and columns the menus choose, with the same courses.
        const matrix = table(matrixOf(both));
        expect(matrix.rows, label).toEqual(learn ? [learn] : props.menus.learn);
        expect(matrix.cols, label).toEqual(via ? [via] : props.menus.via);
        expect(all.filter((c) => linksTo(matrixOf(both), href(locale, c.path))).map((c) => c.path).sort(), label).toEqual(courses.map((c) => c.path).sort());
      }
    }
  });

  it("switches between the list, the default, the matrix and all languages", async () => {
    const t = makeT(await i18n.getMessages(locale));
    const { browser } = await page(locale);
    const pressed = (html: string) => [...html.matchAll(/<button type="button" aria-pressed="(true|false)"[^>]*>[\s\S]*?<\/button>/g)].map((m) => m[1]);
    const list = filtered(browser, NO_FILTER);
    expect(list).toContain(`<div role="group" aria-label="${t("lingua.matrix.view")}"`);
    expect(pressed(list)).toEqual(["true", "false", "false"]);
    expect(listOf(list)).not.toMatch(/<div hidden=""><section/);
    expect(list).toContain(`<div id="${COURSES_MATRIX_ID}" class="hidden">`);
    const matrix = filtered(browser, NO_FILTER, "matrix");
    expect(pressed(matrix)).toEqual(["false", "true", "false"]);
    expect(matrix).toContain(`<div id="${COURSES_MATRIX_ID}">`);
    expect(listOf(matrix)).toMatch(/<div hidden=""><section id="learn-/);
    for (const key of ["list", "matrix"]) expect(list).toContain(t(`lingua.matrix.${key}`));
    expect(list).toContain(t("lingua.languages.view"));
    // All languages: the filters do not apply, so they are hidden there.
    const languages = filtered(browser, NO_FILTER, "languages");
    expect(pressed(languages)).toEqual(["false", "false", "true"]);
    expect(languages).toContain(`<div id="${COURSES_MATRIX_ID}" class="hidden">`);
    expect(languages).toMatch(/<form role="search"[^>]* hidden=""/);
  });

  it("without JavaScript, holds every course as a link and every planned pair, and hides the filters", async () => {
    const t = makeT(await i18n.getMessages(locale));
    const { tree } = await page(locale);
    const html = decode(renderToStaticMarkup(tree));
    expect(html).toContain(`<noscript><style>#${COURSES_FILTER_ID}{display:none}#${COURSES_MATRIX_ID},#courses-languages{display:block !important;margin-top:2.5rem}</style></noscript>`);
    expect(html).toContain(`id="${COURSES_FILTER_ID}"`);
    // The list first, shown; then the matrix, which the style above shows too.
    expect(html.indexOf(`id="learn-`)).toBeLessThan(html.indexOf(`id="${COURSES_MATRIX_ID}"`));
    expect(listOf(html)).not.toMatch(/<div hidden=""><section/);
    const { props } = await page(locale);
    const { rows, cols } = table(matrixOf(html));
    expect(rows).toEqual(props.menus.learn);
    expect(cols).toEqual(props.menus.via);
    for (const c of all) expect(linksTo(html, href(locale, c.path)), c.path).toBe(true);
    for (const p of planned) {
      const [learn, via] = p.split(":");
      expect(html, p).toContain(`<li data-learn="${learn}" data-via="${via}" class="chip">`);
      expect(html).toContain(`${t("lingua.taughtIn", { language: languageName(via!, locale) })} · ${t("divisions.pending")}`);
    }
    expect(html).toContain(t("lingua.filter.count", { n: all.length, total: all.length }));
    expect(html).not.toContain(t("lingua.filter.none"));
  });

  it("has its strings in the reader's language", async () => {
    const t = makeT(await i18n.getMessages(locale));
    const english = makeT(await i18n.getMessages("en"));
    const keys = ["title", "all", "option", "count", "planned", "reset", "none"]
      .map((k) => `lingua.filter.${k}`)
      .concat(["title", "lead", "available", "coming", "none", "view", "list", "matrix"].map((k) => `lingua.matrix.${k}`), "lingua.allCourses");
    for (const key of keys) expect(t(key), key).not.toBe(key);
    if (locale !== "en") for (const key of keys.filter((k) => k !== "lingua.filter.option")) expect(t(key), key).not.toBe(english(key));
    expect(t("lingua.filter.option")).toMatch(/\{language\}.*\{n\}/);
    expect(t("lingua.filter.count")).toContain("{n}");
    expect(t("lingua.filter.count")).toContain("{total}");
    expect(t("lingua.filter.planned")).toContain("{n}");
  });
});

describe.each(LINGUA_LOCALES)("the pairs matrix in %s", (locale) => {
  const about = async () => decode(renderToStaticMarkup(await AboutPage(params(locale))));

  it("is on the about page under its heading, a real table that scrolls inside its own region", async () => {
    const t = makeT(await i18n.getMessages(locale));
    const html = await about();
    expect(html).toContain(`<h2 id="pairs-title" class="text-2xl font-semibold text-ink sm:text-3xl">${t("lingua.matrix.title")}</h2>`);
    expect(html).toContain(t("lingua.matrix.lead"));
    const matrix = matrixOf(html);
    expect(matrix).toMatch(new RegExp(`^role="region" tabindex="0" aria-label="${t("lingua.matrix.title")}" class="relative overflow-x-auto`));
    expect(matrix).toContain(`<caption class="sr-only">${t("lingua.matrix.title")}</caption>`);
    const { head, rows, cols } = table(matrix);
    expect(head).toMatch(new RegExp(`<th scope="colgroup" colspan="${cols.length}"`, "i"));
    expect(head).toContain(`>${t("lingua.pairVia")}</th>`);
    expect(head).toMatch(new RegExp(`<th scope="col" class="sticky start-0[^"]*">${t("lingua.pairLearn")}</th>`));
    for (const via of cols) expect(head).toContain(`<th scope="col" class="whitespace-nowrap border-b border-line px-3 py-2 text-start font-semibold text-ink">${languageName(via, locale)}</th>`);
    for (const learn of rows) expect(matrix).toMatch(new RegExp(`<tr data-learn="${learn}"><th scope="row" class="sticky start-0[^"]*">${languageName(learn, locale)}</th>`));
  });

  it("puts each course in its cell as a link marked available, each planned pair as coming, and nothing else", async () => {
    const t = makeT(await i18n.getMessages(locale));
    for (const html of [matrixOf(await about()), matrixOf(filtered((await page(locale)).browser, NO_FILTER, "matrix"))]) {
      const { cells, rows, cols } = table(html);
      expect(cells.size).toBe(rows.length * cols.length);
      for (const c of all) {
        const cell = cells.get(`${learnOf(c)}:${viaOf(c)}`)!;
        expect(linksTo(cell, href(locale, c.path)), c.path).toBe(true);
        expect(cell, c.path).toContain(t("lingua.matrix.available"));
      }
      for (const p of planned) {
        expect(cells.get(p), p).toContain(t("lingua.matrix.coming"));
        expect(cells.get(p), p).not.toContain("<a ");
      }
      // A link only where a course is; a dash that reads "Not offered" where no pair is.
      expect(count(html, "<a ")).toBe(all.length);
      for (const [key, cell] of cells) {
        if (all.some((c) => `${learnOf(c)}:${viaOf(c)}` === key) || planned.includes(key)) continue;
        expect(cell, key).toBe(`<span aria-hidden="true" class="text-muted">—</span><span class="sr-only">${t("lingua.matrix.none")}</span>`);
      }
    }
  });

  it("lists the languages in the picker's order, as the courses page's menus do", async () => {
    const { languages } = await pickerFor(locale);
    const { props } = await page(locale);
    const { rows, cols } = table(matrixOf(await about()));
    expect(rows).toEqual(languages.map((l) => l.value));
    expect(props.menus.learn).toEqual(rows);
    expect(props.menus.via).toEqual(cols);
    // Each language's second menu in the picker lists its teaching languages in the columns' order.
    for (const l of languages) {
      const vias = [...new Set(l.choices.map((c) => c.via))];
      expect(vias, l.value).toEqual(cols.filter((v) => vias.includes(v)));
    }
    // One matrix for both pages.
    expect(props.matrix).toEqual(matrixFor(locale));
  });
});

describe("the filters", () => {
  const entries: PairEntry[] = learnGroups(all).flatMap((g) => g.through.map(({ via, course }) => ({ learn: g.learn, via, ...(course ? { course: course.path } : {}) })));

  it("read the address: base languages, any case, and nothing for a language no course or pair has", () => {
    expect(filterFromQuery("?learn=pt&via=es", entries)).toEqual({ learn: "pt", via: "es" });
    expect(filterFromQuery("?via=fr", entries)).toEqual({ learn: "", via: "fr" });
    expect(filterFromQuery("?learn=zh-Hans", entries)).toEqual({ learn: "zh", via: "" });
    expect(filterFromQuery("?learn=PT-br&via=EN", entries)).toEqual({ learn: "pt", via: "en" });
    expect(filterFromQuery("?learn=xx&via=", entries)).toEqual(NO_FILTER);
    expect(filterFromQuery("", entries)).toEqual(NO_FILTER);
    // A language taught in but never learned (Bengali) is no language to learn.
    expect(filterFromQuery("?learn=bn&via=bn", entries)).toEqual({ learn: "", via: "bn" });
  });

  it("read and write the view: the list unless the address asks for the matrix", () => {
    expect(viewFromQuery("")).toBe("list");
    expect(viewFromQuery("?view=matrix")).toBe("matrix");
    expect(viewFromQuery("?learn=pt&view=list")).toBe("list");
    expect(coursesQuery(NO_FILTER, "list")).toBe("");
    expect(coursesQuery(NO_FILTER, "matrix")).toBe("?view=matrix");
    expect(coursesQuery({ learn: "pt", via: "es" }, "matrix")).toBe("?learn=pt&via=es&view=matrix");
    expect(viewFromQuery(coursesQuery({ learn: "pt", via: "" }, "matrix"))).toBe("matrix");
  });

  it("write the address back, with nothing for no filter", () => {
    expect(filterQuery(NO_FILTER)).toBe("");
    expect(filterQuery({ learn: "pt", via: "" })).toBe("?learn=pt");
    expect(filterQuery({ learn: "", via: "ar" })).toBe("?via=ar");
    expect(filterQuery({ learn: "pt", via: "es" })).toBe("?learn=pt&via=es");
    for (const f of [NO_FILTER, { learn: "pt", via: "es" }, { learn: "", via: "fr" }]) expect(filterFromQuery(filterQuery(f), entries)).toEqual(f);
  });

  it("fill in the strings' placeholders in the browser", () => {
    expect(fill("Showing {n} of {total} courses", { n: 1, total: 18 })).toBe("Showing 1 of 18 courses");
    expect(fill("{language}（{n}）", { language: "英语", n: 3 })).toBe("英语（3）");
    expect(fill("{language} ({n})", { language: "French" })).toBe("French ({n})");
  });

  it("name no course: a new one appears in them by itself", () => {
    const sources = ["src/components/CoursesBrowser.tsx", "src/components/PairsMatrix.tsx", "src/app/[locale]/courses/page.tsx", "src/app/[locale]/about/page.tsx", "src/app/[locale]/layout.tsx"].map(read);
    for (const c of all) for (const s of sources) expect(s, c.path).not.toMatch(new RegExp(`["'\`]${c.path}["'\`]`));
  });
});
