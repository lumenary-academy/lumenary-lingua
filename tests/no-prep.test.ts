/**
 * Lumenary Prep, Lumenary Academy's paid division, is not advertised here: the owner's rule of 1 December
 * 2026. Lingua is free, so no page in any locale links to Prep or names it: not the footer, not the
 * front page's academy section (Scientia and Lingua only, without @lumenary/core's "Three divisions"
 * lead, which names Prep), and not "From the same owner". Lessons and courses never named it
 * (tests/same-owner.test.ts).
 */
import { describe, expect, it, vi } from "vitest";
import fs from "node:fs";
import path from "node:path";
import type { ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { DIVISIONS } from "@lumenary/core/brand";
import { LINGUA_LOCALES } from "@/lib/locales";
import LocaleLayout from "@/app/[locale]/layout";
import LinguaHome from "@/app/[locale]/page";
import AboutPage from "@/app/[locale]/about/page";
import CoursesPage from "@/app/[locale]/courses/page";
import PrivacyPage from "@/app/[locale]/privacy/page";
import { ROOT } from "./helpers";

// The layout's chrome outside Next: no router, and no next/font.
vi.mock("next/navigation", () => ({ usePathname: () => "/en/", useRouter: () => ({ push() {}, replace() {}, prefetch() {} }) }));
vi.mock("@lumenary/core/fonts", () => ({ fontVariables: "" }));

const params = (locale: string) => ({ params: Promise.resolve({ locale }) });
const decode = (html: string) => html.replace(/&#x27;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, "&");
const PREP = /prep\.lumenary\.academy|Lumenary Prep/;

/** The privacy page returns the (async) ProsePage, which renderToStaticMarkup can't await itself. */
async function privacy(locale: string): Promise<string> {
  const page = (await PrivacyPage(params(locale))) as ReactElement<Record<string, unknown>>;
  return renderToStaticMarkup(await (page.type as (props: Record<string, unknown>) => Promise<ReactElement>)(page.props));
}

describe.each(LINGUA_LOCALES)("Lumenary Prep in %s", (locale) => {
  it("is neither linked nor named on any page, nor in the layout around every page", async () => {
    expect(DIVISIONS.prep).toMatch(PREP);
    const pages = {
      layout: renderToStaticMarkup(await LocaleLayout({ children: null, ...params(locale) })),
      home: renderToStaticMarkup(await LinguaHome(params(locale))),
      about: renderToStaticMarkup(await AboutPage(params(locale))),
      courses: renderToStaticMarkup(await CoursesPage(params(locale))),
      privacy: await privacy(locale),
    };
    for (const [name, html] of Object.entries(pages)) expect(decode(html), name).not.toMatch(PREP);
  });
});

describe("the source", () => {
  const walk = (dir: string): string[] =>
    fs.readdirSync(path.join(ROOT, dir), { recursive: true, encoding: "utf8" }).map((f) => path.join(dir, f)).filter((f) => /\.(tsx?|mjs|js|json|mdx?|txt|xml|html)$/.test(f) && fs.statSync(path.join(ROOT, f)).isFile());
  const read = (f: string) => fs.readFileSync(path.join(ROOT, f), "utf8");

  it("never uses Prep's address, link or strings", () => {
    const files = [...walk("src"), ...walk("content"), ...walk("public"), "mobile/shell/app.js"];
    expect(files.length).toBeGreaterThan(100);
    const prep = /prep\.lumenary\.academy|PREP_URL|DIVISIONS\.prep|divisions\.prep|sameOwner\.prep/;
    expect(files.filter((f) => prep.test(read(f)))).toEqual([]);
  });

  it("has no string naming Prep in any locale's catalogue", () => {
    const catalogues = fs.readdirSync(path.join(ROOT, "src/i18n/messages"));
    expect(catalogues).toHaveLength(LINGUA_LOCALES.length);
    for (const f of catalogues) expect(read(path.join("src/i18n/messages", f)), f).not.toMatch(/\bPrep\b/);
  });
});
