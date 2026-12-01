/**
 * Typed answers in Russian (the Russian course, content/lingua/russian), and the checks that keep the
 * course's Cyrillic, stress marks and transliteration consistent.
 *
 * Typed answers. Every accepted answer of a `text` exercise whose `lang` is Russian is widened to the
 * ways a learner may fairly type it:
 *
 * - Cyrillic as written. At A1 to B1 the course writes Russian with stress marks (a combining acute,
 *   U+0301, after the stressed vowel: молоко́), and learners never type them. @lumenary/core treats a
 *   combining mark as an accent, so an answer stored only with its stress marks would tell a learner who
 *   typed it perfectly that "only the accents differ". So each answer is also stored without its stress
 *   marks, and then with ё written as е, as most Russian printing does (ещё / еще).
 * - The spaced dash of «Москва́ — столи́ца» typed as a hyphen, or left out, and a sentence without the
 *   commas inside it, which the core counts but a learner often leaves out.
 * - At A1 only, the course's transliteration, generated from the Cyrillic (never written by hand), so a
 *   learner without a Russian keyboard can answer: as the scheme writes it (Zdrávstvuyte, yest'), and
 *   without its stress marks, with х as kh or h, and with е as ye or e where the scheme writes ye. The
 *   soft sign is an apostrophe and is not optional (brat is брат, a brother; brat' is брать, to take).
 * - Two kind hints are added as targeted feedback: an answer right but for every soft sign ь left out,
 *   in Cyrillic, and at A1 the same in transliteration (the apostrophe left out).
 *
 * The `match` of each piece of hand-written feedback is widened the same way, one entry per variant. The
 * expansion is idempotent: running it on its own output changes nothing, which
 * tests/russian-answers.test.ts checks. Answers in other scripts (digits, English) are kept as they are.
 *
 * Checks (`--lint`, and the tests): every Russian word is in Cyrillic only (no Latin look-alikes such as
 * a Latin "a" or "o" in a Cyrillic word); at A1 to B1 every Russian word of two or more syllables shows
 * its stress (an acute, or ё, which is always stressed), with one acute per word; and at A1 the
 * transliteration after a phrase (`<Say lang="ru">X</Say> *Y*`) is the scheme's own.
 *
 *   node scripts/ru-answers.mjs                 rewrite every exercises.json of the course
 *   node scripts/ru-answers.mjs <slug> …        rewrite only these lessons
 *   node scripts/ru-answers.mjs --check         exit 1 if any file is not expanded
 *   node scripts/ru-answers.mjs --lint [slug …] list stress, script and transliteration problems
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { stringify } from "./zh-answers.mjs";

export const ACUTE = "\u0301";
const CYR = /\p{Script=Cyrillic}/u;
const LATIN = /\p{Script=Latin}/u;
const VOWEL = /[аеёиоуыэюяАЕЁИОУЫЭЮЯ]/u;
const VOWELS_G = /[аеёиоуыэюяАЕЁИОУЫЭЮЯ]/gu;
/** The end punctuation the core ignores anyway. */
const END = /[\s.!?…]+$/u;

const tidy = (s) => s.normalize("NFC").trim().replace(/\s+/g, " ").replace(END, "");
const key = (s) => s.normalize("NFC").trim().replace(/\s+/g, " ").replace(END, "").toLocaleLowerCase();

/** Without the stress marks (a combining acute after a vowel), which a learner never types. */
export const dropStress = (s) => s.replaceAll(ACUTE, "").normalize("NFC");
/** ё written as е, as most printed Russian does. */
const yoToYe = (s) => s.replace(/ё/g, "е").replace(/Ё/g, "Е");
/** The spaced dash typed as a hyphen, and left out. */
const dashes = (s) => (/\s[—–]\s/.test(s) ? [s, s.replace(/\s[—–]\s/g, " - "), s.replace(/\s[—–]\s/g, " ")] : [s]);
/** Without the commas inside the sentence. */
const commas = (s) => (s.includes(",") ? [s, s.replace(/\s*,\s*/g, " ")] : [s]);

