"use client";

import { useEffect, useId, useState, type ReactNode } from "react";
import { ChevronDown, Clock, Globe, Languages, List, RotateCcw, Table2 } from "lucide-react";
import { COURSES_FILTER_ID, COURSES_LANGUAGES_ID, COURSES_MATRIX_ID, COURSES_VIEWS, NO_FILTER, coursesQuery, fill, filterCount, filterFromQuery, matchesFilter, viewFromQuery, type CourseFilter, type CoursesView, type PairEntry, type PairsMatrixData } from "@/lib/picker";
import { PairsMatrix, type MatrixLabels } from "@/components/PairsMatrix";

/** A language to learn on the courses page, with its courses (each card rendered by the page) and its planned pairs. */
export interface BrowserGroup {
  learn: string;
  /** The language's name in the reader's language. */
  name: string;
  /** In the page's order; a course has its `card`, a planned pair its `coming` line ("Taught in Bengali · Pending"). */
  entries: { via: string; key: string; card?: ReactNode; coming?: string }[];
}

/**
 * The courses page's list, and its two filters: "Language you learn" and "Taught in", each "All
 * languages" or one language, every option with the number of courses it would show; and a switch
 * between the list (the default), the pairs matrix (src/components/PairsMatrix.tsx), which keeps
 * the rows and columns the filters choose, and "All languages", the world's 100 most spoken
 * (src/components/AllLanguages.tsx, rendered by the page; the filters do not apply to it, so they are
 * hidden there). The page renders every course and planned pair when the site is built, the list,
 * the matrix and all languages, which is what a browser without JavaScript shows (the page hides the
 * filters and the switch then); here both follow the filters, which start from the
 * address (`?learn=pt&via=es&view=matrix`) and write each choice back to it. The choices come from the
 * courses and the planned pairs (src/lib/picker.ts), so a new course needs no edit here.
 */
