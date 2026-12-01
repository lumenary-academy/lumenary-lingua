import type { LoadedCourse } from "@lumenary/core/course";
import { speakersOf } from "@/lib/speakers";

/**
 * Lumenary Lingua's language pairs: the language learned and the languages it is (or will be) taught
 * in, as BCP 47 tags; names are shown in the reader's language from CLDR. The planned pairs follow
 * the main site's divisions page; a pair is available once a course for it exists.
 */
export const PAIRS: { learn: string; via: string[] }[] = [
  { learn: "en", via: ["en"] },
  { learn: "en", via: ["es"] },
  { learn: "en", via: ["zh", "hi", "ar", "fr", "pt", "bn", "ru", "id", "sw"] },
  { learn: "fr", via: ["en", "ar"] },
  { learn: "es", via: ["en"] },
  { learn: "es", via: ["pt"] },
  { learn: "zh", via: ["en"] },
  { learn: "ar", via: ["en", "fr"] },
  { learn: "hi", via: ["en"] },
  { learn: "pt", via: ["en", "es"] },
  { learn: "de", via: ["en"] },
  { learn: "ja", via: ["en"] },
  { learn: "ru", via: ["en"] },
];

/** The course for a pair, if one is published: a course learning `learn` taught in `via`. */
export function courseFor(courses: LoadedCourse[], learn: string, via: string): LoadedCourse | undefined {
  const base = (tag: string | undefined) => tag?.toLowerCase().split("-")[0];
  return courses.find((c) => base(c.course.learn) === learn && base(c.course.locale) === via);
}

/** A pair of languages: the one learned, and the one it is taught in. */
export type Pair = { learn: string; via: string };

/**
 * The order in which pairs are built (the owner's rule of 1 December 2026: "What we build should
 * follow population"). A pair comes before another when its teaching language has more speakers,
 * since those are the people it serves; between pairs taught in one language, when the language it
 * teaches has more speakers; then by tags. The figures are Unicode CLDR's (src/lib/speakers.ts).
 */
export function byBuildOrder(a: Pair, b: Pair): number {
  const n = (tag: string) => speakersOf(tag) ?? -1;
  return n(b.via) - n(a.via) || n(b.learn) - n(a.learn) || a.via.localeCompare(b.via) || a.learn.localeCompare(b.learn);
}

/** The planned pairs that have no course yet, in the order they are to be built. */
export function buildQueue(courses: LoadedCourse[]): Pair[] {
  return PAIRS.flatMap((p) => p.via.map((via) => ({ learn: p.learn, via })))
    .filter((p) => !courseFor(courses, p.learn, p.via))
    .sort(byBuildOrder);
}

/**
 * Candidates only, not plans: the pairs among Lingua's languages (those of PAIRS and of every
 * course) that are neither planned nor published, nor taught in the language they teach, in the
 * order the rule would build them.
 */
export function candidatePairs(courses: LoadedCourse[]): Pair[] {
  const base = (tag: string) => tag.toLowerCase().split("-")[0]!;
  const languages = [...new Set([...PAIRS.flatMap((p) => [p.learn, ...p.via]), ...courses.flatMap((c) => [c.course.learn, c.course.locale].filter((t): t is string => !!t))].map(base))];
  const planned = new Set(PAIRS.flatMap((p) => p.via.map((via) => `${p.learn}/${via}`)));
  return languages
    .flatMap((learn) => languages.map((via) => ({ learn, via })))
    .filter((p) => p.learn !== p.via && !planned.has(`${p.learn}/${p.via}`) && !courseFor(courses, p.learn, p.via))
    .sort(byBuildOrder);
}
