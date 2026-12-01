import data from "@/lib/speakers.json";

/**
 * The one order every list of languages on the site follows, in every locale alike: by total
 * speakers, most first (the owner's rule of 1 December 2026). That is the picker's two menus, the
 * courses page's groups and filters, and the pairs matrix's rows and columns. The figures are Unicode
 * CLDR's (src/lib/speakers.json, written by scripts/speakers.mjs from the pinned `cldr-core`); the
 * site never shows them, and never calls the order a ranking. Ties go by tag; a language with no
 * figure would come last, and tests/speakers.test.ts fails until it has one.
 */
const SPEAKERS: ReadonlyMap<string, number> = new Map(data.languages.flatMap((l) => (typeof l.speakers === "number" ? [[l.tag, l.speakers] as const] : [])));

/** A language's speakers, by its base language ("zh-Hans" is "zh"), if CLDR has a figure. */
export const speakersOf = (tag: string): number | undefined => SPEAKERS.get(tag.toLowerCase().split("-")[0]!);

/** Compares two languages: the one with more speakers first, then by tag. */
export const bySpeakers = (a: string, b: string) => (speakersOf(b) ?? -1) - (speakersOf(a) ?? -1) || a.localeCompare(b);

/** A copy of `items` in that order, each item's language given by `tag` (the item itself by default). */
export function orderBySpeakers<T>(items: readonly T[], tag: (item: T) => string = String): T[] {
  // Array.prototype.sort is stable: items of one language (two courses of a pair) keep their order.
  return [...items].sort((x, y) => bySpeakers(tag(x), tag(y)));
}
