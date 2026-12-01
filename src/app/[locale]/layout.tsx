import "@lumenary/core/katex";
import "../globals.css";
import type { Metadata } from "next";
import { CORE_NAMESPACES, LOCALE_META, makeT, pickMessages } from "@lumenary/core/i18n";
import { I18nProvider } from "@lumenary/core/i18n/client";
import { DIVISIONS } from "@lumenary/core/brand";
import { fontVariables } from "@lumenary/core/fonts";
import { SiteFooter, SiteHeader, initScript, type NavItem } from "@lumenary/core/site";
import { courses, href, i18n, routingConfig } from "@/lib/site";
import { ACADEMY_URL, CODE_LICENCE_URL, CONTENT_LICENCE_URL, SCIENTIA_URL, SITE_URL, SOURCE_URL } from "@/lib/links";
import { LinguaAchievementNotice } from "@/components/Achievements";

export const dynamicParams = false;

/** Every page under /[locale]/ is generated in the eleven locales the site is served in (src/lib/locales.ts). */
export function generateStaticParams() {
  return i18n.locales.map((locale) => ({ locale }));
}

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const locale = await i18n.resolveLocale(params);
  const t = await i18n.getT(locale);
  return {
    metadataBase: new URL(SITE_URL),
    title: { default: DIVISIONS.lingua, template: `%s · ${DIVISIONS.lingua}` },
    description: t("lingua.lead"),
    alternates: { languages: Object.fromEntries(i18n.locales.map((l) => [l, `/${l}/`])) },
    icons: { icon: "/favicon.svg" },
  };
}

export default async function LocaleLayout({ children, params }: { children: React.ReactNode; params: Promise<{ locale: string }> }) {
  const locale = await i18n.resolveLocale(params);
  const messages = await i18n.getMessages(locale);
  const t = makeT(messages);
  const all = courses.getCourses();
  // "Courses" is the front page, whose picker leads to them; it is current on the list of every course and on every course's pages too.
  const nav: NavItem[] = [
    { key: "courses", path: "", exact: true, also: ["courses", ...all.map((c) => c.path)] },
    { key: "about", path: "about" },
    { key: "progress", path: "progress" },
  ];
  return (
    <html lang={locale} dir={LOCALE_META[locale].dir} className={fontVariables} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: initScript }} />
      </head>
      <body className="min-h-screen">
        <I18nProvider locale={locale} messages={pickMessages(messages, [...CORE_NAMESPACES, "lingua.notFound", "achievements.notice", "achievements.titles"])}>
          <a href="#main" className="sr-only z-50 rounded-full bg-ink px-4 py-2 text-paper focus:not-sr-only focus:fixed focus:start-4 focus:top-3">
            {t("nav.skip")}
          </a>
          <SiteHeader division="Lingua" siteName={DIVISIONS.lingua} nav={nav} routing={routingConfig} languageNote={t("language.draftNote")} />
          <main id="main" tabIndex={-1} className="outline-none">
            {children}
          </main>
          <SiteFooter
            division="Lingua"
            mission={t("lingua.footerMission")}
            columns={[
              {
                title: DIVISIONS.lingua,
                links: [
                  // One link to the list of every course, which can be filtered, rather than every course on every page.
                  { label: t("lingua.allCourses"), href: href(locale, "courses") },
                  { label: t("nav.about"), href: href(locale, "about") },
                  { label: t("lingua.privacy"), href: href(locale, "privacy") },
                  // The front page's "From the same owner" section: the footer's one pointer to the owner's other projects.
                  { label: t("lingua.sameOwner.footer"), href: href(locale, "#same-owner") },
                ],
              },
              {
                title: DIVISIONS.academy,
                // The free divisions only: Lingua never advertises the paid Lumenary Prep (the owner's rule of 1 December 2026).
                links: [
                  { label: DIVISIONS.academy, href: ACADEMY_URL },
                  { label: DIVISIONS.scientia, href: SCIENTIA_URL },
                ],
              },
              {
                title: t("footer.openSource"),
                links: [
                  { label: t("footer.sourceCode"), href: SOURCE_URL },
                  { label: t("footer.codeLicence"), href: CODE_LICENCE_URL },
                  { label: t("footer.contentLicence"), href: CONTENT_LICENCE_URL },
                ],
              },
            ]}
            license={t("footer.license")}
            note={t("footer.noEndorsement")}
          />
          {/* Unlocked achievements, announced politely; only while the learner has switched progress on. */}
          <LinguaAchievementNotice href={href(locale, "progress")} />
        </I18nProvider>
      </body>
    </html>
  );
}
