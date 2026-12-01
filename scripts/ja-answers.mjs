/**
 * Typed answers in Japanese (the Japanese course, content/lingua/japanese): every accepted answer of a
 * `text` exercise whose `lang` is Japanese is widened to the ways a learner may fairly type it.
 *
 * - Readings. An answer may be written with the reading of each kanji word in square brackets after
 *   it: 日本語[にほんご]が好[す]きです. It is replaced by the sentence in kanji (日本語が好きです), in kana
 *   alone (にほんごがすきです), and, with up to four bracketed words, every mix of the two (日本語が
 *   すきです, にほんごが好きです), since a learner may know some kanji and not others. The bracketed form
 *   itself is not kept, so the expansion stays idempotent.
 * - Japanese script (kana and kanji), as written, without the end punctuation the core ignores
 *   (@lumenary/core 0.3.1 and later already ignores a final 。！？ or . ! ?, so answers are stored
 *   without one), and, when it has a 、, also without it or with an ASCII comma (はい、そうです /
 *   はいそうです / はい, そうです).
 * - Romaji (Hepburn, used at A1 and A2 only), as written, with the long vowels marked by a bar (ō),
 *   a circumflex (ô) or a doubled vowel (oo), and ō also as ou, the way a Japanese keyboard spells
 *   おう (arigatō, arigatô, arigatoo, arigatou); the particle を as o or wo; a hyphen before a suffix
 *   kept, left out or replaced by a space (Tanaka-san, Tanakasan, Tanaka san); n' before a vowel as n'
 *   or n or nn; and without the commas inside the sentence, which the core counts.
 *
 * A long vowel typed short (tokyo for tōkyō) is not accepted: obasan (aunt) and obāsan (grandmother)
 * are different words. The core tells the learner that only the marks differ, which here means the
 * long vowels. For the same reason, kana typed without its dakuten (かっこう for がっこう) is reported by
 * the core as a slip in the marks only.
 *
 * Each widening is a closure: the variants of a variant are among the variants of the answer, so the
 * expansion is idempotent and running it on its own output changes nothing, which
 * tests/japanese-answers.test.ts checks. The `match` of each piece of targeted feedback is widened the
 * same way, one entry per variant.
 *
 *   node scripts/ja-answers.mjs            rewrite the course's exercises.json files
 *   node scripts/ja-answers.mjs <slug>…    only these lessons'
 *   node scripts/ja-answers.mjs --check    exit 1 if any file is not expanded
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { stringify } from "./zh-answers.mjs";

const HAN = /[\p{Script=Han}々〆ヶ]/u;
const KANA = /[\p{Script=Hiragana}\p{Script=Katakana}ー]/u;
const JAPANESE = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}々〆ヶー]/u;
/** A kanji word followed by its reading in square brackets: 日本語[にほんご]. */
const READING = /([\p{Script=Han}々〆ヶ]+)\[([\p{Script=Hiragana}\p{Script=Katakana}ー]+)\]/gu;
const HAS_READING = new RegExp(READING.source, "u");
/** With more bracketed words than this, only the all-kanji and all-kana forms are generated. */
const MAX_MIXED = 4;

/** Every combination of one choice from each list. */
const product = (lists) => lists.reduce((acc, list) => acc.flatMap((a) => list.map((b) => [...a, b])), [[]]);

/** An answer with bracketed readings, as its kanji, kana and mixed spellings (all kanji first, then all kana). */
function readingForms(answer) {
  const parts = [];
  let last = 0;
  for (const m of answer.matchAll(READING)) {
    parts.push([answer.slice(last, m.index)]);
    parts.push([m[1], m[2]]);
    last = m.index + m[0].length;
  }
  parts.push([answer.slice(last)]);
  const groups = parts.filter((p) => p.length === 2).length;
  if (groups === 0) return [answer];
  const pick = (choice) => parts.map((p) => (p.length === 2 ? p[choice] : p[0])).join("");
  const out = [pick(0), pick(1)];
  if (groups <= MAX_MIXED) for (const combo of product(parts.map((p) => p.map((_, i) => i)))) out.push(parts.map((p, i) => p[combo[i]]).join(""));
  return [...new Set(out)];
}

/** An answer in Japanese script without its end punctuation, and without or with an ASCII comma for 、. */
function scriptVariants(answer) {
  const bare = answer.trim().replace(/[。．！？.!?…]+$/u, "");
  const out = [bare];
  if (bare.includes("、")) out.push(bare.replace(/、/g, ""), bare.replace(/、/g, ","), bare.replace(/、/g, ", "));
  return [...new Set(out)];
}

