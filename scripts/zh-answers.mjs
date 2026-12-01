/**
 * Typed answers in Chinese (the Chinese course, content/lingua/chinese): every accepted answer of a
 * `text` exercise whose `lang` is Chinese is widened to the ways a learner may fairly type it.
 *
 * - Characters: as written, and with an ASCII comma (with or without a space) for a full-width ，.
 *   @lumenary/core (0.3.1 and later) already ignores a final 。？！ or . ? !, so answers are stored
 *   without one.
 * - Pinyin with tone marks, as written (words joined: nǐ hǎo, xīngqīyī), one syllable at a time
 *   (xīng qī yī), and, for short answers, all run together (nǐhǎo).
 * - Pinyin with tone numbers, the same three ways (ni3 hao3, xing1 qi1 yi1, ni3hao3), with the
 *   neutral tone written as 5 or left bare (xie4xie5, xie4xie), and ü typed as v (nv3) or ü (nü3).
 *
 * Pinyin typed without its tone marks is already caught by the core, which tells the learner that
 * only the accents (here, the tone marks) differ. The `match` of each piece of targeted feedback is
 * widened the same way, one entry per variant. The expansion is idempotent: running it on its own
 * output changes nothing, which tests/chinese-answers.test.ts checks.
 *
 *   node scripts/zh-answers.mjs            rewrite the course's exercises.json files
 *   node scripts/zh-answers.mjs --check    exit 1 if any file is not expanded
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const TONED = {
  ā: ["a", 1], á: ["a", 2], ǎ: ["a", 3], à: ["a", 4],
  ē: ["e", 1], é: ["e", 2], ě: ["e", 3], è: ["e", 4],
  ī: ["i", 1], í: ["i", 2], ǐ: ["i", 3], ì: ["i", 4],
  ō: ["o", 1], ó: ["o", 2], ǒ: ["o", 3], ò: ["o", 4],
  ū: ["u", 1], ú: ["u", 2], ǔ: ["u", 3], ù: ["u", 4],
  ǖ: ["ü", 1], ǘ: ["ü", 2], ǚ: ["ü", 3], ǜ: ["ü", 4],
};

const INITIALS = ["b", "p", "m", "f", "d", "t", "n", "l", "g", "k", "h", "j", "q", "x", "zh", "ch", "sh", "r", "z", "c", "s", "y", "w"];
const FINALS = ["a", "o", "e", "i", "u", "ü", "ai", "ei", "ao", "ou", "an", "en", "ang", "eng", "ong", "er", "ia", "ie", "iao", "iu", "ian", "in", "iang", "ing", "iong", "ua", "uo", "uai", "ui", "uan", "un", "uang", "ueng", "ue", "üe", "üan", "ün"];
/** Syllables, toneless: every initial with every final (a superset of real Mandarin, which is harmless
 * for splitting real pinyin), plus the finals that stand alone (a, ai, an, e, er, o, ou …). A
 * syllable that starts with a, o or e begins a word or follows an apostrophe (Xī'ān). */
const SYLLABLES = new Set([...INITIALS.flatMap((i) => FINALS.map((f) => i + f)), ...FINALS.filter((f) => /^[aoe]/.test(f))]);
const MAX = Math.max(...[...SYLLABLES].map((s) => s.length));

const HAN = /\p{Script=Han}/u;
const base = (ch) => (TONED[ch] ? TONED[ch][0] : ch);
const plain = (s) => [...s].map(base).join("");

/** A pinyin word (no spaces, no apostrophes) split into syllables, keeping its tone marks; null if it isn't pinyin. */
function syllables(word) {
  const chars = [...word];
  const toneless = chars.map(base).join("");
  const memo = new Map();
  const go = (at, first) => {
    if (at === chars.length) return [];
    const key = `${at}:${first}`;
    if (memo.has(key)) return memo.get(key);
    let found = null;
    for (let len = Math.min(MAX + 1, chars.length - at); len >= 1 && !found; len--) {
      const piece = toneless.slice(at, at + len);
      const marks = chars.slice(at, at + len).filter((c) => TONED[c]).length;
      if (marks > 1) continue;
      const erhua = piece.length > 1 && piece.endsWith("r") && SYLLABLES.has(piece.slice(0, -1)) && at + len === chars.length;
      if (!SYLLABLES.has(piece) && !erhua) continue;
      if (!first && /^[aoe]/.test(piece)) continue;
      const rest = go(at + len, false);
      if (rest) found = [chars.slice(at, at + len).join(""), ...rest];
    }
    memo.set(key, found);
    return found;
  };
  return go(0, true);
}

