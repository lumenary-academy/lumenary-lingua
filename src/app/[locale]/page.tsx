import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, ArrowUpRight, Atom, BookOpen, GraduationCap, Languages, Layers, Unlock, Volume2 } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { DIVISIONS } from "@lumenary/core/brand";
import { href, i18n, orderNote, pickerFor } from "@/lib/site";
import { PICKER_ID, baseLanguage, sentenceParts } from "@/lib/picker";
import { LearnPicker } from "@/components/LearnPicker";
import { OrderNote } from "@/components/OrderNote";
import { OWNER_PROJECTS, PREP_URL, SCIENTIA_URL, TUTORING_URL, academyPage } from "@/lib/links";

/**
 * The picker's link to each course speaks to its own learner, in the language the course is taught in,
 * whatever the interface language: a Spanish speaker sees "Aprende inglés" on an English page too.
 * A course with no entry here gets "Open the course" in the reader's language.
 */
const START: Record<string, string> = {
  english: "Learn English",
  french: "Learn French",
  german: "Learn German",
  hindi: "Learn Hindi",
  ingles: "Aprende inglés",
  portugues: "Aprende portugués",
  angrezi: "अंग्रेज़ी सीखें",
  anglais: "Apprendre l’anglais",
  faransiya: "تعلّم الفرنسية",
  injiliziya: "تعلّم الإنجليزية",
  kiingereza: "Jifunze Kiingereza",
  spanish: "Learn Spanish",
  chinese: "Learn Chinese",
  arabic: "Learn Arabic",
  japanese: "Learn Japanese",
  portuguese: "Learn Portuguese",
  russian: "Learn Russian",
  yingyu: "学英语",
};

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const t = await i18n.getT(await i18n.resolveLocale(params));
  return { description: t("lingua.lead") };
}

const external = <ArrowUpRight size={16} className="rtl:-scale-x-100" aria-hidden="true" />;

function Division({ Icon, accent, name, what, badge, text, action }: { Icon: LucideIcon; accent: string; name: string; what: string; badge?: string; text?: string; action?: React.ReactNode }) {
  return (
    <article className="card relative flex h-full flex-col overflow-hidden p-6">
      <div className={`absolute inset-x-0 top-0 h-1 ${accent}`} aria-hidden="true" />
      <div className="flex items-start justify-between gap-3">
        <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-paper-2 text-ink">
          <Icon size={22} aria-hidden="true" />
        </span>
        {badge && <span className="chip">{badge}</span>}
      </div>
      <h3 className="mt-5 text-2xl font-semibold text-ink" lang="en">
        {name}
      </h3>
      <p className="mt-1 text-xs font-bold uppercase tracking-[0.14em] text-gold-ink">{what}</p>
      {text && <p className="mt-3 leading-relaxed text-ink-2">{text}</p>}
      {/* A long label wraps rather than widen the cards past a phone's screen (Russian: "Перейти на сайт Lumenary Prep"). */}
      {action && <div className="mt-auto pt-6 [&_.btn]:whitespace-normal">{action}</div>}
    </article>
  );
}

/**
 * Lumenary Lingua's front page, in every locale: what Lingua is, a picker that leads to a course ("I
 * want to learn … in …") with a link to the list of every course, how Lingua teaches, the rest of
 * Lumenary Academy, where to find a tutor or class, and the owner's other projects. It no longer lists
 * every course and pair itself: /<locale>/courses/ does.
 */
