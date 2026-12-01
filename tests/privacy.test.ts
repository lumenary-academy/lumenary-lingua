/**
 * The privacy page (content/pages/privacy/en.mdx, src/lib/privacy.ts): it exists in every locale, in
 * English with @lumenary/core's translation notice elsewhere; it gives its date and the contact
 * address; and the footer links it on every page.
 */
import { describe, expect, it, vi } from "vitest";
import type { ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { LOCALE_META, makeT } from "@lumenary/core/i18n";
import { LINGUA_LOCALES as LOCALES } from "@/lib/locales";
import { i18n } from "@/lib/site";
import { PRIVACY_CONTACT, PRIVACY_EFFECTIVE } from "@/lib/privacy";
import PrivacyPage from "@/app/[locale]/privacy/page";
import LocaleLayout from "@/app/[locale]/layout";
import sitemap from "@/app/sitemap";
import { exists, read } from "./helpers";

// The layout's chrome outside Next: no router, and no next/font.
vi.mock("next/navigation", () => ({ usePathname: () => "/en/privacy/", useRouter: () => ({ push() {}, replace() {}, prefetch() {} }) }));
vi.mock("@lumenary/core/fonts", () => ({ fontVariables: "" }));

const decode = (html: string) => html.replace(/&#x27;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, "&");

/** The page, rendered: it returns the (async) ProsePage, which renderToStaticMarkup can't await itself. */
async function render(locale: string): Promise<string> {
  const page = (await PrivacyPage({ params: Promise.resolve({ locale }) })) as ReactElement<Record<string, unknown>>;
  const body = await (page.type as (props: Record<string, unknown>) => Promise<ReactElement>)(page.props);
  return decode(renderToStaticMarkup(body));
}

describe("the privacy page", () => {
  it("is written once, in English", () => {
    expect(exists("content/pages/privacy/en.mdx")).toBe(true);
    expect(read("content/pages/privacy/en.mdx")).toContain("<PrivacyContact />");
  });

  it.each(LOCALES)("renders in %s, with its date and the contact address", async (locale) => {
    const html = await render(locale);
    expect(html).toContain(`In effect from ${PRIVACY_EFFECTIVE}.`);
    expect(html).toContain(`href="mailto:${PRIVACY_CONTACT}"`);
    expect(html).toContain("no third-party ads");
    if (locale === "en") return;
    const t = makeT(await i18n.getMessages(locale));
    expect(html).toContain(t("language.fallbackNotice", { language: LOCALE_META[locale].nativeName, fallback: LOCALE_META.en.nativeName }));
    expect(html).toContain('lang="en"');
  });

  it("gives an address Lumenary Academy already uses, and a date", () => {
    expect(PRIVACY_CONTACT).toBe("ian@lumenary.academy");
    expect(PRIVACY_EFFECTIVE).toMatch(/^\d{1,2} [A-Z][a-z]+ \d{4}$/);
  });

  it("is in the sitemap in every locale", () => {
    const urls = sitemap().map((e) => e.url);
    for (const locale of LOCALES) expect(urls).toContain(`https://lingua.lumenary.academy/${locale}/privacy/`);
  });

  it.each(LOCALES)("is linked once from the footer in %s, in the page's language", async (locale) => {
    const t = makeT(await i18n.getMessages(locale));
    const html = decode(renderToStaticMarkup(await LocaleLayout({ children: null, params: Promise.resolve({ locale }) })));
    const footer = html.slice(html.indexOf("<footer"), html.indexOf("</footer>"));
    // next/link drops the trailing slash outside the build, which exports with trailingSlash: true.
    expect(footer.match(new RegExp(`href="/${locale}/privacy/?"[^>]*>${t("lingua.privacy")}<`, "g"))).toHaveLength(1);
  });
});
