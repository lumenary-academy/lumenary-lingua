import type { Metadata } from "next";
import { ArrowUpRight } from "lucide-react";
import { DIVISIONS } from "@lumenary/core/brand";
import { PageHeader } from "@lumenary/core/ui";
import { href, i18n, matrixFor, matrixLabels, orderNote } from "@/lib/site";
import { TOP_COUNT } from "@/lib/languages";
import { PairsMatrix } from "@/components/PairsMatrix";
import { LANGUAGE_ORDER_ID, OrderNote } from "@/components/OrderNote";
import { SOURCE_URL, academyPage } from "@/lib/links";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const t = await i18n.getT(await i18n.resolveLocale(params));
  return { title: t("lingua.about.title"), description: t("lingua.about.lead") };
}

/**
 * About Lumenary Lingua, briefly; every language pair as a table (src/components/PairsMatrix.tsx), the
 * same pairs, in the same order, as the front page's picker and the list of every course; and why
 * that order is by number of speakers (#language-order), which the line under every list of
 * languages links. Lumenary Academy's own about page covers the whole academy.
 */
export default async function AboutPage({ params }: { params: Promise<{ locale: string }> }) {
  const locale = await i18n.resolveLocale(params);
  const t = await i18n.getT(locale);
  const external = <ArrowUpRight size={16} className="rtl:-scale-x-100" aria-hidden="true" />;
  return (
    <>
      <PageHeader eyebrow={DIVISIONS.lingua} title={t("lingua.about.title")} lead={t("lingua.about.lead")} />
      <div className="container-page py-12">
        <div className="prose-ui mx-auto max-w-3xl">
          {(["what", "free", "review", "reflection"] as const).map((k) => (
            <p key={k}>{t(`lingua.about.${k}`)}</p>
          ))}
        </div>
        <p className="mx-auto mt-10 flex max-w-3xl flex-wrap gap-3">
          <a href={academyPage(locale, "about/")} className="btn btn-primary">
            {t("lingua.about.academy")} {external}
          </a>
          <a href={SOURCE_URL} className="btn btn-ghost">
            {t("lingua.about.source")} {external}
          </a>
        </p>
        <section id="pairs" className="mt-14 scroll-mt-20 border-t border-line pt-12" aria-labelledby="pairs-title">
          <div className="mx-auto max-w-3xl">
            <h2 id="pairs-title" className="text-2xl font-semibold text-ink sm:text-3xl">
              {t("lingua.matrix.title")}
            </h2>
            <p className="mt-3 leading-relaxed text-ink-2">{t("lingua.matrix.lead")}</p>
          </div>
          <div className="mt-6">
            <PairsMatrix matrix={matrixFor(locale)} labels={matrixLabels(t)} />
          </div>
          <OrderNote {...orderNote(locale, t)} className="mx-auto mt-4 max-w-3xl" />
          {/* The world's most spoken languages, most not taught here yet: the courses page's third view. */}
          <p className="mx-auto mt-3 max-w-3xl">
            <a href={`${href(locale, "courses")}?view=languages`} className="link font-semibold">
              {t("lingua.languages.seeAll", { n: TOP_COUNT })}
            </a>
          </p>
        </section>
        {/* Why every list of languages on the site goes by number of speakers: the line under each links here. */}
        <section id={LANGUAGE_ORDER_ID} className="mx-auto mt-12 max-w-3xl scroll-mt-20" aria-labelledby={`${LANGUAGE_ORDER_ID}-title`}>
          <h2 id={`${LANGUAGE_ORDER_ID}-title`} className="text-2xl font-semibold text-ink">
            {t("lingua.order.title")}
          </h2>
          <p className="mt-3 leading-relaxed text-ink-2">{t("lingua.order.text")}</p>
        </section>
      </div>
    </>
  );
}
