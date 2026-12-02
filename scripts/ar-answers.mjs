/**
 * Typed answers in Arabic (the Arabic courses: content/lingua/arabic, taught in English, and
 * content/lingua/arabe, taught in French): every accepted answer of a `text` exercise whose `lang` is
 * Arabic is widened to the ways a learner may fairly type it.
 *
 * - Arabic script: as written, which in this course is fully vocalised, and without its marks (the
 *   harakat, tanwin, shadda, sukun and the dagger alif), as printed Arabic is usually written. A comma
 *   (،) may also be typed as an ASCII comma, with or without a space, or left out. @lumenary/core
 *   (0.3.1 and later) already ignores a final ؟ or . and reads an Arabic keyboard's punctuation, so
 *   answers are stored without a final mark. The core also treats the marks as accents: a learner who
 *   types some of the marks but not all, or a hamza on the wrong seat, is told that only the accents
 *   differ.
 * - Transliteration (A1 and A2 only, where the course writes it): as written in the course's scheme
 *   (ā ī ū, ḥ ṣ ḍ ṭ ẓ, ʿ and ʾ), and as an ASCII keyboard types it: without dots and lines, long vowels
 *   as one letter or two (a or aa), ʿ and ʾ typed as an apostrophe or left out. The hyphen after al-,
 *   wa-, bi- … may be kept, typed as a space or left out. In the course taught in French, also with
 *   the French spellings ch for sh and ou for u (choukran).
 * - Two kind hints are added as targeted feedback, for slips the core would otherwise call wrong: a
 *   final ة (taa marbuta) typed as ه, and ى (alif maqsura) and ي (yaa) at the end of a word typed one
 *   for the other.
 *
 * The `match` of each piece of hand-written feedback is widened the same way, one entry per variant.
 * The expansion is idempotent: running it on its own output changes nothing, which
 * tests/arabic-answers.test.ts checks.
 *
 *   node scripts/ar-answers.mjs                 rewrite every exercises.json of both courses
 *   node scripts/ar-answers.mjs <slug> …        rewrite only these lessons
 *   node scripts/ar-answers.mjs --check         exit 1 if any file is not expanded
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ARABIC = /\p{Script=Arabic}/u;
/** Tanwin, the short vowels, shadda, sukun, the dagger alif and the tatweel. Hamza and madda stay: they are written on or as letters. */
const MARKS = /[ً-ْٰـ]/g;
/** The end punctuation the core ignores anyway. */
const END = /[\s.!?…؟。．？！۔]+$/u;

/** The scheme's letters as an ASCII keyboard types them. */
const DOTTED = { ḥ: "h", ṣ: "s", ḍ: "d", ṭ: "t", ẓ: "z", Ḥ: "H", Ṣ: "S", Ḍ: "D", Ṭ: "T", Ẓ: "Z" };
const LONG = { ā: "a", ī: "i", ū: "u", Ā: "A", Ī: "I", Ū: "U" };