function unique(xs) {
  const seen = new Set();
  return xs.filter((x) => {
    const k = key(x);
    if (!k || seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

/* ------------------------------------------------------------------ */
/* Transliteration                                                     */
/* ------------------------------------------------------------------ */

const TABLE = {
  а: "a", б: "b", в: "v", г: "g", д: "d", е: "e", ё: "yo", ж: "zh", з: "z", и: "i", й: "y", к: "k", л: "l", м: "m",
  н: "n", о: "o", п: "p", р: "r", с: "s", т: "t", у: "u", ф: "f", х: "kh", ц: "ts", ч: "ch", ш: "sh", щ: "shch",
  ъ: "", ы: "y", ь: "'", э: "e", ю: "yu", я: "ya",
};

/**
 * The course's transliteration of a Russian phrase: letter by letter, following the spelling, not the
 * sound. е is ye at the start of a word and after a vowel, ь or ъ (yest', moyé, podyézd), e elsewhere;
 * ё is yo, or o after ж ч ш щ (vsyo, shol); х is kh, ы and й are y, ь is an apostrophe and ъ is not
 * written. A stress mark stays on its vowel (molokó, moyá), and ё, always stressed, takes one in a word
 * of two or more syllables (yólka, yeshchó). Options give the ASCII-keyboard variants.
 */
export function transliterate(text, { acute = true, kh = "kh", ye = true } = {}) {
  const chars = [...text.normalize("NFC")];
  const isLetter = (c) => c !== undefined && (c.toLowerCase() in TABLE || c === ACUTE);
  let out = "";
  // the previous Cyrillic letter, skipping stress marks; "" at the start of a word
  let prev = "";
  for (let i = 0; i < chars.length; i++) {
    const c = chars[i];
    if (c === ACUTE) {
      if (acute) out += ACUTE;
      continue;
    }
    const lower = c.toLowerCase();
    if (!(lower in TABLE)) {
      out += c;
      prev = "";
      continue;
    }
    let t = TABLE[lower];
    if (lower === "е" && ye && (prev === "" || VOWEL.test(prev) || prev === "ь" || prev === "ъ")) t = "ye";
    if (lower === "ё") {
      if (prev && "жчшщ".includes(prev)) t = "o";
      // ё is always stressed: in a word of two or more syllables its o carries the stress mark
      let a = i;
      let b = i;
      while (isLetter(chars[a - 1])) a--;
      while (isLetter(chars[b + 1])) b++;
      if (acute && (chars.slice(a, b + 1).join("").match(VOWELS_G) ?? []).length >= 2) t += ACUTE;
    }
    if (lower === "х") t = kh;
    if (c !== lower && t) t = t[0].toUpperCase() + t.slice(1);
    out += t;
    prev = lower;
  }
  return out.normalize("NFC");
}

/** A transliterated phrase as written in the lessons, compared without case and end punctuation. */
const translitKey = (s) =>
  s
    .normalize("NFC")
    .replace(/[’‘ʼ]/g, "'")
    .replace(/[.,!?…:;«»"“”()]/g, "")
    .replace(/\s[—–-]\s/g, " ")
    .trim()
    .replace(/\s+/g, " ")
    .toLocaleLowerCase();

/* ------------------------------------------------------------------ */
/* Variants                                                            */
/* ------------------------------------------------------------------ */

/** A Cyrillic answer: as written, then without stress marks, then also with ё as е, each with its dash and commas typed the other ways. */
function cyrillicVariants(answer) {
  const written = tidy(answer);
  const bare = dropStress(written);
  const forms = unique([bare, yoToYe(bare)]).flatMap(dashes).flatMap(commas);
  return unique([written, ...forms]);
}

/** The A1 transliteration of a Cyrillic answer, as the scheme writes it and as an ASCII keyboard types it. */
function latinVariants(answer) {
  const written = tidy(answer);
  const forms = [transliterate(written)];
  for (const kh of ["kh", "h"]) for (const ye of [true, false]) forms.push(transliterate(written, { acute: false, kh, ye }));
  return unique(unique(forms).flatMap(dashes).flatMap(commas));
}

export const isCyrillic = (s) => CYR.test(s);
export const isLatin = (s) => LATIN.test(s) && !CYR.test(s);

/** Every way to type one accepted answer, the answer itself first (and at A1 its transliteration). */
export function variantsOf(answer, { a1 = false } = {}) {
  if (!isCyrillic(answer)) return [tidy(answer)];
  const cyrillic = cyrillicVariants(answer);
  return unique([...cyrillic, ...(a1 ? cyrillic.flatMap(latinVariants) : [])]);
}

/**
 * The accepted answers, each followed by its variants, without repeats. At A1 the transliterations are
 * generated from the Cyrillic answers, so any Latin answer already in the list is dropped and made again.
 */
export function expandAnswers(answers, { a1 = false } = {}) {
  const source = a1 ? answers.filter((a) => !isLatin(a) || /^[\d\s.,:%+-]+$/.test(a)) : answers;
  return unique(source.flatMap((a) => variantsOf(a, { a1 })));
}

export const SOFT_SIGN_HINT =
  "Almost: you left out the soft sign **ь**. It has no sound of its own, but it makes the consonant before it soft, and it can change the word (брат, *brother*; брать, *to take*).";
export const APOSTROPHE_HINT =
  "Almost: in the course's Latin letters the soft sign ь is written as an apostrophe ('), and it matters: *brat* is брат (*brother*), *brat'* is брать (*to take*).";

/** Kind hints for an answer right but for its soft signs, in Cyrillic and (at A1) in transliteration. */
function softSignHints(answers, a1) {
  const out = [];
  for (const a of answers.filter(isCyrillic)) {
    const bare = dropStress(tidy(a));
    if (/[ьЬ]/.test(bare)) out.push({ match: bare.replace(/[ьЬ]/g, ""), message: SOFT_SIGN_HINT });
  }
  if (a1)
    for (const a of answers.filter((x) => isLatin(x) && x.includes("'"))) out.push({ match: dropStress(tidy(a)).replace(/'/g, ""), message: APOSTROPHE_HINT });
  return out;
}

/** Feedback widened like the answers (one entry per variant), then the soft-sign hints; none that an accepted answer would shadow. */
export function expandFeedback(feedback, answers, { a1 = false } = {}) {
  const accepted = new Set(answers.map(key));
  const seen = new Set();
  const out = [];
  const add = (f) => {
    const k = key(f.match);
    if (!k || seen.has(k) || accepted.has(k)) return;
    seen.add(k);
    out.push(f);
  };
  const handWritten = feedback.filter((f) => f.message !== SOFT_SIGN_HINT && f.message !== APOSTROPHE_HINT);
  for (const f of handWritten) for (const match of variantsOf(f.match, { a1 })) add({ match, message: f.message });
  for (const f of softSignHints(answers, a1)) add(f);
  return out;
}

export const isRussian = (ex) => ex.type === "text" && typeof ex.lang === "string" && /^ru\b/.test(ex.lang);

/** An exercises file with every Russian typed answer and its feedback expanded; `a1` adds the transliteration. */
export function expandFile(file, { a1 = false } = {}) {
  return {
    ...file,
    exercises: file.exercises.map((ex) => {
      if (!isRussian(ex)) return ex;
      const answers = expandAnswers(ex.answers, { a1 });
      const out = { ...ex, answers };
      const fb = expandFeedback(ex.feedback ?? [], answers, { a1 });
      if (fb.length || ex.feedback) out.feedback = fb;
      return out;
    }),
  };
}

/* ------------------------------------------------------------------ */
/* Checks: script, stress, transliteration                             */
/* ------------------------------------------------------------------ */

/** Prepositions and particles that can take the stress of the phrase they begin (не́ был, не́ за что, за́ город, по́ двое). */
const PROCLITICS = new Set(["не", "ни", "на", "за", "по", "до", "из", "от", "без", "под", "над", "про"]);

/** Words with letters (and stress marks), hyphenated words kept whole: по-ру́сски, кто́-нибудь. */
const WORD = /[\p{L}\p{M}]+(?:-[\p{L}\p{M}]+)*/gu;

/** Russian words that mix Cyrillic with Latin look-alikes, and stress written with a spacing accent. */
export function scriptProblems(text) {
  const out = [];
  for (const [whole] of text.matchAll(WORD))
    for (const w of whole.split("-")) {
      const letters = w.replace(/\p{M}/gu, "");
      if (CYR.test(letters) && LATIN.test(letters)) out.push(`mixes Cyrillic and Latin letters: "${whole}"`);
      if (CYR.test(w) && /[\u0300\u00B4\u02CA]/u.test(w)) out.push(`stress written with the wrong mark (use U+0301): "${whole}"`);
    }
  for (const m of text.matchAll(/\p{Script=Cyrillic}[\u00B4\u02CA]/gu)) out.push(`stress written with a spacing accent: "${m[0]}"`);
  return out;
}

/**
 * Russian words of two or more syllables without a stress mark (an acute on the vowel, or ё), a stress
 * mark on a word of one syllable, not after a vowel, two in one word, or one beside ё. A word right after
 * a proclitic that takes the stress of the phrase (не́ было, не́ были, на́ пол) needs no mark of its own. Abbreviations in capitals (СССР, МГУ) are
 * exempt, and so is a line holding the MDX comment {/* unstressed *\/}, for a deliberate example of
 * unmarked native text.
 */
export function stressProblems(text) {
  const out = [];
  for (const line of text.split("\n")) {
    if (line.includes("{/* unstressed */}")) continue;
    // a word right after a proclitic that carries the stress of the phrase (не́ был, не́ было, на́ пол) has none of its own
    let leaning = false;
    let end = 0;
    for (const m of line.matchAll(WORD)) {
      const w = m[0];
      const afterProclitic = leaning && /^\s+$/.test(line.slice(end, m.index));
      leaning = PROCLITICS.has(dropStress(w).toLowerCase()) && w.includes(ACUTE);
      end = m.index + w.length;
      if (!CYR.test(w) || LATIN.test(w)) continue;
      const letters = w.replace(/\p{M}/gu, "").replace(/-/g, "");
      if (letters.length > 1 && letters === letters.toUpperCase()) continue;
      for (const part of w.split("-")) {
        const acutes = [...part.matchAll(/\u0301/gu)];
        for (const a of acutes) if (!VOWEL.test(part[a.index - 1] ?? "")) out.push(`stress mark not on a vowel: "${w}"`);
        if (acutes.length > 1) out.push(`two stress marks in one word: "${w}"`);
        if (acutes.length && /[ёЁ]/.test(part)) out.push(`a stress mark beside ё, which is always stressed: "${w}"`);
      }
      const syllables = (w.match(VOWELS_G) ?? []).length;
      if (syllables >= 2 && !w.includes(ACUTE) && !/[ёЁ]/.test(w) && !afterProclitic) out.push(`no stress mark: "${w}"`);
      // a proclitic may take the stress of the phrase (не́ за что, не́ был, на́ пол): only those may carry a mark alone
      if (syllables === 1 && w.includes(ACUTE) && !PROCLITICS.has(dropStress(w).toLowerCase())) out.push(`a stress mark on a word of one syllable: "${w}"`);
    }
  }
  return [...new Set(out)];
}

/**
 * Transliteration that is not the scheme's: `<Say lang="ru">X</Say>` followed by an italic `*Y*` (directly,
 * after `<br/>`, or in the next table cell) must have Y = transliterate(X). At A2 and later (`allowed`
 * false) no such transliteration may appear at all.
 */
export function translitProblems(mdx, { allowed = true } = {}) {
  const out = [];
  const re = /<Say lang="ru">([^<]*)<\/Say>(?:\s*<br\s*\/>\s*|\s*\|\s*|[ \t]+)\*([^*\n]+)\*/g;
  for (const m of mdx.matchAll(re)) {
    const [, ru, y] = m;
    if (!LATIN.test(y) || CYR.test(y)) continue;
    const want = transliterate(ru);
    if (allowed) {
      if (translitKey(y) !== translitKey(want)) out.push(`transliteration of "${ru}" should be *${want}*, not *${y}*`);
    } else if (translitKey(dropStress(y)).replace(/'/g, "") === translitKey(dropStress(want)).replace(/'/g, "")) {
      out.push(`transliteration after A1: "${ru}" *${y}*`);
    }
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* The course on disk                                                  */
/* ------------------------------------------------------------------ */

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
export const COURSE = path.join(ROOT, "content/lingua/russian");
export const COURSE_DIR = path.join(COURSE, "lessons");

/** Each lesson's CEFR level ("A1" … "C2"), from course.json. */
export function levels() {
  const course = JSON.parse(fs.readFileSync(path.join(COURSE, "course.json"), "utf8"));
  return new Map(course.levels.flatMap((l) => l.lessons.map((s) => [s, l.short])));
}

/** Levels at which the course marks stress on every Russian word. */
export const STRESSED = new Set(["A1", "A2", "B1"]);

/** The strings of an exercises file a learner reads (not its answers or feedback matches, which are what learners type). */
export function readableStrings(file) {
  const out = [];
  for (const ex of file.exercises) {
    out.push(ex.prompt, ex.solution, ...(ex.hints ?? []));
    for (const o of ex.options ?? []) out.push(o.label, o.feedback);
    for (const f of ex.feedback ?? []) out.push(f.message);
  }
  return out.filter((s) => typeof s === "string" && s !== SOFT_SIGN_HINT && s !== APOSTROPHE_HINT);
}

/** The frontmatter fields shown to a learner, and the body; not the references, which name outside works as they are titled. */
export function readableLesson(mdx) {
  const m = mdx.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
  if (!m) return mdx;
  const front = m[1].split(/\n(?=references:)/)[0];
  return `${front}\n${m[2]}`;
}

/** Every problem in one lesson. */
export function lintLesson(slug, level) {
  const dir = path.join(COURSE_DIR, slug);
  const problems = [];
  const mdxPath = path.join(dir, "lesson.mdx");
  const exPath = path.join(dir, "exercises.json");
  const texts = [];
  if (fs.existsSync(mdxPath)) {
    const mdx = fs.readFileSync(mdxPath, "utf8");
    texts.push(["lesson.mdx", readableLesson(mdx)]);
    problems.push(...translitProblems(mdx, { allowed: level === "A1" }).map((p) => `lesson.mdx: ${p}`));
  }
  if (fs.existsSync(exPath)) {
    const file = JSON.parse(fs.readFileSync(exPath, "utf8"));
    texts.push(["exercises.json", readableStrings(file).join("\n")]);
    for (const ex of file.exercises) {
      if (!/^ru-/.test(ex.id)) problems.push(`exercises.json: id ${ex.id} does not start with ru-`);
      for (const a of ex.answers ?? []) problems.push(...scriptProblems(a).map((p) => `exercises.json: ${ex.id}: ${p}`));
      if (isRussian(ex) && level !== "A1") for (const a of ex.answers) if (isLatin(a) && !/^[\d\s.,:%+-]+$/.test(a)) problems.push(`exercises.json: ${ex.id}: transliterated answer after A1: "${a}"`);
    }
  }
  for (const [name, text] of texts) {
    problems.push(...scriptProblems(text).map((p) => `${name}: ${p}`));
    if (STRESSED.has(level)) problems.push(...stressProblems(text).map((p) => `${name}: ${p}`));
  }
  return problems;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const check = args.includes("--check");
  const lint = args.includes("--lint");
  const only = args.filter((a) => !a.startsWith("--"));
  const levelOf = levels();
  const slugs = (fs.existsSync(COURSE_DIR) ? fs.readdirSync(COURSE_DIR) : []).sort().filter((s) => !only.length || only.includes(s));
  if (lint) {
    let n = 0;
    for (const slug of slugs) {
      const problems = lintLesson(slug, levelOf.get(slug));
      n += problems.length;
      for (const p of problems) console.log(`${slug}: ${p}`);
    }
    console.log(`${n} problem(s) in ${slugs.length} lesson(s)`);
    process.exit(n ? 1 : 0);
  }
  let stale = 0;
  for (const slug of slugs) {
    const p = path.join(COURSE_DIR, slug, "exercises.json");
    if (!fs.existsSync(p)) continue;
    const before = fs.readFileSync(p, "utf8");
    const after = stringify(expandFile(JSON.parse(before), { a1: levelOf.get(slug) === "A1" }));
    if (after === before) continue;
    stale++;
    if (check) console.error(`not expanded: ${path.relative(ROOT, p)}`);
    else fs.writeFileSync(p, after);
  }
  if (check && stale) process.exit(1);
  if (!check) console.log(`expanded ${stale} file(s)`);
}