export default async function LinguaHome({ params }: { params: Promise<{ locale: string }> }) {
  const locale = await i18n.resolveLocale(params);
  const t = await i18n.getT(locale);
  const how: [LucideIcon, string][] = [
    [Layers, t("lingua.howLevels")],
    [BookOpen, t("lingua.howLessons")],
    [Volume2, t("lingua.howListen")],
    [Unlock, t("lingua.howFree")],
  ];
  const { languages, initial } = await pickerFor(locale, START);

  return (
    <>
      <section className="relative overflow-hidden border-b border-line">
        <div className="bg-grid pointer-events-none absolute inset-0 opacity-60 [mask-image:radial-gradient(ellipse_at_70%_30%,black,transparent_70%)]" aria-hidden="true" />
        <div className="pointer-events-none absolute -top-40 end-[-10%] h-[36rem] w-[36rem] rounded-full bg-sky/15 blur-3xl" aria-hidden="true" />
        <div className="container-page relative py-14 sm:py-20">
          <p className="eyebrow">{t("lingua.eyebrow")}</p>
          <h1 className="mt-4 text-[2.6rem] font-semibold leading-[1.05] tracking-tight text-ink sm:text-6xl" lang="en">
            {DIVISIONS.lingua}
          </h1>
          <p className="mt-6 max-w-2xl text-lg leading-relaxed text-ink-2">{t("lingua.lead")}</p>
          <section id="courses" className="card mt-10 max-w-3xl scroll-mt-20 p-5 sm:p-8" aria-labelledby="courses-title">
            <h2 id="courses-title" className="sr-only">
              {t("lingua.coursesTitle")}
            </h2>
            <LearnPicker
              languages={languages}
              initial={initial}
              home={baseLanguage(locale)}
              sentence={sentenceParts(t("lingua.picker.sentence"))}
              labels={{ learn: t("lingua.pairLearn"), via: t("lingua.pairVia"), open: t("lingua.open"), coming: t("lingua.picker.coming") }}
            />
            {/* Without JavaScript the menus cannot follow each other: the same choices instead, as plain links. */}
            <noscript>
              <style>{`#${PICKER_ID}{display:none}`}</style>
              <table className="w-full text-start">
                <thead>
                  <tr className="border-b border-line text-sm text-ink-2">
                    <th scope="col" className="py-2 pe-4 text-start font-semibold">
                      {t("lingua.pairLearn")}
                    </th>
                    <th scope="col" className="py-2 text-start font-semibold">
                      {t("lingua.pairVia")}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {languages.map((l) => (
                    <tr key={l.value} className="border-b border-line last:border-b-0">
                      <th scope="row" className="py-2 pe-4 text-start align-top font-semibold text-ink">
                        {l.label}
                      </th>
                      <td className="py-2">
                        <ul className="flex flex-wrap gap-x-4 gap-y-1">
                          {l.choices.map((c) => (
                            <li key={c.value}>
                              {c.course ? (
                                <a href={c.course.href} className="link font-semibold">
                                  {c.label}
                                </a>
                              ) : (
                                <span className="text-muted">{c.label}</span>
                              )}
                            </li>
                          ))}
                        </ul>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </noscript>
          </section>
          <p className="mt-6">
            <Link href={href(locale, "courses")} className="link font-semibold">
              {t("lingua.picker.all")} <ArrowRight size={16} className="inline align-[-0.15em] rtl:rotate-180" aria-hidden="true" />
            </Link>
          </p>
          <OrderNote {...orderNote(locale, t)} className="mt-3" />
        </div>
      </section>

      <section className="container-page py-14 sm:py-16" aria-labelledby="how-title">
        <h2 id="how-title" className="text-3xl font-semibold text-ink sm:text-4xl">
          {t("lingua.howTitle")}
        </h2>
        <ul className="mt-8 grid gap-4 sm:grid-cols-2">
          {how.map(([Icon, text]) => (
            <li key={text} className="card flex gap-4 p-5">
              <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-paper-2 text-ink">
                <Icon size={20} aria-hidden="true" />
              </span>
              <p className="leading-relaxed text-ink-2">{text}</p>
            </li>
          ))}
        </ul>
      </section>

      <section className="border-t border-line bg-paper-2/40" aria-labelledby="academy-title">
        <div className="container-page py-14 sm:py-16">
          <p className="eyebrow">{t("divisions.eyebrow")}</p>
          <h2 id="academy-title" className="mt-3 text-3xl font-semibold text-ink sm:text-4xl">
            {t("lingua.academyTitle")}
          </h2>
          <p className="mt-3 max-w-3xl leading-relaxed text-ink-2">{t("divisions.lead")}</p>
          <ul className="mt-8 grid gap-5 lg:grid-cols-3">
            <li>
              <Division
                Icon={Atom}
                accent="bg-gold"
                name={DIVISIONS.scientia}
                what={t("divisions.scientiaWhat")}
                badge={t("divisions.scientiaBadge")}
                text={t("lingua.scientiaText")}
                action={
                  <a href={SCIENTIA_URL} className="btn btn-ghost">
                    {t("divisions.scientiaCta")} {external}
                  </a>
                }
              />
            </li>
            <li>
              <Division Icon={Languages} accent="bg-sky" name={DIVISIONS.lingua} what={t("divisions.linguaWhat")} badge={t("lingua.here")} text={t("lingua.lead")} />
            </li>
            <li>
              <Division
                Icon={GraduationCap}
                accent="bg-formal"
                name={DIVISIONS.prep}
                what={t("divisions.prepWhat")}
                badge={t("divisions.prepBadge")}
                text={t("divisions.prepText")}
                action={
                  <a href={PREP_URL} className="btn btn-ghost">
                    {t("divisions.prepCta")} {external}
                  </a>
                }
              />
            </li>
          </ul>
          <p className="mt-10 flex flex-wrap gap-x-6 gap-y-3">
            <a href={academyPage(locale)} className="link font-semibold">
              {t("lingua.visitAcademy")}
            </a>
            <a href={academyPage(locale, "divisions/")} className="link font-semibold">
              {t("divisions.more")}
            </a>
          </p>
        </div>
      </section>

      {/* The site's one pointer to tutors and classes: a separate marketplace, disclosed, on this page only. */}
      <section id="tutors" className="container-page scroll-mt-20 py-12 sm:py-14" aria-labelledby="tutors-title">
        <h2 id="tutors-title" className="text-2xl font-semibold text-ink">
          {t("lingua.tutors.title")}
        </h2>
        <p className="mt-3 max-w-3xl leading-relaxed text-ink-2">{t("lingua.tutors.text")}</p>
        <p className="mt-2 max-w-3xl text-sm leading-relaxed text-muted">{t("lingua.tutors.owner")}</p>
        <p className="mt-4">
          <a href={TUTORING_URL} className="link inline-flex items-center gap-1 font-semibold">
            {t("lingua.tutors.link")} {external}
          </a>
        </p>
      </section>

      {/* The owner's other projects, some of them paid, under a blunt disclosure: on this page only (the footer links here), never in a lesson. */}
      <section id="same-owner" className="scroll-mt-20 border-t border-line" aria-labelledby="same-owner-title">
        <div className="container-page py-12 sm:py-14">
          <h2 id="same-owner-title" className="text-2xl font-semibold text-ink">
            {t("lingua.sameOwner.title")}
          </h2>
          <p className="mt-3 max-w-3xl leading-relaxed text-ink-2">{t("lingua.sameOwner.disclosure")}</p>
          <ul className="mt-6 grid gap-4 sm:grid-cols-3">
            {OWNER_PROJECTS.map((p) => (
              <li key={p.key} className="card p-5">
                <a href={p.url} lang="en" className="link inline-flex items-center gap-1 font-semibold">
                  {p.name} {external}
                </a>
                <p className="mt-2 leading-relaxed text-ink-2">{t(`lingua.sameOwner.${p.key}`)}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </>
  );
}