const unique = (xs) => {
  const seen = new Set();
  return xs.filter((x) => {
    const key = x.normalize("NFC").trim().replace(/\s+/g, " ").toLowerCase();
    if (!x || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
};

const tidy = (s) => s.normalize("NFC").replace(END, "").trim();

/** An Arabic answer: as written, without its marks, and each with the comma typed three other ways. */
function arabicVariants(answer) {
  const written = tidy(answer);
  const bare = written.replace(MARKS, "").normalize("NFC");
  return unique(
    [written, bare].flatMap((f) => (f.includes("،") ? [f, f.replace(/\s*،\s*/g, ", "), f.replace(/\s*،\s*/g, ","), f.replace(/\s*،\s*/g, " ")] : [f])),
  );
}

/** The French spellings of the transliteration: ch for sh, ou for u. */
const french = (s) =>
  s
    .replace(/sh/g, "ch")
    .replace(/Sh/g, "Ch")
    .replace(/(?<!o)u+/g, "ou")
    .replace(/(?<!O)Uu*/g, "Ou");

/** A transliteration: as written, then as an ASCII keyboard types it. */
function latinVariants(answer, locale) {
  const written = tidy(answer);
  const hyphens = (s) => (s.includes("-") ? [s, s.replace(/-/g, " "), s.replace(/-/g, "")] : [s]);
  const ascii = (long, apostrophe) =>
    [...written]
      .map((c) => {
        if (DOTTED[c]) return DOTTED[c];
        if (LONG[c]) return long === "double" ? LONG[c] + LONG[c].toLowerCase() : LONG[c];
        if (c === "ʿ" || c === "ʾ") return apostrophe;
        return c;
      })
      .join("");
  const plain = [ascii("single", "'"), ascii("single", ""), ascii("double", "'"), ascii("double", "")];
  const forms = [written, ...plain, ...(locale === "fr" ? plain.map(french) : [])];
  return unique(forms.flatMap(hyphens).map((s) => s.replace(/\s+/g, " ").trim()));
}

/** Every way to type one accepted answer, the answer itself first. `locale` is the language the course is taught in. */
export function variantsOf(answer, locale = "en") {
  return ARABIC.test(answer) ? arabicVariants(answer) : latinVariants(answer, locale);
}

/** The accepted answers, each followed by its variants, without repeats. */
export function expandAnswers(answers, locale = "en") {
  return unique(answers.flatMap((a) => variantsOf(a, locale)));
}

export const TAA_MARBUTA_HINT = "Almost: the word ends in ة (taa marbuta, the \"tied t\"), with its two dots. ه is the letter *hāʾ*.";
export const ALIF_MAQSURA_HINT = "Almost: at the end of this word the letter is ى (alif maqsura, no dots), said *ā*. ي with two dots below is *yāʾ*.";
export const YAA_HINT = "Almost: at the end of this word the letter is ي (*yāʾ*) with its two dots. ى without dots is alif maqsura, said *ā*. (Egyptian print often leaves the dots off; this course writes them.)";

/** The same hints in French, for the course taught in French (with its non-breaking spaces). */
export const FRENCH_HINTS = {
  taa: "Presque\u00a0: le mot finit par ة (*tāʾ marbūṭa*, le «\u00a0t lié\u00a0»), avec ses deux points. ه est la lettre *hāʾ*.",
  maqsura: "Presque\u00a0: à la fin de ce mot, la lettre est ى (*alif maqṣūra*, sans points), qui se dit *ā*. ي, avec deux points dessous, est *yāʾ*.",
  yaa: "Presque\u00a0: à la fin de ce mot, la lettre est ي (*yāʾ*), avec ses deux points. ى, sans points, est *alif maqṣūra*, qui se dit *ā*. (En Égypte, on imprime souvent ى sans points pour les deux\u202f; ce cours les distingue.)",
};
const HINTS = { en: { taa: TAA_MARBUTA_HINT, maqsura: ALIF_MAQSURA_HINT, yaa: YAA_HINT }, fr: FRENCH_HINTS };

/** Kind hints for a final ة typed as ه, and a final ى or ي typed as the other, in the unvocalised answers. */
function spellingHints(answers, locale) {
  const hints = HINTS[locale];
  const bare = unique(answers.filter((a) => ARABIC.test(a)).map((a) => tidy(a).replace(MARKS, "").normalize("NFC")));
  const out = [];
  for (const a of bare) {
    const taa = a.replace(/ة(?=\s|$)/g, "ه");
    if (taa !== a) out.push({ match: taa, message: hints.taa });
    const maqsura = a.replace(/ى(?=\s|$)/g, "ي");
    if (maqsura !== a) out.push({ match: maqsura, message: hints.maqsura });
    const yaa = a.replace(/ي(?=\s|$)/g, "ى");
    if (yaa !== a) out.push({ match: yaa, message: hints.yaa });
  }
  return out;
}

/** Feedback widened like the answers (one entry per variant), then the spelling hints; none that an accepted answer would shadow. */
export function expandFeedback(feedback, answers, locale = "en") {
  const key = (s) => s.normalize("NFC").trim().replace(/\s+/g, " ").toLowerCase();
  const accepted = new Set(answers.map(key));
  const seen = new Set();
  const out = [];
  const add = (f) => {
    const k = key(f.match);
    if (!f.match || seen.has(k) || accepted.has(k)) return;
    seen.add(k);
    out.push(f);
  };
  for (const f of feedback) for (const match of variantsOf(f.match, locale)) add({ match, message: f.message });
  for (const f of spellingHints(answers, locale)) add(f);
  return out;
}

export const isArabic = (ex) => ex.type === "text" && typeof ex.lang === "string" && /^ar\b/.test(ex.lang);

/** An exercises file with every Arabic typed answer and its feedback expanded. */
export function expandFile(file, locale = "en") {
  return {
    ...file,
    exercises: file.exercises.map((ex) => {
      if (!isArabic(ex)) return ex;
      const answers = expandAnswers(ex.answers, locale);
      const out = { ...ex, answers };
      const feedback = expandFeedback(ex.feedback ?? [], answers, locale);
      if (feedback.length || ex.feedback) out.feedback = feedback;
      return out;
    }),
  };
}

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
/** The courses that teach Arabic, and the language each is taught in. */
export const COURSES = { arabic: "en", arabe: "fr" };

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
  const args = process.argv.slice(2);
  const check = args.includes("--check");
  const only = args.filter((a) => !a.startsWith("--"));
  let stale = 0;
  for (const [course, locale] of Object.entries(COURSES)) {
    const dir = path.join(ROOT, "content/lingua", course, "lessons");
    for (const slug of fs.readdirSync(dir).sort()) {
      if (only.length && !only.includes(slug)) continue;
      const p = path.join(dir, slug, "exercises.json");
      if (!fs.existsSync(p)) continue;
      const before = fs.readFileSync(p, "utf8");
      const after = stringify(expandFile(JSON.parse(before), locale));
      if (after === before) continue;
      stale++;
      if (check) console.error(`not expanded: ${path.relative(ROOT, p)}`);
      else fs.writeFileSync(p, after);
    }
  }
  if (check && stale) process.exit(1);
  if (!check) console.log(`expanded ${stale} file(s)`);
}
