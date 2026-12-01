/**
 * Typed answers in Hindi (the Hindi course, content/lingua/hindi): every accepted answer of a `text`
 * exercise whose `lang` is Hindi is widened to the spellings a learner may fairly type.
 *
 * - Devanagari, as written, and with the variant spellings that standard Hindi accepts:
 *   - without the nukta of the loan sounds क़ ख़ ग़ ज़ फ़ (ज़रूर / जरूर); ड़ and ढ़ keep theirs, since
 *     ड and ड़ are different sounds;
 *   - with anusvara ं for chandrabindu ँ (हाँ / हां);
 *   - a nasal consonant written as anusvara or as a half letter (हिंदी / हिन्दी, संबंध / सम्बन्ध);
 *   - the older spellings with य (गये, लिये, जायेगा, कीजियेगा, गयी for गए, लिए, जाएगा, कीजिएगा, गई);
 *   - without the commas inside the sentence, which the core counts (जी, मैं ठीक हूँ / जी मैं ठीक हूँ).
 *   @lumenary/core (0.3.1 and later) already ignores a final danda । or ॥, so answers are stored
 *   without one.
 * - Romanisation (only at A1 and A2, where the course shows it), as written in the course's scheme
 *   (merā nām, laṛkā, hā̃, maĩ), and without its marks, the way it is typed on an English keyboard:
 *   long vowels single or doubled (mera nam, meraa naam; hindi, hindee, hindii), ड़ as r or d (larka,
 *   ladka), a nasal vowel with an n (haan, main, hoon, mein), and a y before a final e (liye, gaye);
 *   with or without its commas.
 *
 * Each widening is a closure: the variants of a variant are among the variants of the answer, so the
 * expansion is idempotent and running it on its own output changes nothing, which
 * tests/hindi-answers.test.ts checks. The `match` of each piece of targeted feedback is widened the
 * same way, one entry per variant.
 *
 *   node scripts/hi-answers.mjs            rewrite the course's exercises.json files
 *   node scripts/hi-answers.mjs <slug>…    only these lessons'
 *   node scripts/hi-answers.mjs --check    exit 1 if any file is not expanded
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { stringify } from "./zh-answers.mjs";

const DEVA = /[ँ-ॣ०-ॿ]/u;
const LATIN = /\p{Script=Latin}/u;

const NUKTA = "़";
const VIRAMA = "्";
const ANUSVARA = "ं";
const CHANDRABINDU = "ँ";

/** The five classes of stops, each with its nasal last. */
const CLASSES = ["कखगघङ", "चछजझञ", "टठडढण", "तथदधन", "पफबभम"];
const NASAL_OF = new Map(CLASSES.flatMap((c) => [...c.slice(0, 4)].map((ch) => [ch, c[4]])));
const NASALS = new Set(CLASSES.map((c) => c[4]));

/** Without the nukta of the Perso-Arabic and English loan sounds (क़ ख़ ग़ ज़ फ़), which many writers leave out. */
const dropNukta = (s) => s.replace(/([कखगजफ])़/gu, "$1");
/** Chandrabindu written as anusvara, as many writers and keyboards do (हां for हाँ). */
const chandraToAnusvara = (s) => s.replaceAll(CHANDRABINDU, ANUSVARA);
/**
 * Anusvara before a stop written as the stop's own nasal with a virama (हिंदी → हिन्दी, संबंध → सम्बन्ध).
 * Only after a consonant's inherent vowel, ि or ु, or the vowels अ इ उ: after the other vowel signs an
 * anusvara usually marks a nasal vowel (में, नहीं), which has no such spelling.
 */
const anusvaraToConjunct = (s) =>
  s.replace(/([क-हक़-य़]़?|[िुअइउ])ं(?=([क-ह])(?!़))/gu, (m, before, next) => (NASAL_OF.has(next) ? before + NASAL_OF.get(next) + VIRAMA : m));
/** A nasal consonant with a virama before a stop of its own class written as anusvara (हिन्दी → हिंदी). */
const conjunctToAnusvara = (s) =>
  s.replace(/([ङञणनम])्(?=([क-ह]))/gu, (m, nasal, next) => (NASAL_OF.get(next) === nasal && !NASALS.has(next) ? ANUSVARA : m));

/**
 * The older spellings with य that many writers still use: गये, लिये, किये, आये, चाहिये, जायेगा,
 * कीजियेगा, जायें for गए, लिए, किए, आए, चाहिए, जाएगा, कीजिएगा, जाएँ (ए or एँ after ा, ि, आ or इ, at
 * the end of a word or before the future's -गा -गी -गे, and the word गए), and गयी, गयीं, नयी for गई,
 * गईं, नई. Not ई after ा in general: भाई and मिठाई have no such spelling. A spelling that mixes the
 * two (नई … गयी) is not generated.
 */
const olderY = (s) =>
  s
    .replace(/(?<=[ािआइ])ए([ँं]?)(?=$|[\s,?!।]|ग[ाीे])/gu, (_, nasal) => (nasal ? "यें" : "ये"))
    .replace(/(?<=^|\s)गए(?=$|[\s,?!।])/gu, "गये")
    .replace(/(?<=^|\s)(ग|न)ई(ं?)(?=$|[\s,?!।])/gu, "$1यी$2");