const MACRON = { ā: "a", ī: "i", ū: "u", ē: "e", ō: "o", Ā: "A", Ī: "I", Ū: "U", Ē: "E", Ō: "O" };
const CIRCUMFLEX = { ā: "â", ī: "î", ū: "û", ē: "ê", ō: "ô", Ā: "Â", Ī: "Î", Ū: "Û", Ē: "Ê", Ō: "Ô" };
const MACRONS = /[āīūēōĀĪŪĒŌ]/g;

/** The ways of writing a long vowel: the bar as written, a circumflex, the vowel doubled, and ō as ou. */
const longVowelStyles = [
  (s) => s,
  (s) => s.replace(MACRONS, (c) => CIRCUMFLEX[c]),
  (s) => s.replace(MACRONS, (c) => MACRON[c] + MACRON[c].toLowerCase()),
  (s) => s.replace(MACRONS, (c) => MACRON[c] + (/[ōŌ]/.test(c) ? "u" : MACRON[c].toLowerCase())),
];
/** The particle を, written o in Hepburn, also as wo. */
const particle = [(s) => s, (s) => s.replace(/(?<![\p{L}'’-])([oO])(?![\p{L}'’-])/gu, (_, o) => (o === "O" ? "Wo" : "wo"))];
/** A hyphen between letters (Tanaka-san) kept, left out, or a space. */
const hyphen = [(s) => s, (s) => s.replace(/(?<=\p{L})-(?=\p{L})/gu, ""), (s) => s.replace(/(?<=\p{L})-(?=\p{L})/gu, " ")];
/** n' before a vowel or y (kin'en, hon'ya) as written, as n, or as nn. */
const apostrophe = [(s) => s, (s) => s.replace(/([nN])['’](?=[aiueoyāīūēōâîûêô])/gu, "$1"), (s) => s.replace(/([nN])['’](?=[aiueoyāīūēōâîûêô])/gu, "$1n")];
/** Without the commas inside a sentence. */
const commas = [(s) => s, (s) => s.replace(/\s*,\s*/g, " ")];

/** Is this an answer in romaji (Latin letters, with Hepburn's marks and light punctuation)? */
const isRomaji = (a) => /^[\p{Script=Latin}\s'’,.!?-]+$/u.test(a) && /\p{Script=Latin}/u.test(a);

/** The variants of a romaji answer, the answer as written first. */
function romajiVariants(answer) {
  const bare = answer.trim().replace(/[.!?…]+$/u, "");
  const out = new Set([answer.trim()]);
  for (const [a, b, c, d, e] of product([longVowelStyles, particle, hyphen, apostrophe, commas])) out.add(e(d(c(b(a(bare))))));
  return [...out];
}

/** Every accepted form of one answer (the answer itself first, unless it carries bracketed readings, which are replaced). */
export function variantsOf(answer) {
  if (HAS_READING.test(answer)) return [...new Set(readingForms(answer).flatMap(scriptVariants))];
  if (JAPANESE.test(answer)) return scriptVariants(answer);
  if (isRomaji(answer)) return romajiVariants(answer);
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

export const isJapanese = (ex) => ex.type === "text" && typeof ex.lang === "string" && /^ja\b/.test(ex.lang);
export const isRomanised = isRomaji;
export const hasKanji = (s) => HAN.test(s);
export const hasKana = (s) => KANA.test(s);
export const inJapaneseScript = (s) => JAPANESE.test(s);

/** An exercises file with its Japanese typed answers expanded. */
export function expandFile(file) {
  return {
    ...file,
    exercises: file.exercises.map((ex) => {
      if (!isJapanese(ex)) return ex;
      const answers = expandAnswers(ex.answers);
      const out = { ...ex, answers };
      if (ex.feedback) out.feedback = expandFeedback(ex.feedback, answers);
      return out;
    }),
  };
}

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
export const COURSE_DIR = path.join(ROOT, "content/lingua/japanese/lessons");

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const check = process.argv.includes("--check");
  const only = process.argv.slice(2).filter((a) => !a.startsWith("--"));
  let stale = 0;
  for (const slug of fs.existsSync(COURSE_DIR) ? fs.readdirSync(COURSE_DIR).sort() : []) {
    if (only.length && !only.includes(slug)) continue;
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