/** A syllable with a tone number ("hǎo" → "hao3"); the neutral tone is `neutral` ("" or "5"); ü as `u` ("ü" or "v"). */
function numbered(syl, neutral, u) {
  let tone = null;
  let out = "";
  for (const ch of syl) {
    if (TONED[ch]) {
      tone = TONED[ch][1];
      out += TONED[ch][0];
    } else out += ch;
  }
  out = out.replace(/ü/g, u);
  const digit = tone === null ? neutral : String(tone);
  // Erhua: the tone goes after the syllable, before or after the r (dian3r, dianr3).
  if (out.length > 1 && out.endsWith("r") && !SYLLABLES.has(out.replace(/v/g, "ü")) && digit) return [out.slice(0, -1) + digit + "r", out + digit];
  return [out + digit];
}

/** Every combination of one choice from each list. */
const product = (lists) => lists.reduce((acc, list) => acc.flatMap((a) => list.map((b) => [...a, b])), [[]]);

/** Splits a pinyin answer into tokens: {word: [syllables…] (one list per apostrophe-separated part), before, after}; null if it isn't pinyin. */
function tokens(answer) {
  const out = [];
  for (const raw of answer.normalize("NFC").trim().toLowerCase().split(/\s+/)) {
    const m = raw.match(/^([^\p{L}]*)([\p{L}'’]+)([^\p{L}]*)$/u);
    if (!m) return null;
    const parts = m[2].split(/['’]/);
    const sylls = [];
    for (const [i, part] of parts.entries()) {
      if (!part) return null;
      const s = syllables(part);
      if (!s) return null;
      // after an apostrophe a syllable may start with a vowel; syllables() already allows that for the first piece
      if (i > 0 && !/^[aoe]/.test(plain(part))) return null;
      sylls.push(...s);
    }
    out.push({ sylls, before: m[1], after: m[3] });
  }
  return out;
}

/** Joins syllables with tone marks into one word, with an apostrophe before a, o or e. */
const joinMarked = (sylls) => sylls.map((s, i) => (i > 0 && /^[aoe]/.test(plain(s)) ? `'${s}` : s)).join("");

/** The variants of a pinyin answer with tone marks (or of one in the neutral tone throughout). */
function pinyinVariants(answer) {
  const toks = tokens(answer);
  if (!toks) return null;
  const words = (fmt, sep) => toks.map((t) => t.before + fmt(t.sylls) + t.after).join(sep);
  const out = new Set();
  // tone marks
  out.add(words(joinMarked, " "));
  out.add(toks.map((t) => t.before + t.sylls.join(" ") + t.after).join(" "));
  const inner = toks.slice(0, -1).some((t) => t.after) || toks.slice(1).some((t) => t.before);
  const short = toks.length <= 3 && !inner;
  if (short && toks.length > 1) out.add(toks[0].before + joinMarked(toks.flatMap((t) => t.sylls)) + toks.at(-1).after);
  // tone numbers
  for (const neutral of ["", "5"])
    for (const u of ["ü", "v"]) {
      const num = (s) => numbered(s, neutral, u);
      const wordForms = (sylls) => product(sylls.map(num)).map((p) => p.join(""));
      for (const combo of product(toks.map((t) => wordForms(t.sylls).map((w) => t.before + w + t.after)))) out.add(combo.join(" "));
      for (const combo of product(toks.map((t) => product(t.sylls.map(num)).map((p) => t.before + p.join(" ") + t.after)))) out.add(combo.join(" "));
      if (short) for (const p of product(toks.flatMap((t) => t.sylls).map(num))) out.add(toks[0].before + p.join("") + toks.at(-1).after);
    }
  return [...out];
}

/** The variants of an answer in characters, without the end punctuation the core ignores. */
function hanVariants(answer) {
  const bare = answer.trim().replace(/[。．！？.!?…]+$/u, "");
  const out = new Set([bare]);
  if (bare.includes("，")) {
    out.add(bare.replace(/，/g, ","));
    out.add(bare.replace(/，/g, ", "));
  }
  return [...out];
}

/** Is this a Latin-letter answer we may treat as pinyin (letters, tone marks, apostrophes, spaces, light punctuation)? */
const looksPinyin = (a) => /^[\p{L}'’\s,，.!?;:-]+$/u.test(a) && !HAN.test(a) && !/\d/.test(a) && /[a-zāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜü]/i.test(a);

/** Every accepted form of one answer (the answer itself first). */
export function variantsOf(answer) {
  if (HAN.test(answer)) return hanVariants(answer);
  if (looksPinyin(answer)) {
    const v = pinyinVariants(answer);
    if (v) return [answer, ...v.filter((x) => x !== answer)];
  }
  return [answer];
}

const norm = (s) => s.normalize("NFC").trim().replace(/\s+/g, " ").toLocaleLowerCase();
/** Two answers the core reads alike (as its normalizeText does) are one answer. */
const key = (s) => norm(s).replace(/^[¿¡"'\s]+|[.!?…"'\s。．？！]+$/g, "");

/** A list of answers widened to every variant, without duplicates (compared as the core compares them, roughly). */
export function expandAnswers(answers) {
  const seen = new Set();
  const out = [];
  for (const a of answers)
    for (const v of variantsOf(a)) {
      const k = key(v);
      if (seen.has(k)) continue;
      seen.add(k);
      out.push(v);
    }
  return out;
}

/** Feedback widened the same way; a variant that is also an accepted answer is dropped. */
export function expandFeedback(feedback, answers) {
  const accepted = new Set(answers.map(key));
  const seen = new Set();
  const out = [];
  for (const f of feedback)
    for (const v of variantsOf(f.match)) {
      const k = key(v);
      if (accepted.has(k) || seen.has(k)) continue;
      seen.add(k);
      out.push({ match: v, message: f.message });
    }
  return out;
}

export const isChinese = (ex) => ex.type === "text" && typeof ex.lang === "string" && /^zh\b/.test(ex.lang);

/** An exercises file with its Chinese typed answers expanded. */
export function expandFile(file) {
  return {
    ...file,
    exercises: file.exercises.map((ex) => {
      if (!isChinese(ex)) return ex;
      const answers = expandAnswers(ex.answers);
      const out = { ...ex, answers };
      if (ex.feedback) out.feedback = expandFeedback(ex.feedback, answers);
      return out;
    }),
  };
}

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
export const COURSE_DIR = path.join(ROOT, "content/lingua/chinese/lessons");

/** Pretty-prints an exercises file: two-space indents, one answer or hint per line, and each option
 * or piece of feedback (an object holding no other object) on a line of its own. */
export function stringify(file) {
  const fmt = (v, ind) => {
    if (Array.isArray(v)) return v.length ? `[\n${v.map((x) => `${ind}  ${fmt(x, `${ind}  `)}`).join(",\n")}\n${ind}]` : "[]";
    if (v && typeof v === "object") {
      const entries = Object.entries(v);
      if (entries.every(([, x]) => x === null || typeof x !== "object")) return `{ ${entries.map(([k, x]) => `${JSON.stringify(k)}: ${JSON.stringify(x)}`).join(", ")} }`;
      return `{\n${entries.map(([k, x]) => `${ind}  ${JSON.stringify(k)}: ${fmt(x, `${ind}  `)}`).join(",\n")}\n${ind}}`;
    }
    return JSON.stringify(v);
  };
  return fmt(file, "") + "\n";
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const check = process.argv.includes("--check");
  let stale = 0;
  for (const slug of fs.readdirSync(COURSE_DIR).sort()) {
    const p = path.join(COURSE_DIR, slug, "exercises.json");
    if (!fs.existsSync(p)) continue;
    const before = fs.readFileSync(p, "utf8");
    const after = stringify(expandFile(JSON.parse(before)));
    if (after === before) continue;
    stale++;
    if (check) console.error(`not expanded: ${path.relative(ROOT, p)}`);
    else fs.writeFileSync(p, after);
  }
  if (check && stale) process.exit(1);
  if (!check) console.log(`expanded ${stale} file(s)`);
}
