import Link from "next/link";
import { Check, Clock } from "lucide-react";
import { cellKey, type CourseFilter, type MatrixCourse, type PairsMatrixData } from "@/lib/picker";

export interface MatrixLabels {
  /** The table's name: its caption and the scrolling region's label. */
  title: string;
  /** The header over the rows ("Language you learn") and over the columns ("Taught in"). */
  learn: string;
  via: string;
  available: string;
  coming: string;
  none: string;
}

/** A cell's link to a course: "Available", with the course's title for a screen reader, or the title itself. */
function CourseLink({ course, label }: { course: MatrixCourse; label?: string }) {
  return (
    <Link href={course.href} title={course.title} className="link inline-flex items-center gap-1 whitespace-nowrap font-semibold">
      <Check size={14} aria-hidden="true" />
      {label ? (
        <>
          {label}
          <span className="sr-only" lang={course.lang} dir={course.dir}>
            {` (${course.title})`}
          </span>
        </>
      ) : (
        <span lang={course.lang} dir={course.dir}>
          {course.title}
        </span>
      )}
    </Link>
  );
}

const head = "border-b border-line px-3 py-2 text-start text-xs font-bold uppercase tracking-[0.12em] text-gold-ink";
/** The first column stays in view while the table scrolls sideways, on either side in a right-to-left page. */
const sticky = "sticky start-0 z-10 border-e border-line bg-card";

/**
 * Every language pair as a table: a row for each language to learn, a column for each language it is
 * taught in, in the order the picker and the courses page's filters use. A pair with a course links it
 * and says "Available"; a planned pair says "Coming", with no link; any other cell is a dash that
 * reads "Not offered". It needs no JavaScript: the about page renders it as it is, and the courses
 * page's matrix view passes `filter` to keep the rows and columns its filters choose. On a phone the
 * table scrolls sideways inside its own region, never the page.
 */
export function PairsMatrix({ matrix, labels, filter }: { matrix: PairsMatrixData; labels: MatrixLabels; filter?: CourseFilter }) {
  const rows = matrix.learn.filter((l) => !filter?.learn || l.value === filter.learn);
  const cols = matrix.via.filter((v) => !filter?.via || v.value === filter.via);
  return (
    <div role="region" tabIndex={0} aria-label={labels.title} className="relative overflow-x-auto rounded-2xl border border-line bg-card">
      <table className="w-full border-separate border-spacing-0 text-sm [&_tbody_tr:last-child>*]:border-b-0">
        <caption className="sr-only">{labels.title}</caption>
        <thead>
          <tr>
            <td className={`${sticky} border-b`} />
            <th scope="colgroup" colSpan={cols.length} className={head}>
              {labels.via}
            </th>
          </tr>
          <tr>
            <th scope="col" className={`${sticky} ${head}`}>
              {labels.learn}
            </th>
            {cols.map((v) => (
              <th key={v.value} scope="col" className="whitespace-nowrap border-b border-line px-3 py-2 text-start font-semibold text-ink">
                {v.name}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((l) => (
            <tr key={l.value} data-learn={l.value}>
              <th scope="row" className={`${sticky} whitespace-nowrap border-b px-3 py-2 text-start font-semibold text-ink`}>
                {l.name}
              </th>
              {cols.map((v) => {
                const cell = matrix.cells[cellKey(l.value, v.value)];
                return (
                  <td key={v.value} data-via={v.value} className="border-b border-line px-3 py-2 align-top">
                    {!cell ? (
                      <>
                        <span aria-hidden="true" className="text-muted">
                          —
                        </span>
                        <span className="sr-only">{labels.none}</span>
                      </>
                    ) : cell.length === 0 ? (
                      <span className="inline-flex items-center gap-1 whitespace-nowrap text-muted">
                        <Clock size={14} aria-hidden="true" />
                        {labels.coming}
                      </span>
                    ) : cell.length === 1 ? (
                      <CourseLink course={cell[0]!} label={labels.available} />
                    ) : (
                      // Two courses of one pair are told apart by their titles.
                      <ul className="flex flex-col gap-1">
                        {cell.map((c) => (
                          <li key={c.href}>
                            <CourseLink course={c} />
                          </li>
                        ))}
                      </ul>
                    )}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
