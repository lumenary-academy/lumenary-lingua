import { sameSense } from "../../scripts/vocab-gloss.mjs";

/**
 * Vocabulary practice in the browser, the pure part (no React, no storage): the words of a set or a
 * lesson as the page loads them, how a round is chosen, Read's four meanings, Write's accepted answers, and the
 * learner's record of each word in their optional progress.
 */

/** One word, as /vocabulary/<course>/words/<level>-<set>.json and /vocabulary/<course>/lessons.json list it. */
export interface LevelWord {
  /** The word or phrase. */
  w: string;
  /** Its meaning, in the language the course is taught in. */
  m: string;
  /** Its language tag (es, pt-BR, zh-CN …), for reading it aloud and for the `lang` attribute. */
  l: string;
  /** Its reading in kana (Japanese). */
  r?: string;
  /** Its romanisation: pinyin, romaji, a transliteration. */
  ro?: string;
  /** The region it belongs to, when the lesson gives a form for each (BR, PT, GB, US, TW …). */
  g?: string;
  /** The lessons that teach it (their slugs), if any. */
  s: string[];
  /** Its level, in the course's lesson words (lessons.json): a lesson's word can be of an earlier level than the lesson. */
  v?: string;
  /** In lessons.json: the meaning (and region) a lesson gives it, where that is not `m`. */
  lm?: Record<string, { m: string; g?: string }>;
  /** Other ways Write accepts it: its own widened forms and every word of the course with the same meaning. */
  a?: string[];
  /** The word as its progress record names it, when that is not `w`: a place or a person's name, "place:Alemania". */
  k?: string;
  /** How many people have it, in the official list it comes from (a person's name). */
  n?: number;
}

/** One set of a level (or of names and places). */
export interface VocabSetFile {
  version: 1;
  course: string;
  learn: string;
  level: string;
  set: number;
  words: LevelWord[];
}
/** Every word the course's lessons teach. */
export interface LessonWordsFile {
  version: 1;
  course: string;
  learn: string;
  words: LevelWord[];
}

/** A lesson's words out of the course's lesson words, each with the meaning that lesson gives it. */
export function wordsOfLesson(words: readonly LevelWord[], slug: string): LevelWord[] {
  return words
    .filter((w) => w.s.includes(slug))
    .map((w) => {
      const own = w.lm?.[slug];
      if (!own) return w;
      const { g: _g, ...rest } = w;
      return { ...rest, m: own.m, ...(own.g ? { g: own.g } : {}) };
    });
}

export type Mode = "read" | "write";

/** How many words a round asks. */
export const ROUND_SIZE = 10;

/**
 * Where a word's practice is kept in the learner's progress: `vocab:<course>/<word>`. Exercise ids are
 * kebab-case (letters, digits and hyphens), so no key with a colon can ever be one; and these keys live in
 * a map of their own (`vocab`), never in `exercises` (tests/vocab.test.ts).
 */
export const VOCAB_PREFIX = "vocab:";
export const vocabKey = (course: string, word: string) => `${VOCAB_PREFIX}${course}/${word.normalize("NFC")}`;
/**
 * Where a word's Read practice is kept, in the same `vocab` map: `vocab-read:<course>/<word>`. It never
 * starts with `vocab:`, so Read never changes what Write records, ranks or counts.
 */
export const READ_PREFIX = "vocab-read:";
export const readKey = (course: string, word: string) => `${READ_PREFIX}${course}/${word.normalize("NFC")}`;

/**
 * Names and places are kept under their own prefix in the same keys (`vocab:<course>/place:Alemania`,
 * `vocab-read:<course>/name:José`), so they never collide with a word, and count for no achievement.
 */
export const NAME_PLACE = /^(place|name):/;

/** A record's course and word, from its key (`vocab:` or `vocab-read:`); null for any other key. */
export function parseVocabKey(key: string): { mode: Mode; course: string; word: string } | null {
  const mode: Mode | null = key.startsWith(VOCAB_PREFIX) ? "write" : key.startsWith(READ_PREFIX) ? "read" : null;
  if (!mode) return null;
  const rest = key.slice((mode === "write" ? VOCAB_PREFIX : READ_PREFIX).length);
  const slash = rest.indexOf("/");
  return slash > 0 ? { mode, course: rest.slice(0, slash), word: rest.slice(slash + 1) } : null;
}

