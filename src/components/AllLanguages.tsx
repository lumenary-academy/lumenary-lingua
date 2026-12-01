import { Clock } from "lucide-react";
import type { LanguageStatus, WorldLanguage } from "@/lib/languages";

export interface AllLanguagesLabels {
  title: string;
  lead: string;
  language: string;
  learn: string;
  via: string;
  available: string;
  coming: string;
  pending: string;
}

/**
 * The courses page's "All languages" view: the world's most spoken languages (src/lib/languages.ts), in
 * the order of their speakers, which are never shown. Each row gives the language's name in the
 * reader's language and its own name ("Bengali · বাংলা"), then whether it can be learned here and
 * whether courses are taught in it, always in words: "Available" links the courses page filtered to
 * it (`?learn=bn`, `?via=bn`), "Coming" is a planned pair, "Pending" neither yet. It is a plain table
 * of three columns that wraps rather than scrolls, so it fits a 360-pixel screen, reads the same right
 * to left, and needs no JavaScript.
 */
export function AllLanguages({ languages, labels, link }: { languages: WorldLanguage[]; labels: AllLanguagesLabels; link: (which: "learn" | "via", tag: string) => string }) {
  const status = (s: LanguageStatus, which: "learn" | "via", l: WorldLanguage) =>
    s === "available" ? (
      <a href={link(which, l.tag)} className="link font-semibold">
        {labels.available}
        <span className="sr-only">
          {" "}
          ({which === "learn" ? labels.learn : labels.via}: {l.name})
        </span>
      </a>
    ) : s === "coming" ? (
      <span className="inline-flex items-center gap-1 text-ink-2">
        <Clock size={14} aria-hidden="true" className="shrink-0" />
        {labels.coming}
      </span>
    ) : (
      <span className="text-muted">{labels.pending}</span>
    );
  return (
    <section aria-labelledby="all-languages-title">
      <h2 id="all-languages-title" className="text-2xl font-semibold text-ink sm:text-3xl">
        {labels.title}
      </h2>
      <p className="mt-3 max-w-3xl leading-relaxed text-ink-2">{labels.lead}</p>
      <div className="mt-6 rounded-2xl border border-line bg-card">
        <table className="w-full table-fixed border-separate border-spacing-0 text-sm [overflow-wrap:anywhere] [&_tbody_tr:last-child>*]:border-b-0">
          <caption className="sr-only">{labels.title}</caption>
          <colgroup>
            <col className="w-[46%]" />
            <col />
            <col />
          </colgroup>
          <thead>
            <tr>
              {[labels.language, labels.learn, labels.via].map((h) => (
                <th key={h} scope="col" className="border-b border-line px-2 py-2 text-start align-bottom font-semibold text-ink sm:px-3">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {languages.map((l) => (
              <tr key={l.tag} data-language={l.tag} data-learn-status={l.learn} data-via-status={l.via}>
                <th scope="row" className="border-b border-line px-2 py-2 text-start align-top font-semibold text-ink sm:px-3">
                  {l.name}
                  {l.endonym && (
                    <>
                      <span aria-hidden="true" className="text-muted">
                        {" · "}
                      </span>
                      <span lang={l.tag} dir="auto" className="font-normal text-ink-2">
                        {l.endonym}
                      </span>
                    </>
                  )}
                </th>
                <td className="border-b border-line px-2 py-2 align-top sm:px-3">{status(l.learn, "learn", l)}</td>
                <td className="border-b border-line px-2 py-2 align-top sm:px-3">{status(l.via, "via", l)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
