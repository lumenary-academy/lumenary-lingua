import Link from "next/link";

/** The id of the about page's section on why languages are listed by number of speakers, which every OrderNote links. */
export const LANGUAGE_ORDER_ID = "language-order";

/**
 * The one quiet line under every list of languages (the picker, the courses page's filters and list,
 * the pairs matrix): "Languages are listed by number of speakers (Unicode CLDR). Why?", the question
 * linking the about page's section that says why (`href`: /<locale>/about/#language-order).
 */
export function OrderNote({ note, why, href, className = "" }: { note: string; why: string; href: string; className?: string }) {
  return (
    <p className={`text-sm leading-relaxed text-muted ${className}`}>
      {note}{" "}
      <Link href={href} className="link">
        {why}
      </Link>
    </p>
  );
}
