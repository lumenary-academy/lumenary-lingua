/** Types for scripts/vocab-gloss.mjs (comparing two meanings of a word). */
export function glossParts(meaning: string): string[];
export function sameSense(a: string, b: string): boolean;
export function overlaps(a: string, b: string): boolean;