/**
 * One word's record: how often it was answered right, and tried, and whether the last try missed; and
 * `in`, the level it was answered right in (recorded since the vocabulary achievements; older records have none,
 * and count for no level). Until the lesson words and the core words became one list, `in` named the lesson's
 * level or `core-<band>`, and could name several: `levelOfRecord` (src/lib/achievements.ts) reads those.
 */
export interface VocabRecord {
  right: number;
  tries: number;
  missed: boolean;
  updatedAt: string;
  in?: string[];
}
export type VocabRecords = Record<string, VocabRecord>;

/** The records after one checked answer (pure); a right one adds the level it was practised in to `in`. */
export function withVocabAttempt(records: VocabRecords | undefined, key: string, right: boolean, now: string, level?: string): VocabRecords {
  const prev = records?.[key] ?? { right: 0, tries: 0, missed: false, updatedAt: "" };
  const levels = new Set(prev.in ?? []);
  if (right && level) levels.add(level);
  const next: VocabRecord = { right: prev.right + (right ? 1 : 0), tries: prev.tries + 1, missed: !right, updatedAt: now };
  if (levels.size > 0) next.in = [...levels];
  return { ...records, [key]: next };
}

/** A meaning as compared: case, spacing and a final full stop aside. */
export const meaningKey = (m: string) =>
  m
    .normalize("NFC")
    .trim()
    .replace(/[.!?。．！？…]+$/u, "")
    .replace(/\s+/g, " ")
    .toLocaleLowerCase();

/** A seeded random number generator (mulberry32), for tests; the page uses Math.random. */
export function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function shuffle<T>(xs: readonly T[], random: () => number): T[] {
  const out = [...xs];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}

/**
 * The words of a round, at most `size`. Words the learner missed (in this visit, or last time in their
 * saved progress) come first, then words never written right, then the rest, the least practised
 * first; each group shuffled. Write never asks one meaning twice in a round, and Read never one word.
 */
export function pickRound(pool: readonly LevelWord[], opts: { mode: Mode; course: string; size?: number; missed?: ReadonlySet<string>; records?: VocabRecords; random?: () => number }): LevelWord[] {
  const { mode, course, size = ROUND_SIZE, missed = new Set(), records = {}, random = Math.random } = opts;
  const rank = (w: LevelWord) => {
    const key = vocabKey(course, w.k ?? w.w);
    const rec = records[key];
    if (missed.has(key) || rec?.missed) return 0;
    if (!rec || rec.right === 0) return 1;
    return 2 + rec.right;
  };
  const ordered = shuffle(pool, random)
    .map((w, i) => ({ w, i, r: rank(w) }))
    .sort((x, y) => x.r - y.r || x.i - y.i)
    .map((x) => x.w);
  const seen = new Set<string>();
  const out: LevelWord[] = [];
  for (const w of ordered) {
    const k = mode === "write" ? meaningKey(w.m) : w.w;
    if (seen.has(k)) continue;
    seen.add(k);
    out.push(w);
    if (out.length >= size) break;
  }
  return out;
}

/**
 * Read's choices for a word: its meaning and three others from the same set (or the same level's lessons), in random
 * order. None of the others is the same meaning (or another meaning of the same word), and no two are alike. One
 * that shares a part with the answer ("to speak" and "to speak, to talk") is offered only when there are too few
 * others. Fewer than four when there are too few distinct meanings.
 */
export function readChoices(word: LevelWord, pool: readonly LevelWord[], random: () => number = Math.random): string[] {
  const meanings = (x: LevelWord) => [x.m, ...Object.values(x.lm ?? {}).map((v) => v.m)];
  const own = [word, ...pool.filter((x) => x.w === word.w)].flatMap(meanings);
  const taken = new Set(own.map(meaningKey));
  const others: string[] = [];
  const near: string[] = [];
  for (const x of shuffle(pool, random)) {
    const k = meaningKey(x.m);
    if (taken.has(k)) continue;
    taken.add(k);
    if (own.some((m) => sameSense(m, x.m))) near.push(x.m);
    else others.push(x.m);
    if (others.length === 3) break;
  }
  return shuffle([word.m, ...[...others, ...near].slice(0, 3)], random);
}

/** Everything Write accepts for a word: the word, and its other forms. */
export const writeAnswers = (word: LevelWord) => [word.w, ...(word.a ?? [])];

/** A round's next queue after a miss: the word comes back once, three words later (or at the end). */
export function requeue<T>(queue: readonly T[], at: number, item: T, again: ReadonlySet<T>): T[] {
  if (again.has(item)) return [...queue];
  const out = [...queue];
  out.splice(Math.min(out.length, at + 4), 0, item);
  return out;
}
