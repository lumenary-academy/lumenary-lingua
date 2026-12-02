/**
 * One vocabulary per course. Every course has two sources of words:
 *
 * - its lessons: content/lingua/<course>/lessons/<slug>/vocab.json, read from the lessons' tables by
 *   scripts/vocab-extract.mjs (with content/lingua/<course>/vocab-overrides.json);
 * - the language's commonest words: content/core-words/<course>/, ranked by how often they are used, by
 *   scripts/core-words.py (with scripts/core-words-overrides.json).
 *
 * This script merges them into one list per level. Deterministic: no network, no AI, the same output for
 * the same files.
 *
 * - Two words are the same word when their progress keys are (`vocab:<course>/<word>`, the word in NFC). A
 *   word is listed once in a course.
 * - Its level is the earlier of its lesson's level (the first lesson that teaches it) and its frequency
 *   band's. A band that does not ship (too few meanings in the teaching language) does not count.
 * - Its meaning is the lesson's, when a lesson teaches it: the first lesson's, with a later lesson's after a
 *   semicolon when that is another sense ("a coin; a room"). A lesson whose wording differs keeps its own for its
 *   own round (`variants`). Otherwise the meaning is the core words'.
 * - Its regions and regional synonyms come from both. The core words' are kept only when their meaning and the lesson's
 *   share a part, since they belong to a sense: Wiktionary marks "la tía" (chick) as Spain's, not "la tía" (aunt).
 * - It names every lesson that teaches it.
 * - A level lists the words its own lessons teach, in lesson order, then the others, the most frequent
 *   first. Sets have 100 words; a last set of under 10 joins the one before.
 *
 * It writes content/vocabulary/<course>.json: each level's counts, sets, share of everyday text and the
 * SHA-256 of its words, so --check notices any change; and `moved`, the words whose level is not
 * the one their lesson or band alone would give (the achievements read old records with it). The words
 * themselves are not written twice: the site makes them at build time with `unifiedCourse`.
 *
 *   node scripts/vocab-build.mjs                        write every course's file, and print a summary
 *   node scripts/vocab-build.mjs <course> …             only these courses
 *   node scripts/vocab-build.mjs --check                exit 1 if any file is missing or out of date
 *   node scripts/vocab-build.mjs --show <course> <level>  print a level's words
 */
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { answerKey } from "./vocab-answers.mjs";
import { courseIds, readCourse, vocabPath } from "./vocab-extract.mjs";
import { overlaps, sameSense } from "./vocab-gloss.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const CORE = path.join(ROOT, "content/core-words");
export const VOCABULARY = path.join(ROOT, "content/vocabulary");

export const SET_SIZE = 100;
/** A last set smaller than this joins the one before it. */
export const MIN_TAIL = 10;

const readJson = (p) => JSON.parse(fs.readFileSync(p, "utf8"));
/** A word as its progress key names it (`vocabKey` in src/lib/vocab-round.ts). */
export const wordKey = (w) => w.normalize("NFC");

/** The words of a course's lessons, in lesson order: { slug, level, word, meaning, lang, reading?, roman?, region? }. */
export function lessonWords(id, course = readCourse(id)) {
  return course.levels.flatMap((level) =>
    level.lessons.flatMap((slug) => {
      const p = vocabPath(id, slug);
      return fs.existsSync(p) ? readJson(p).words.map((w) => ({ ...w, slug, level: level.id })) : [];
    }),
  );
}

/** A course's core words, the most frequent first: { level, w, m, p, n, r?, ro?, g?, y? }; and their index, or null. */
export function coreWords(id) {
  const p = path.join(CORE, id, "index.json");
  if (!fs.existsSync(p)) return { index: null, words: [] };
  const index = readJson(p);
  const words = index.levels
    .filter((l) => l.shipped)
    .flatMap((l) => l.sets.flatMap((s) => readJson(path.join(CORE, id, l.id, `${String(s.n).padStart(3, "0")}.json`)).words.map((w) => ({ ...w, level: l.id }))));
  return { index, words };
}

/** A level's sets: 100 words each, a last set of under 10 joining the one before. */
export function setSizes(count) {
  const sizes = [];
  for (let left = count; left > 0; left -= SET_SIZE) sizes.push(Math.min(left, SET_SIZE));
  if (sizes.length > 1 && sizes.at(-1) < MIN_TAIL) sizes.splice(-2, 2, SET_SIZE + sizes.at(-1));
  return sizes;
}

/** One word of a course, from its lessons' rows (in course order) and its core word, if any. */
function merge(rows, core, learn) {
  const first = rows[0];
  if (!first) {
    const { w, m, n, r, ro, g, y } = core;
    return { w, m, l: learn, r, ro, g, y, lessons: [], glosses: [m], core: { level: core.level, n } };
  }
  // the lessons' meanings: the first, and any later one that is another sense
  const senses = [];
  for (const r of rows) if (!senses.some((s) => overlaps(s.meaning, r.meaning))) senses.push(r);
  const m = senses.map((s) => s.meaning).join("; ");
  const regions = [...new Set(rows.map((r) => r.region).filter(Boolean))];
  const alike = core && rows.some((r) => sameSense(r.meaning, core.m));
  const g = senses.length === 1 ? (regions[0] ?? (alike ? core.g : undefined)) : regions.length === 1 && rows.every((r) => r.region) ? regions[0] : undefined;
  const variants = {};
  for (const r of rows) {
    const region = r.region ?? (senses.length === 1 ? g : undefined);
    if (answerKey(r.meaning) !== answerKey(m) || region !== g) variants[r.slug] = { m: r.meaning, ...(region ? { g: region } : {}) };
  }
  const reading = rows.find((r) => r.reading)?.reading ?? core?.r;
  const roman = rows.find((r) => r.roman)?.roman ?? core?.ro;
  return {
    w: first.word,
    m,
    l: first.lang,
    r: reading,
    ro: roman,
    g,
    y: alike ? core.y : undefined,
    lessons: [...new Set(rows.map((r) => r.slug))],
    glosses: [...new Set([...rows.map((r) => r.meaning), ...(core ? [core.m] : [])])],
    ...(Object.keys(variants).length ? { variants } : {}),
    ...(core ? { core: { level: core.level, n: core.n, ...(core.r && core.r !== reading ? { r: core.r } : {}), ...(core.ro && core.ro !== roman ? { ro: core.ro } : {}) } } : {}),
  };
}