/**
 * The steps, applied to every spelling they produce. A nasal vowel written with ं may so gain a
 * half-letter spelling (पहुंच → पहुञ्च) that nobody types; it is harmless.
 */
/** Without the commas inside a sentence, which the core counts but a learner often leaves out (जी मैं ठीक हूँ). */
const dropCommas = (s) => s.replace(/\s*,\s*/g, " ");

const DEVA_STEPS = [dropNukta, chandraToAnusvara, anusvaraToConjunct, conjunctToAnusvara, olderY, dropCommas];

/** Every spelling reachable from `s` by the steps, `s` first, in a fixed order. */
function closure(s, steps) {
  const out = [s];
  const seen = new Set(out);
  for (let i = 0; i < out.length; i++)
    for (const step of steps) {
      const next = step(out[i]);
      if (!seen.has(next)) {
        seen.add(next);
        out.push(next);
      }
    }
  return out;
}

/** The answer without the end punctuation the core ignores (। ॥ . ! ? …), in NFC. */
const bare = (answer) => answer.normalize("NFC").trim().replace(/[\s।॥.!?…]+$/u, "");

/**
 * Romanisation typed without its marks. Each style says how to write a long vowel, ड़ (ṛ) and a nasal
 * e (ẽ); every other mark is dropped and a nasal vowel takes an n.
 */
const STYLES = [
  { ā: "a", ī: "i", ū: "u", ṛ: "r", ẽ: "en" }, // mera nam, larka, hun, men
  { ā: "a", ī: "i", ū: "u", ṛ: "d", ẽ: "en" }, // ladka
  { ā: "aa", ī: "ee", ū: "oo", ṛ: "d", ẽ: "ein" }, // meraa naam, ladkaa, hoon, mein
  { ā: "aa", ī: "ii", ū: "uu", ṛ: "r", ẽ: "en" }, // larkaa, hindii, huun
];

const MACRON = "̄";
const TILDE = "̃";
const isMark = (ch) => /\p{M}/u.test(ch);

/** A romanised answer typed in plain ASCII, in one style. */
function plainRoman(s, style) {
  const chars = [...s.normalize("NFD").toLowerCase()];
  let out = "";
  for (let i = 0; i < chars.length; i++) {
    const base = chars[i];
    if (isMark(base)) continue;
    const marks = [];
    while (i + 1 < chars.length && isMark(chars[i + 1])) marks.push(chars[++i]);
    const long = marks.includes(MACRON);
    const nasal = marks.includes(TILDE) && /[aeiou]/.test(base);
    if (base === "r" && marks.includes("̣")) out += style.ṛ;
    else if (base === "a" && long) out += style.ā;
    else if (base === "i" && long) out += style.ī;
    else if (base === "u" && long) out += style.ū;
    else if (base === "e" && nasal) {
      out += style.ẽ;
      continue;
    } else out += base;
    if (nasal) out += "n";
  }
  return out.normalize("NFC");
}

/**
 * The y that a vowel before e glides into, as most people type it: liye, gaye, chahiye, aaiye,
 * jayenge for the scheme's lie, gae, chāhie, āie, jāẽge.
 */
const glide = (s) => s.replace(/(?<=[aiu])e(?=n?(?:g[aie])?(?![a-z]))/g, "ye");

/** Is this an answer in romanisation (Latin letters, no Devanagari)? */
const isRoman = (a) => LATIN.test(a) && !DEVA.test(a);

/** Every accepted form of one answer (the answer itself, without end punctuation, first). */
export function variantsOf(answer) {
  const a = bare(answer);
  if (DEVA.test(a)) return closure(a, DEVA_STEPS);
  if (isRoman(a)) {
    const out = [a];
    for (const style of STYLES) {
      const v = plainRoman(a, style);
      for (const w of [v, glide(v)]) if (!out.includes(w)) out.push(w);
    }
    for (const w of out.slice()) if (!out.includes(dropCommas(w))) out.push(dropCommas(w));
    return out;
  }
  return [a];
}

const norm = (s) => s.normalize("NFC").replace(/[’‘`´]/g, "'").trim().replace(/\s+/g, " ").toLocaleLowerCase();
/** Two answers the core reads alike (as its normalizeText does) are one answer. */
const key = (s) => norm(s).replace(/^[¿¡"'\s]+|[.!?…"'\s।॥]+$/g, "");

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

export const isHindi = (ex) => ex.type === "text" && typeof ex.lang === "string" && /^hi\b/.test(ex.lang);
export const isRomanised = isRoman;
export const hasDevanagari = (s) => DEVA.test(s);

/** An exercises file with its Hindi typed answers expanded. */
export function expandFile(file) {
  return {
    ...file,
    exercises: file.exercises.map((ex) => {
      if (!isHindi(ex)) return ex;
      const answers = expandAnswers(ex.answers);
      const out = { ...ex, answers };
      if (ex.feedback) out.feedback = expandFeedback(ex.feedback, answers);
      return out;
    }),
  };
}

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
export const COURSE_DIR = path.join(ROOT, "content/lingua/hindi/lessons");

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
