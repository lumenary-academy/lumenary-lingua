/**
 * Typed answers for vocabulary practice ("Write": the learner sees a meaning and types the word). Every
 * word of a lesson's vocab.json (scripts/vocab-extract.mjs) is widened to the ways a learner may fairly
 * type it, with the course's own rules, the same ones its exercises use:
 *
 * - Chinese (scripts/zh-answers.mjs): the characters, and the word's pinyin with tone marks or tone
 *   numbers, joined or spaced syllable by syllable.
 * - Japanese (scripts/ja-answers.mjs): the word as written, in kana alone (its reading), every mix of
 *   kanji and kana for each kanji word, and its romaji where the lesson gives it.
 * - Russian (scripts/ru-answers.mjs): without stress marks, ё as е; at A1, the course's transliteration.
 * - Arabic (scripts/ar-answers.mjs): with or without the harakat; the transliteration where the lesson
 *   gives it, as an ASCII keyboard types it (and, taught in French, as French spells it: choukran).
 * - Hindi (scripts/hi-answers.mjs): the spellings standard Hindi accepts; the romanisation where the
 *   lesson gives it.
 *
 * And for every course: an optional part in brackets (cerca (de)) typed or left out, and the ellipsis of
 * a frame (如果 … 就, si…, entonces…) typed as … or ..., or left out. @lumenary/core's checkText then
 * ignores case, spacing and the punctuation that ends a phrase, and tells a learner who missed only
 * an accent so.
 *
 * Write accepts every word of the course that shares the meaning shown (the regional forms of a row
 * among them), each widened the same way: `acceptedByMeaning`.
 */
import { variantsOf as zhVariants } from "./zh-answers.mjs";
import { variantsOf as jaVariants } from "./ja-answers.mjs";
import { variantsOf as ruVariants } from "./ru-answers.mjs";
import { variantsOf as arVariants } from "./ar-answers.mjs";
import { variantsOf as hiVariants } from "./hi-answers.mjs";

const primary = (tag) => tag.toLowerCase().split("-")[0];
const HAN = /[\p{Script=Han}々〆ヶ]/u;
const KANA_RUN = /^[\p{Script=Hiragana}\p{Script=Katakana}ー]+$/u;

/** The forms @lumenary/core's checkText would read alike counted once (it ignores case, spacing and a final mark). */
export const answerKey = (s) =>
  s
    .normalize("NFC")
    .replace(/[’‘`´]/g, "'")
    .trim()
    .replace(/^[¿¡"'\s]+|[.!?…"'\s。．？！؟۔।॥]+$/gu, "")
    .replace(/\s+([,;:])/g, "$1")
    .replace(/\s+/g, " ")
    .toLocaleLowerCase();

const unique = (xs) => {
  const seen = new Set();
  return xs.filter((x) => {
    const k = answerKey(x);
    if (!k || seen.has(k)) return false;
    seen.add(k);
    return true;
  });
};

/** A word with optional parts in brackets (cerca (de)) and frame ellipses (如果 … 就), as it may be typed. */
export function looseForms(text) {
  const out = [text];
  if (/[(（][^()（）]+[)）]/u.test(text)) {
    out.push(text.replace(/[(（]([^()（）]+)[)）]/gu, "$1").replace(/\s+/g, " ").trim());
    out.push(text.replace(/\s*[(（][^()（）]+[)）]\s*/gu, " ").replace(/\s+/g, " ").trim());
  }
  for (const t of [...out])
    if (/…|\.\.\./u.test(t.replace(/(…|\.\.\.)\s*$/u, ""))) {
      out.push(t.replace(/\s*(…|\.\.\.)\s*/gu, "…"), t.replace(/\s*(…|\.\.\.)\s*/gu, " … "), t.replace(/\s*(…|\.\.\.)\s*/gu, "..."), t.replace(/\s*(…|\.\.\.)\s*/gu, " ").trim());
    }
  return unique(out.filter(Boolean));
}

/**
 * A Japanese word with its reading in the brackets ja-answers.mjs reads (増加[ぞうか]する), so that it is
 * widened to kanji, kana and their mixes. The reading may cover the whole word (小さい ちいさい) or only
 * its kanji (増加する ぞうか); null when the two cannot be lined up.
 */
export function bracketed(word, reading) {
  if (!reading || !HAN.test(word)) return null;
  // runs of kanji and of kana: 頭を下げる → 頭 | を | 下 | げる
  const runs = word.match(/[\p{Script=Han}々〆ヶ]+|[^\p{Script=Han}々〆ヶ]+/gu) ?? [];
  if (runs.some((r) => !HAN.test(r) && !KANA_RUN.test(r))) return null;
  const pattern = new RegExp(`^${runs.map((r) => (HAN.test(r) ? "(.+?)" : r.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))).join("")}$`, "u");
  const tail = runs.at(-1) && !HAN.test(runs.at(-1)) ? runs.at(-1) : "";
  for (const r of [reading, reading + tail]) {
    const m = r.match(pattern);
    if (!m) continue;
    let g = 1;
    return runs.map((run) => (HAN.test(run) ? `${run}[${m[g++]}]` : run)).join("");
  }
  return null;
}

/** Every way to type one word of a course whose language is `learn`, at `level` (a1 … c2); `locale` is the language it is taught in. */
export function acceptedForms(word, learn, level, locale = "en") {
  const lang = primary(learn);
  const forms = looseForms(word.word);
  let out;
  if (lang === "zh") out = [...forms.flatMap(zhVariants), ...(word.roman ? looseForms(word.roman).flatMap(zhVariants) : [])];
  else if (lang === "ja") {
    const b = bracketed(word.word, word.reading);
    out = [...forms.flatMap(jaVariants), ...(b ? jaVariants(b) : word.reading ? jaVariants(word.reading) : []), ...(word.roman ? looseForms(word.roman).flatMap(jaVariants) : [])];
  } else if (lang === "ru") out = forms.flatMap((f) => ruVariants(f, { a1: level === "a1" }));
  else if (lang === "ar") out = [...forms, ...(word.roman ? looseForms(word.roman) : [])].flatMap((f) => arVariants(f, locale));
  else if (lang === "hi") out = [...forms.flatMap(hiVariants), ...(word.roman ? looseForms(word.roman).flatMap(hiVariants) : [])];
  else out = forms;
  return unique([word.word, ...out]);
}

/** A meaning as compared for synonyms: case, spacing and a final full stop aside. */
export const meaningKey = (m) => answerKey(m.replace(/\*+/g, ""));

/**
 * For each meaning of a course (`words`: every word of every lesson, with its level), every accepted
 * form of every word that has it: Write accepts any of them.
 */
export function acceptedByMeaning(words, learn) {
  const out = new Map();
  for (const w of words) {
    const k = meaningKey(w.meaning);
    out.set(k, unique([...(out.get(k) ?? []), ...acceptedForms(w, learn, w.level)]));
  }
  return out;
}
