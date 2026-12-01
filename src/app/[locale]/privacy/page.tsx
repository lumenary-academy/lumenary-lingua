import type { Metadata } from "next";
import { DIVISIONS } from "@lumenary/core/brand";
import { resolveLocale } from "@lumenary/core/i18n/server";
import { ProsePage } from "@lumenary/core/pages";
import { i18n, pages } from "@/lib/site";
import { PRIVACY_CONTACT, PRIVACY_EFFECTIVE } from "@/lib/privacy";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const page = pages.getPage("privacy", await resolveLocale(params));
  return { title: page.frontmatter.title, description: page.frontmatter.lead };
}

/** The date and the address the page's text uses, from src/lib/privacy.ts. */
const components = {
  PrivacyEffective: () => (
    <p>
      <strong>In effect from {PRIVACY_EFFECTIVE}.</strong>
    </p>
  ),
  PrivacyContact: () => <a href={`mailto:${PRIVACY_CONTACT}`}>{PRIVACY_CONTACT}</a>,
};

/** What Lumenary Lingua keeps, and what it never does: in English in every locale, with the core's translation notice. */
export default async function PrivacyPage({ params }: { params: Promise<{ locale: string }> }) {
  const locale = await resolveLocale(params);
  const t = await i18n.getT(locale);
  return <ProsePage slug="privacy" locale={locale} t={t} eyebrow={DIVISIONS.lingua} pages={pages} components={components} />;
}
