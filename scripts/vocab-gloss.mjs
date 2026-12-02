/**
 * Comparing two meanings ("glosses") of a word, for the one vocabulary (scripts/vocab-build.mjs) and for
 * Read's choices (src/lib/vocab-round.ts). Pure, with no imports: the browser uses it too.
 */

/**
 * A meaning's parts, as compared: "to get, receive (a letter)" has "get" and "receive". Notes in brackets,
 * a leading "to", "a" or "the", case and spacing do not count.
 */
export function glossParts(meaning) {
  return meaning
    .normalize("NFC")
    .replace(/\([^()]*\)|（[^（）]*）/gu, " ")
    .split(/[;,/·|、，；،؛]/u)
    .map((p) =>
      p
        .toLocaleLowerCase()
        .replace(/[.!?。．！？…*"“”«»]+/gu, " ")
        .replace(/\s+/gu, " ")
        .trim()
        .replace(/^(?:(?:to|the|a|an) )+(?=\S)/u, ""),
    )
    .filter(Boolean);
}

/** Whether two meanings share a part ("cool, nice" and "cool, awesome"; "school bag" and "schoolbag"). */
export function sameSense(a, b) {
  const compact = (m) => glossParts(m).map((p) => p.replace(/ /gu, ""));
  const x = new Set(compact(a));
  return compact(b).some((p) => x.has(p));
}

/** Whether two meanings share a part, or a part of one is in a part of the other ("table" and "on the table"). */
export function overlaps(a, b) {
  if (sameSense(a, b)) return true;
  const within = (p, q) => ` ${q} `.includes(` ${p} `);
  const x = glossParts(a);
  return glossParts(b).some((q) => x.some((p) => within(p, q) || within(q, p)));
}