export function CoursesBrowser({
  groups,
  names,
  menus,
  matrix,
  labels,
  matrixLabels,
  note,
  languages,
  initial = NO_FILTER,
  initialView = "list",
}: {
  groups: BrowserGroup[];
  /** Every language's name in the reader's language, by base language. */
  names: Record<string, string>;
  /** Each menu's languages, by number of speakers (src/lib/speakers.ts), as the picker lists them. */
  menus: Record<keyof CourseFilter, string[]>;
  /** Every pair, as the matrix view shows it. */
  matrix: PairsMatrixData;
  /** The page's strings; `option`, `comingOption`, `count` and `planned` keep their {placeholders}. */
  labels: {
    title: string;
    learn: string;
    via: string;
    all: string;
    option: string;
    comingOption: string;
    count: string;
    planned: string;
    reset: string;
    none: string;
    view: string;
    list: string;
    matrix: string;
    languages: string;
  };
  matrixLabels: MatrixLabels;
  /** The line saying the languages are listed by number of speakers, and why (src/components/OrderNote.tsx): under the filters, over the list and the matrix. */
  note?: ReactNode;
  /** The "All languages" view, as the page renders it. */
  languages?: ReactNode;
  /** The filters and the view the page starts with, before the address is read: none, and the list. */
  initial?: CourseFilter;
  initialView?: CoursesView;
}) {
  const id = useId();
  const [filter, setFilter] = useState(initial);
  const [view, setView] = useState(initialView);
  const entries: PairEntry[] = groups.flatMap((g) => g.entries.map((e) => ({ learn: g.learn, via: e.via, ...(e.card ? { course: e.key } : {}) })));
  const total = entries.filter((e) => e.course).length;

  // The address may ask for a filter (a shared link, or the back button to a filtered list): read it once the page runs.
  useEffect(() => {
    const asked = filterFromQuery(window.location.search, entries);
    if (asked.learn || asked.via) setFilter(asked);
    setView(viewFromQuery(window.location.search));
    // Once: the entries are the page's, fixed when the site is built.
  }, []);

  const remember = (f: CourseFilter, v: CoursesView) => window.history.replaceState(null, "", `${window.location.pathname}${coursesQuery(f, v)}${window.location.hash}`);
  const choose = (next: CourseFilter) => {
    setFilter(next);
    remember(next, view);
  };
  const show = (next: CoursesView) => {
    setView(next);
    remember(filter, next);
  };

  const menu = (which: keyof CourseFilter) => {
    const label = (name: string, value: string) => {
      const { courses, coming } = filterCount(entries, which, value, filter);
      // A language with no course here but a planned pair says it is coming; one with neither cannot be chosen.
      if (courses === 0 && coming > 0) return { text: fill(labels.comingOption, { language: name }), empty: false };
      return { text: fill(labels.option, { language: name, n: courses }), empty: courses === 0 };
    };
    const all = label(labels.all, "");
    return (
      <div className="min-w-[min(100%,14rem)] flex-1">
        <label htmlFor={`${id}-${which}`} className="block text-sm font-semibold text-ink-2">
          {which === "learn" ? labels.learn : labels.via}
        </label>
        <span className="relative mt-1.5 block">
          <select
            id={`${id}-${which}`}
            name={which}
            value={filter[which]}
            onChange={(e) => choose({ ...filter, [which]: e.target.value })}
            className="w-full cursor-pointer appearance-none truncate rounded-xl border-[1.5px] border-line-2 bg-card py-2 ps-3 pe-9 font-semibold text-ink hover:border-sky focus-visible:border-sky"
          >
            <option value="">{all.text}</option>
            {menus[which].map((value) => {
              const { text, empty } = label(names[value] ?? value, value);
              return (
                <option key={value} value={value} disabled={empty && filter[which] !== value}>
                  {text}
                </option>
              );
            })}
          </select>
          <ChevronDown size={18} className="pointer-events-none absolute end-3 top-1/2 -translate-y-1/2 text-ink-2" aria-hidden="true" />
        </span>
      </div>
    );
  };

  const shown = groups.map((g) => ({ ...g, entries: g.entries.filter((e) => matchesFilter({ learn: g.learn, via: e.via }, filter)) })).filter((g) => g.entries.length > 0);
  const courses = shown.reduce((n, g) => n + g.entries.filter((e) => e.card).length, 0);
  const coming = shown.reduce((n, g) => n + g.entries.filter((e) => !e.card).length, 0);

  return (
    <>
      <div id={COURSES_FILTER_ID} className="card mb-4 p-5 sm:p-6">
        <form role="search" aria-label={labels.title} onSubmit={(e) => e.preventDefault()} hidden={view === "languages"} className="flex flex-wrap items-end gap-4">
          {menu("learn")}
          {menu("via")}
          <button type="button" onClick={() => choose(NO_FILTER)} className="btn btn-ghost">
            <RotateCcw size={16} aria-hidden="true" />
            {labels.reset}
          </button>
        </form>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <p role="status" aria-live="polite" className={`text-sm font-semibold text-ink-2${view === "languages" ? " invisible" : ""}`}>
            {fill(labels.count, { n: courses, total })}
            {coming > 0 && ` · ${fill(labels.planned, { n: coming })}`}
          </p>
          <div role="group" aria-label={labels.view} className="inline-flex max-w-full flex-wrap gap-1 rounded-[1.375rem] border border-line-2 p-1">
            {COURSES_VIEWS.map((v) => (
              <button key={v} type="button" aria-pressed={view === v} onClick={() => show(v)} className={`btn btn-sm ${view === v ? "btn-primary" : "text-ink-2 hover:bg-paper-2"}`}>
                {v === "list" ? <List size={16} aria-hidden="true" /> : v === "matrix" ? <Table2 size={16} aria-hidden="true" /> : <Globe size={16} aria-hidden="true" />}
                {labels[v]}
              </button>
            ))}
          </div>
        </div>
      </div>
      <div className="mb-10">{note}</div>
      {shown.length === 0 && view !== "languages" && <p className="py-6 leading-relaxed text-ink-2">{labels.none}</p>}
      <div hidden={view !== "list"}>
        {shown.map(({ learn, name, entries }) => {
          const open = entries.filter((e) => e.card);
          const planned = entries.filter((e) => !e.card);
          return (
            <section key={learn} id={`learn-${learn}`} className="scroll-mt-20 border-b border-line py-10 first:pt-0 last:border-b-0" aria-labelledby={`learn-${learn}-title`}>
              <h2 id={`learn-${learn}-title`} className="flex items-center gap-3 text-2xl font-semibold text-ink sm:text-3xl">
                <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-paper-2 text-ink">
                  <Languages size={20} aria-hidden="true" />
                </span>
                {name}
              </h2>
              {open.length > 0 && (
                <ul className="mt-6 grid gap-5 md:grid-cols-2">
                  {open.map((e) => (
                    <li key={e.key} data-learn={learn} data-via={e.via} className="min-w-0">
                      {e.card}
                    </li>
                  ))}
                </ul>
              )}
              {planned.length > 0 && (
                <ul className="mt-5 flex flex-wrap gap-2 text-sm">
                  {planned.map((e) => (
                    <li key={e.key} data-learn={learn} data-via={e.via} className="chip">
                      <Clock size={14} aria-hidden="true" />
                      {e.coming}
                    </li>
                  ))}
                </ul>
              )}
            </section>
          );
        })}
      </div>
      {/* Without JavaScript the page shows it after the list: its <noscript> style overrides the class, which the hidden attribute's !important rule would not let it do. */}
      <div id={COURSES_MATRIX_ID} className={view === "matrix" ? undefined : "hidden"}>
        <h2 className="mb-6 text-2xl font-semibold text-ink sm:text-3xl">{matrixLabels.title}</h2>
        <PairsMatrix matrix={matrix} labels={matrixLabels} filter={filter} />
      </div>
      {/* The same for the world's languages, after the matrix. */}
      {languages && (
        <div id={COURSES_LANGUAGES_ID} className={view === "languages" ? undefined : "hidden"}>
          {languages}
        </div>
      )}
    </>
  );
}