/** A course's one vocabulary, level by level. */
export function unifiedCourse(id) {
  const course = readCourse(id);
  const order = course.levels.map((l) => l.id);
  const rank = (level) => order.indexOf(level);
  const { index, words: cores } = coreWords(id);

  const rows = new Map();
  for (const w of lessonWords(id, course)) rows.set(wordKey(w.word), [...(rows.get(wordKey(w.word)) ?? []), w]);
  const core = new Map();
  for (const w of cores) if (!core.has(wordKey(w.w))) core.set(wordKey(w.w), w);

  const taught = Object.fromEntries(order.map((l) => [l, []]));
  const others = Object.fromEntries(order.map((l) => [l, []]));
  const moved = {};
  const place = (key) => {
    const r = rows.get(key) ?? [];
    const c = core.get(key);
    const levels = [...r.map((x) => x.level), ...(c ? [c.level] : [])];
    const level = levels.reduce((a, b) => (rank(b) < rank(a) ? b : a));
    if (levels.some((l) => l !== level)) moved[key] = level;
    const word = { ...merge(r, c, course.learn), level };
    (r[0]?.level === level ? taught : others)[level].push(word);
  };
  for (const key of rows.keys()) place(key);
  for (const key of core.keys()) if (!rows.has(key)) place(key);

  let known = index?.credited ?? 0;
  const levels = course.levels.map((l) => {
    // the words of this level's lessons, as met; then the others (a later lesson's, or no lesson's), by frequency
    const words = [...taught[l.id], ...others[l.id].sort((a, b) => b.core.n - a.core.n)];
    for (const w of words) known += w.core?.n ?? 0;
    const shipped = index?.levels.find((x) => x.id === l.id)?.shipped ?? false;
    return { id: l.id, words, coverage: shipped ? Math.round((known / index.total) * 10000) / 10000 : null };
  });
  return { course: id, learn: course.learn, teach: course.locale, levels, moved: Object.fromEntries(Object.entries(moved).sort(([a], [b]) => (a < b ? -1 : 1))) };
}

/** A course's committed file. */
export function indexOf(unified) {
  const levels = unified.levels.map(({ id, words, coverage }) => {
    let at = 0;
    const sets = setSizes(words.length).map((count, i) => {
      const set = { n: i + 1, count, first: words[at].w, last: words[at + count - 1].w };
      at += count;
      return set;
    });
    const lessonCount = words.filter((w) => w.lessons.length).length;
    return { id, count: words.length, fromLessons: lessonCount, coverage, sha256: createHash("sha256").update(JSON.stringify(words)).digest("hex"), sets };
  });
  return { version: 1, course: unified.course, learn: unified.learn, teach: unified.teach, words: levels.reduce((n, l) => n + l.count, 0), levels, moved: unified.moved };
}

export const indexPath = (id) => path.join(VOCABULARY, `${id}.json`);
export const stringify = (index) => `${JSON.stringify(index, null, 1)}\n`;

/** The problems of the committed files: missing, out of date, or for no course. */
export function check(ids = courseIds()) {
  const errors = [];
  for (const id of ids) {
    const p = indexPath(id);
    if (!fs.existsSync(p) || fs.readFileSync(p, "utf8") !== stringify(indexOf(unifiedCourse(id)))) errors.push(`out of date: ${path.relative(ROOT, p)}`);
  }
  const all = courseIds();
  for (const f of fs.existsSync(VOCABULARY) ? fs.readdirSync(VOCABULARY) : []) if (f.endsWith(".json") && !all.includes(f.slice(0, -5))) errors.push(`no such course: content/vocabulary/${f}`);
  return errors;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const named = args.filter((a) => !a.startsWith("--"));
  if (args.includes("--show")) {
    const [id, level] = named;
    for (const w of unifiedCourse(id).levels.find((l) => l.id === level).words) console.log([w.w, w.m, w.lessons.join(",") || "-", w.core ? `${w.core.level}:${w.core.n}` : "-", w.g ?? "", (w.y ?? []).join("/")].join("\t"));
  } else if (args.includes("--check")) {
    const errors = check(named.length ? named : undefined);
    for (const e of errors) console.error(e);
    if (errors.length) {
      console.error("Run: node scripts/vocab-build.mjs");
      process.exit(1);
    }
  } else {
    fs.mkdirSync(VOCABULARY, { recursive: true });
    let written = 0;
    for (const id of named.length ? named : courseIds()) {
      const index = indexOf(unifiedCourse(id));
      const text = stringify(index);
      if (!fs.existsSync(indexPath(id)) || fs.readFileSync(indexPath(id), "utf8") !== text) {
        fs.writeFileSync(indexPath(id), text);
        written++;
      }
      console.log(`${id.padEnd(11)} ${String(index.words).padStart(6)} words  ${index.levels.map((l) => `${l.id} ${l.count}`).join("  ")}  | moved ${Object.keys(index.moved).length}`);
    }
    console.log(`${written} file(s) written`);
  }
}
