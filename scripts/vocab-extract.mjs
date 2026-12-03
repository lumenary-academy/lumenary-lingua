/**
 * Vocabulary from the lessons: every lesson's word tables, read by rule into one vocab.json beside the
 * lesson (content/lingua/<course>/lessons/<slug>/vocab.json), for the vocabulary practice pages.
 * Deterministic: no network, no AI, the same output for the same lessons.
 *
 * A word is a row of a Markdown table in lesson.mdx. Its word or phrase is the `<Say lang="…">` cell in
 * the language the course teaches, and its meaning the plain cell, in the language the course is taught
 * in, that the table pairs with it. A table is read when:
 *
 * - one column (the word column) is mostly `<Say>` cells in the language learned, with nothing beside
 *   them but a reading: pinyin, kana or a transliteration, in italics, after a line break or in
 *   brackets;
 * - another column (the meaning column) is plain text. Columns headed as readings (Pinyin, Romaji,
 *   Reading, Latin letters…) give a word its reading instead, and columns headed as notes or examples
 *   are left out. Of the plain columns left, one whose header names a meaning or the teaching language
 *   is preferred, then the nearest one.
 *
 * Two word columns are read only when each has a meaning column of its own (Arabic | English | Arabic |
 * English), or when they are the same word in two regions (Brazil | Portugal, Mainland | Taiwan: the
 * `<Say>` tags name a different region in each column): each form then keeps its region, so practice
 * shows it and accepts both. Otherwise two word columns make a paradigm or a contrast (conjugations,
 * declensions, right and wrong), and the table is skipped. A cell holding several phrases
 * (`<Say>gracias</Say> / <Say>muchas gracias</Say> | thank you / thank you very much`) gives one word
 * each, paired with the meaning's parts when it has as many, sharing the meaning otherwise.
 *
 * Rows are skipped, and counted by reason, when the phrase is a sentence (more than five words, or a
 * full sentence ending in a full stop), when the meaning is missing or long (more than about ten
 * words: an explanation, not a meaning), or when the cell mixes the phrase with explanation. A word
 * already found earlier in the lesson is not repeated.
 *
 * Each course may have content/lingua/<course>/vocab-overrides.json, for what the rules get wrong:
 *
 *   { "skipTables": { "<slug>": ["| Header | Row |", …] },   tables to leave out, by their header row
 *     "exclude": { "<slug>": ["word", …], "*": ["word", …] },   words to leave out ("*": in every lesson)
 *     "meaning": { "<slug>": { "word": "the meaning to use" } } }
 *
 *   node scripts/vocab-extract.mjs                  write every course's vocab.json files, and print a summary
 *   node scripts/vocab-extract.mjs <course> …       only these courses
 *   node scripts/vocab-extract.mjs --check          exit 1 if any vocab.json is missing or out of date
 *   node scripts/vocab-extract.mjs --show <course>  print the course's words, lesson by lesson
 *   node scripts/vocab-extract.mjs --skipped <course> [reason]  print the rows skipped
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
export const CONTENT = path.join(ROOT, "content/lingua");

/* ---------- Reading the tables ---------- */

/** The Markdown tables of a lesson, outside code fences: their header cells and rows of cells. */
export function tablesOf(mdx) {
  const out = [];
  const lines = mdx.split("\n");
  let fence = false;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (/^\s*(```|~~~)/.test(line)) fence = !fence;
    if (fence) continue;
    if (!/^\s*\|/.test(line) || !/^\s*\|?\s*:?-{3,}/.test(lines[i + 1] ?? "")) continue;
    const header = cellsOf(line);
    const rows = [];
    let j = i + 2;
    for (; j < lines.length && /^\s*\|/.test(lines[j]); j++) rows.push(cellsOf(lines[j]));
    out.push({ line: i + 1, header, rows });
    i = j - 1;
  }
  return out;
}

/** A table row's cells: split at unescaped pipes, outside `<Say>` tags. */
function cellsOf(line) {
  let s = line.trim();
  if (s.startsWith("|")) s = s.slice(1);
  if (s.endsWith("|") && !s.endsWith("\\|")) s = s.slice(0, -1);
  const cells = [];
  let cur = "";
  for (let i = 0; i < s.length; i++) {
    if (s[i] === "\\" && s[i + 1] === "|") {
      cur += "|";
      i++;
    } else if (s[i] === "|") {
      cells.push(cur.trim());
      cur = "";
    } else cur += s[i];
  }
  cells.push(cur.trim());
  return cells;
}

const SAY = /<Say\s+lang="([^"]+)"\s*>([\s\S]*?)<\/Say>/g;
const BR = /<br\s*\/?>/gi;
const KANA = /^[\p{Script=Hiragana}\p{Script=Katakana}ー・〜～]+$/u;
const HAN = /\p{Script=Han}/u;
const IPA = /\/[^/\s][^/]*[ˈˌːəɪʊæɑɒʃʒθðŋɜʌɔɛɐʔ][^/]*\//u;
const primary = (tag) => tag.toLowerCase().split("-")[0];
/** The script a language is written in, as far as these courses need: Latin unless listed. */
const scriptOf = (tag) => ({ zh: "Hani", ja: "Jpan", ar: "Arab", ru: "Cyrl", hi: "Deva", bn: "Beng" })[primary(tag)] ?? "Latn";
const regionOf = (tag) => {
  const m = tag.match(/-([A-Za-z]{2}|\d{3})$/);
  return m ? m[1].toUpperCase() : undefined;
};

/** Markdown and tags removed from a cell's text: emphasis, code, links, line breaks, other tags. */
export function plainText(s) {
  return s
    .replace(SAY, "$2")
    .replace(BR, " ")
    .replace(/<[^>]+>/g, "")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/(^|[^\p{L}\p{N}*])\*([^*]+)\*(?![\p{L}\p{N}])/gu, "$1$2")
    .replace(/(^|[^\p{L}\p{N}_])_([^_]+)_(?![\p{L}\p{N}])/gu, "$1$2")
    .replace(/`([^`]*)`/g, "$1")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim();
}

/** Words joining alternatives in a cell, in the courses' teaching languages. */
const JOINERS = new Set(["or", "o", "ou", "u", "или", "أو", "او", "或", "或者", "या", "বা", "অথবা", "কিংবা", "au", "atau", "oder", "ama"]);

/**
 * One cell, read against the language learned: its phrases in that language (`says`, each with its tag
 * and the separator before the next), what stands beside them (romanisations in italics, kana readings,
 * bracketed notes), and whether anything else is left (`heavy`: the cell explains rather than names).
 */
function readCell(cell, learn) {
  const says = [];
  const seps = [];
  let last = 0;
  let foreign = 0;
  const rest = [];
  for (const m of cell.matchAll(SAY)) {
    const between = cell.slice(last, m.index);
    if (primary(m[1]) === primary(learn)) {
      if (says.length) seps.push(between);
      else rest.push(between);
      says.push({ lang: m[1], text: m[2].trim() });
    } else {
      foreign++;
      rest.push(between + m[2]);
    }
    last = m.index + m[0].length;
  }
  rest.push(cell.slice(last));
  // what stands between the phrases counts as residue too
  let residue = [...rest, ...seps].join(" ").replace(BR, " ");
  const romans = [];
  const readings = [];
  // Italics beside a phrase in another script are its romanisation (pinyin, romaji, a transliteration);
  // beside a phrase in Latin letters they are words like any other.
  const romanised = !["Latn"].includes(scriptOf(learn));
  residue = residue.replace(/\*([^*]+)\*/g, (all, x) => {
    if (!romanised) return ` ${x} `;
    romans.push(x.trim());
    return " ";
  });
  residue = residue.replace(/[(（]([^)）]*)[)）]/g, (_, x) => {
    const inner = x.trim();
    if (KANA.test(inner.replace(/\s/g, ""))) readings.push(inner);
    else if (/^[\p{Script=Latin}\p{M}'’\s-]+$/u.test(inner) && !/\b(or|and)\b/.test(inner) && inner.split(/\s+/).length <= 3) {
      // a bracketed note such as (Lisbon) or a romanisation; neither is part of the phrase
    } else return ` ¶${inner}¶ `;
    return " ";
  });
  const tokens = residue
    .split(/[\s/·,;、，|:：\-–—…]+/u)
    .map((t) => t.trim())
    .filter(Boolean);
  const left = [];
  for (const tok of tokens) {
    if (KANA.test(tok)) readings.push(tok);
    else if (JOINERS.has(tok.toLowerCase())) continue;
    else left.push(tok);
  }
  return { says, seps, romans, readings, foreign, ipa: IPA.test(cell), heavy: left.length > 0, text: plainText(cell) };
}

/* ---------- Header words ---------- */

const headerText = (s) => plainText(s).toLowerCase();
const has = (header, list) => {
  const h = headerText(header);
  return list.some((k) => (/^[a-z ]+$/.test(k) ? new RegExp(`(^|[^a-z])${k}([^a-z]|$)`).test(h) : h.includes(k)));
};
/** Headers of a reading column: the word in another script (pinyin, kana, a transliteration), which practice may accept. */
const READING_HEADERS = ["pinyin", "romaji", "rōmaji", "reading", "readings", "latin letters", "transliteration", "roman", "said", "kana", "furigana", "拼音", "读法", "يُقرأ", "تُقرأ", "transcription", "transcripción", "translittération", "se lee", "leído", "lu", "se lit"];
/** Headers of a column about how a word sounds: neither its meaning nor a reading. */
const SOUND_HEADERS = ["sounds like", "sound like", "sound", "heard", "how it is usually heard", "said as", "pronunciation", "pronounced", "ipa", "stress", "syllables", "rhymes", "发音", "音标", "读音", "重读", "重音", "音节", "النطق", "نطق", "يُنطق", "اللفظ", "prononciation", "pronunciación", "pronúncia", "se pronuncia", "उच्चारण", "উচ্চারণ", "matamshi", "sauti", "pelafalan", "dilafalkan", "bunyi", "terdengar", "pronuncia-se", "soa como", "como soa", "произношение", "звучит", "как слышно", "ударение"];
/** Headers of a column about how words sound: a pronunciation table. */
const PRONUNCIATION_HEADERS = ["meaning of the other word", "heard roughly"];
/** Headers of a notes column: never the meaning. */
const NOTES_HEADERS = ["what it implies", "what it does", "what it sounds like", "what it suggests", "what it is", "difference", "source", "season", "clue", "how you know", "tried by", "ce qu’il exprime", "ce qu'il exprime", "effect", "effet", "efecto", "效果", "الملاحظة", "mtego", "note", "notes", "usage", "use", "used", "uses", "when", "register", "example", "examples", "why", "from", "origin", "comment", "context", "who", "where", "tip", "用法", "说明", "备注", "例句", "例子", "注意", "什么时候", "场合", "语域", "ملاحظات", "ملاحظة", "الاستعمال", "الاستخدام", "متى", "مثال", "أمثلة", "notas", "nota", "uso", "ejemplo", "ejemplos", "cuándo", "registro", "remarques", "remarque", "exemple", "exemples", "quand", "टिप्पणी", "उदाहरण", "प्रयोग", "कब", "টীকা", "উদাহরণ", "ব্যবহার", "খেয়াল করুন", "কখন", "maelezo", "mfano", "mifano", "matumizi", "lini", "observação", "observações", "exemplo", "exemplos", "quando", "registro", "contexto", "efeito", "por que", "comentário", "onde", "diferença", "catatan", "contoh", "kapan", "pemakaian", "penjelasan", "mengapa", "asal", "konteks", "efek", "perbedaan", "примечани", "пример", "когда", "заметк", "пояснени", "контекст", "где говорят", "разница"];
/** Headers of a meaning column: the teaching language's name, or "meaning". */
const MEANING_HEADERS = ["english", "meaning", "means", "translation", "gloss", "in english", "中文", "意思", "意义", "含义", "汉语", "翻译", "العربية", "بالعربية", "المعنى", "معنى", "معناها", "الترجمة", "español", "significado", "significa", "traducción", "en español", "français", "sens", "signification", "traduction", "en français", "हिन्दी", "हिंदी", "अर्थ", "मतलब", "বাংলা", "অর্থ", "মানে", "kiswahili", "maana", "tafsiri", "kwa kiswahili", "português", "em português", "sentido", "tradução", "indonesia", "bahasa indonesia", "arti", "artinya", "makna", "terjemahan", "русский", "по-русски", "значение", "перевод"];
/** A first header naming persons or cases: a paradigm. */
const PARADIGM_HEADERS = ["person", "pronoun", "persona", "pronombre", "subject", "sujeto", "主语", "人称", "代词", "الضمير", "الفاعل", "sujet", "pronom", "personne", "सर्वनाम", "कर्ता", "সর্বনাম", "কর্তা", "kiwakilishi", "nafsi", "case", "падеж", "格", "tense", "tiempo", "时态", "الزمن", "temps", "काल", "wakati", "pronome", "pessoa", "sujeito", "tempo", "kata ganti", "subjek", "kala", "лицо", "местоимение", "подлежащее", "время"];
/** A header naming characters or letters, not words: a script table. */
const SCRIPT_HEADERS = ["simplified", "traditional", "简体", "繁体", "kanji", "kana", "letter", "letters", "character", "characters", "hiragana", "katakana", "字母", "汉字", "الحرف", "الحروف", "letra", "letras", "lettre", "lettres", "अक्षर", "वर्ण", "অক্ষর", "হরফ", "herufi", "huruf", "radical", "stroke", "tone", "tones", "буква", "буквы"];
/** A header marking a column of mistakes or of what is not said. */
const WRONG_HEADERS = ["✗", "✘", "wrong", "incorrect", "not ", "avoid", "错误", "不说", "خطأ", "لا يُقال", "incorrecto", "no se dice", "faux", "on ne dit pas", "गलत", "ভুল", "si sahihi", "makosa", "errado", "não se diz", "não diga", "salah", "keliru", "jangan", "hindari", "неверно", "не говорят", "так не говорят", "ошибка"];

/* ---------- Words from a table ---------- */

const CJK_LIMIT = { zh: 8, ja: 12 };
const isCjk = (learn) => primary(learn) in CJK_LIMIT;

/** Why a phrase is not a vocabulary item, or null. */
function phraseProblem(text, learn) {
  const t = text.replace(/[¿¡]/g, "").trim();
  if (!t) return "no-word";
  if (isCjk(learn)) {
    const chars = [...t.replace(/[\s。．！？!?、，,…〜～・「」『』（）()]/gu, "")];
    if (chars.length > CJK_LIMIT[primary(learn)]) return "sentence";
    if (/[。．][^。．]*\S/u.test(t) || (/[。．]$/u.test(t) && chars.length > 4)) return "sentence";
    return null;
  }
  const n = t.split(/\s+/).length;
  if (n > 5) return "sentence";
  if (/[.!?][\s"»”]+\S/u.test(t)) return "sentence";
  if (/[^.]\.$/.test(t) && n >= 2 && !/\b(etc|Sr|Sra|Dr|Mr|Mrs|St|p\. ej|i\.e|e\.g)\.$/i.test(t)) return "sentence";
  return null;
}

/** Why a meaning is not a short gloss, or null. */
function meaningProblem(text, locale) {
  if (!text || text === "—" || text === "-" || text === "–") return "no-meaning";
  if (/^(zh|ja)/.test(locale)) return [...text.replace(/\s/g, "")].length > 24 ? "long-meaning" : null;
  const n = text.split(/\s+/).length;
  if (n > 10 || text.length > 70) return "long-meaning";
  return null;
}

/** Splits at a separator, but not inside brackets. */
function splitOutside(text, sep) {
  const parts = [];
  let depth = 0;
  let cur = "";
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if ("(（[".includes(ch)) depth++;
    if (")）]".includes(ch)) depth = Math.max(0, depth - 1);
    if (depth === 0 && text.startsWith(sep, i)) {
      parts.push(cur);
      cur = "";
      i += sep.length - 1;
    } else cur += ch;
  }
  parts.push(cur);
  return parts.map((p) => p.trim()).filter(Boolean);
}

/**
 * The meaning of each of `count` phrases that one cell holds, split at the separator that stands
 * between the phrases (/, ·, ;, a comma), outside brackets: one part each when there are as many parts
 * as phrases; when there are fewer (México · mexicano · mexicana | Mexico · Mexican), one each for the
 * first, and the last part for the rest. Null: they share the whole meaning.
 */
function splitMeaning(meaning, count, seps) {
  if (count < 2) return null;
  const kinds = [...new Set(seps.map((s) => plainText(s).replace(/\s+/g, " ").trim()).filter((s) => /^[/·;,،、，；]$/.test(s)))];
  if (kinds.length !== 1) return null;
  const sep = kinds[0];
  const variants = sep === "," ? [",", "，", "،"] : sep === ";" ? [";", "；"] : sep === "،" ? ["،", ","] : sep === "、" ? ["、", "，"] : [sep];
  for (const s of variants) {
    const parts = splitOutside(meaning, s);
    if (parts.length === count) return parts;
    if (parts.length >= 2 && parts.length < count && (sep === "·" || sep === "/")) return [...parts.slice(0, -1), ...Array(count - parts.length + 1).fill(parts.at(-1))];
  }
  return null;
}

/** Normalised for comparison: case, spacing, end punctuation, Spanish opening marks. */
export const norm = (s) =>
  s
    .normalize("NFC")
    .replace(/[¿¡]/g, "")
    .replace(/[.!?。．！？…؟]+$/u, "")
    .replace(/\s+/g, " ")
    .trim()
    .toLocaleLowerCase();

/** A phoneme or IPA transcription between slashes: /p/, /θruː/. */
const PHONEME = /(^|[\s(（])\/[^/\s][^/]{0,15}\//u;
/** The script a meaning in the teaching language must use, for teaching languages with their own. */
const TEACHING_SCRIPT = { "zh-Hans": /\p{Script=Han}/u, ar: /\p{Script=Arabic}/u, hi: /\p{Script=Devanagari}/u, bn: /\p{Script=Bengali}/u, ru: /\p{Script=Cyrillic}/u };

function columnStats(table, learn) {
  const ncol = Math.max(table.header.length, ...table.rows.map((r) => r.length));
  const stats = [];
  for (let c = 0; c < ncol; c++) {
    let target = 0;
    let mixed = 0;
    let plain = 0;
    let filled = 0;
    let phonemes = 0;
    const regions = new Map();
    for (const row of table.rows) {
      const cell = row[c] ?? "";
      if (!plainText(cell)) continue;
      filled++;
      const r = readCell(cell, learn);
      if (r.says.length === 0) plain++;
      else if (r.heavy || r.ipa) mixed++;
      else target++;
      if (PHONEME.test(plainText(cell))) phonemes++;
      for (const s of r.says) regions.set(regionOf(s.lang) ?? "", (regions.get(regionOf(s.lang) ?? "") ?? 0) + 1);
    }
    const total = [...regions.values()].reduce((a, b) => a + b, 0);
    const [region, count] = [...regions].sort((a, b) => b[1] - a[1])[0] ?? ["", 0];
    stats.push({ c, header: table.header[c] ?? "", filled, target, mixed, plain, phonemes, region: total && count / total >= 0.8 ? region : "" });
  }
  return stats;
}

/** The text of a phrase: Markdown removed. */
const phraseText = (s) => plainText(s).replace(/\s+/g, " ").trim();

/** A meaning cleaned for practice: Markdown removed, rating dots and IPA in brackets dropped. */
function cleanMeaning(cell) {
  return plainText(cell)
    .replace(/[●○]+/g, "")
    .replace(/[(（][^()（）]*\/[^/\s][^/]*\/[^()（）]*[)）]/gu, "")
    .replace(/\s+/g, " ")
    .trim();
}

/** The script of a language learned, when it is not the Latin alphabet: a meaning written in it is no meaning. */
const LEARN_SCRIPT = { zh: /\p{Script=Han}/u, ja: /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u, ar: /\p{Script=Arabic}/u, ru: /\p{Script=Cyrillic}/u, hi: /\p{Script=Devanagari}/u };
const LATIN = /\p{Script=Latin}/u;

/** Without its bracketed parts. */
const unbracketed = (s) => s.replace(/[(（][^()（）]*[)）]/gu, "").trim();

/** Two words that are forms of one (mexicano, mexicana; un étudiant, une étudiante; пенсионе́р, пенсионе́рка): their last words share a stem. */
function sameStem(a, b) {
  const last = (w) => [...w.split(/\s+/).at(-1).normalize("NFD").replace(/\p{M}/gu, "").toLowerCase()];
  const x = last(a);
  const y = last(b);
  let n = 0;
  while (n < x.length && n < y.length && x[n] === y[n]) n++;
  return n >= 3 && n >= Math.min(x.length, y.length) - 3;
}

/**
 * One phrase split into the words it lists, each with its meaning: always at " / " (плати́ть / заплати́ть,
 * sharing the meaning), and at commas when the meaning lists as many (брат, сестра́ | brother, sister:
 * one each) or the words are forms of one (un étudiant, une étudiante | student: sharing it). A phrase with sentence
 * punctuation (Zahlen, bitte!) is never split at its commas. (When both hold, the meaning's parts win:
 * o namorado, a namorada | boyfriend, girlfriend.)
 */
function explode(text, meaning) {
  if (/\s\/\s/.test(text)) return text.split(/\s+\/\s+/).map((p) => p.trim()).filter(Boolean).map((p) => ({ text: p, meaning }));
  const commas = text.split(/\s*[,，、]\s*/).map((p) => p.trim()).filter(Boolean);
  if (commas.length > 1 && !/[!?¡¿.…！？。]/u.test(text) && commas.every((p) => p.split(/\s+/).length <= 3 && /\p{L}/u.test(p))) {
    const parts = splitOutside(meaning, ",");
    if (parts.length === commas.length) return commas.map((p, i) => ({ text: p, meaning: parts[i] }));
    if (commas.every((p) => sameStem(p, commas[0]))) return commas.map((p) => ({ text: p, meaning }));
  }
  return [{ text, meaning }];
}

/** A reading or romanisation given once for several words, split to one each; null when it does not split evenly. */
function splitReading(text, count) {
  if (!text) return null;
  if (count === 1) return [text];
  for (const s of [" / ", "/", " · ", "·", ", ", "，", "、", "; "]) {
    const parts = text.split(s).map((p) => p.trim()).filter(Boolean);
    if (parts.length === count) return parts;
  }
  return null;
}

/**
 * The words of one table, and the rows skipped with their reasons. `course` is { learn, locale }.
 * Each word: { word, meaning, lang, reading?, roman?, region? }.
 */
export function wordsOfTable(table, course) {
  const { learn, locale } = course;
  const skipped = [];
  const live = table.rows.filter((row) => row.some((c) => plainText(c)));
  const skipAll = (reason) => {
    for (const row of live) skipped.push({ reason, row });
    return { words: [], skipped };
  };
  if (live.length === 0) return { words: [], skipped };
  const stats = columnStats(table, learn);
  const isTarget = (s) => s.filled > 0 && s.target / s.filled >= 0.5;
  // A column of examples is never the word column, even when its examples are phrases to say.
  const targets = stats.filter((s) => isTarget(s) && !has(s.header, NOTES_HEADERS));
  const h0 = table.header[0] ?? "";
  if (targets.length === 0) {
    if (stats.some(isTarget)) return skipAll("examples");
    return skipAll(stats.some((s) => s.filled && (s.target + s.mixed) / s.filled >= 0.5) ? "mixed" : "no-word-column");
  }
  // Tables about sounds, letters and characters; paradigms; right and wrong; examples of a rule
  if (stats.some((s) => s.phonemes > 0 && s.phonemes / s.filled >= 0.3) || has(h0, ["sound", "sounds", "vowel", "consonant", "spelling", "written", "字母", "元音", "辅音", "写法", "الصوت", "يُكتب", "sonido", "som", "escrito", "son", "écrit", "ध्वनि", "लिखा", "ধ্বনি", "sauti", "bunyi", "ejaan", "звук", "пишется"]) || table.header.some((h) => has(h, PRONUNCIATION_HEADERS)))
    return skipAll("pronunciation");
  if (targets.some((s) => has(s.header, SCRIPT_HEADERS)) || has(h0, SCRIPT_HEADERS)) return skipAll("characters");
  if (has(h0, PARADIGM_HEADERS)) return skipAll("paradigm");
  if (stats.some((s) => has(s.header, WRONG_HEADERS) && s.target + s.mixed > 0)) return skipAll("contrast");

  const readingCols = stats.filter((s) => !isTarget(s) && has(s.header, READING_HEADERS) && !has(s.header, MEANING_HEADERS));
  const notesCols = stats.filter((s) => !isTarget(s) && !readingCols.includes(s) && (has(s.header, NOTES_HEADERS) || has(s.header, SOUND_HEADERS)));
  const candidates = stats.filter((s) => !isTarget(s) && !readingCols.includes(s) && !notesCols.includes(s) && s.filled > 0 && s.plain / s.filled >= 0.5);

  // Each word column's meaning column: one headed as the meaning, else the nearest to its right
  // (before the next word column); a column to its left only when its header names the meaning.
  const pick = (t) => {
    const i = targets.indexOf(t);
    const lo = i > 0 ? targets[i - 1].c : -1;
    const hi = i < targets.length - 1 ? targets[i + 1].c : Infinity;
    const right = candidates.filter((s) => s.c > t.c && s.c < hi);
    const left = candidates.filter((s) => s.c < t.c && s.c > lo).reverse();
    return [...right, ...left].find((s) => has(s.header, MEANING_HEADERS)) ?? right[0] ?? null;
  };
  let groups;
  if (targets.length === 1) {
    const m = pick(targets[0]);
    if (!m) return skipAll("no-meaning-column");
    groups = [{ cols: [targets[0]], meaning: m }];
  } else {
    const own = targets.map(pick);
    const repeated = own.every(Boolean) && new Set(own.map((m) => m.c)).size === targets.length && new Set(targets.map((t) => headerText(t.header))).size === 1 && new Set(own.map((m) => headerText(m.header))).size === 1;
    const regions = new Set(targets.map((t) => t.region));
    const shared = own.filter(Boolean);
    if (repeated) groups = targets.map((t, i) => ({ cols: [t], meaning: own[i] }));
    else if (regions.size === targets.length && !regions.has("") && shared.length && new Set(shared.map((m) => m.c)).size === 1) groups = [{ cols: targets, meaning: shared[0], regional: true }];
    else return skipAll("paradigm");
  }

  // A table of letters, or a dialogue or text: mostly very short "words", or mostly sentences
  const all = live.flatMap((row) => groups.flatMap((g) => g.cols.flatMap((col) => readCell(row[col.c] ?? "", learn).says.map((s) => phraseText(s.text)))));
  if (!isCjk(learn) && all.length && all.filter((w) => [...w.replace(/[^\p{L}]/gu, "")].length <= 2).length / all.length >= 0.5) return skipAll("characters");
  if (all.length && all.filter((w) => phraseProblem(w, learn) === "sentence" || /:\s/.test(w)).length / all.length > 0.5) return skipAll("sentence");

  const learnScript = LEARN_SCRIPT[primary(learn)];
  const words = [];
  for (const row of live) {
    for (const g of groups) {
      const meaningCell = row[g.meaning.c] ?? "";
      const meaning = cleanMeaning(meaningCell);
      const found = [];
      let rowProblem = null;
      for (const col of g.cols) {
        const cell = row[col.c] ?? "";
        if (!plainText(cell)) continue;
        const r = readCell(cell, learn);
        if (r.says.length === 0) {
          rowProblem ??= "no-word";
          continue;
        }
        if (r.heavy || r.ipa) {
          rowProblem ??= "mixed";
          continue;
        }
        // the cell's phrases, paired with the meaning's parts when it lists as many
        const says = r.says.map((x) => ({ text: phraseText(x.text), lang: x.lang }));
        const n = says.length;
        const cellParts = g.regional ? null : splitMeaning(meaning, n, r.seps);
        const romans = r.romans.length === n ? r.romans : r.romans.length === 1 ? splitReading(r.romans[0], n) : null;
        const kana = r.readings.length === n ? r.readings : r.readings.length === 1 ? splitReading(r.readings[0], n) : null;
        const readingCell = readingCols.map((x) => plainText(row[x.c] ?? "")).find(Boolean);
        const fromColumn = readingCell ? splitReading(readingCell, n) : null;
        // A header that labels the parts (Singular · plural) makes them forms of one word: the first is the headword.
        const labels = n > 1 && !cellParts ? splitReading(plainText(col.header), n) : null;
        // Phrases in one cell that share a meaning but name different regions (en-GB / en-US) are regional.
        const cellRegional = !cellParts && n > 1 && says.every((x) => regionOf(x.lang)) && new Set(says.map((x) => regionOf(x.lang))).size === n;
        for (let i = 0; i < (labels ? 1 : n); i++) {
          const pieces = explode(says[i].text, cellParts ? cellParts[i] : meaning);
          const rs = splitReading(romans?.[i], pieces.length);
          const ks = splitReading(kana?.[i], pieces.length);
          const cs = splitReading(fromColumn?.[i], pieces.length);
          for (const [j, piece] of pieces.entries())
            found.push({ ...piece, lang: says[i].lang, roman: rs?.[j], kana: ks?.[j], column: cs?.[j], region: g.regional ? col.region : cellRegional ? regionOf(says[i].lang) : undefined });
        }
      }
      if (found.length === 0) {
        skipped.push({ reason: rowProblem ?? "no-word", row });
        continue;
      }
      const bare = unbracketed(meaning);
      const quoted = (x) => norm(x.replace(/["“”«»‘’'*]/g, "").trim());
      const inLearned = learnScript && !learnScript.test(TEACHING_SCRIPT[locale]?.source ?? "") && learnScript.test(bare);
      const mp =
        readCell(meaningCell, learn).says.length > 0 ||
        [...bare.replace(/[^\p{L}]/gu, "")].length <= 1 ||
        /^[+=→]|\s\+\s/u.test(bare) ||
        (primary(learn) === primary(locale) && found.some((f) => new RegExp(`(^|[^\\p{L}])${f.text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}([^\\p{L}]|$)`, "iu").test(bare))) ||
        found.some((f) => quoted(f.text) === quoted(bare)) ||
        inLearned ||
        (TEACHING_SCRIPT[locale] && !TEACHING_SCRIPT[locale].test(meaning))
          ? "no-meaning"
          : meaningProblem(meaning, locale);
      if (mp) {
        skipped.push({ reason: mp, row });
        continue;
      }
      // a translated example sentence beside a word, not its meaning
      if (/[。！？.!?]$/u.test(meaning) && !found.some((f) => /[.!?。！？…]$/u.test(f.text)) && !/\b(etc|e\.g|i\.e)\.$/.test(meaning)) {
        skipped.push({ reason: "sentence", row });
        continue;
      }
      const regional = new Set(found.filter((f) => f.region).map((f) => norm(f.text))).size > 1;
      for (const [i, f] of found.entries()) {
        const problem = phraseProblem(f.text, learn) ?? (/^[-〜～~]|-$/u.test(f.text) ? "affix" : null);
        if (problem) {
          skipped.push({ reason: problem, row });
          continue;
        }
        const w = { word: f.text.replace(/^([^:]+):\s.*$/u, "$1"), meaning: f.meaning, lang: f.lang };
        let reading = f.kana;
        let roman = f.roman;
        if (f.column) {
          if (KANA.test(f.column.replace(/\s/g, ""))) reading ??= f.column;
          else if (!HAN.test(f.column) && !f.column.startsWith("/") && (!learnScript || !learnScript.test(f.column))) roman ??= f.column;
        }
        if (!reading && primary(learn) === "ja" && HAN.test(f.text))
          for (const s of notesCols) {
            const lead = plainText(row[s.c] ?? "").split(/[;；,，\s(（]/)[0];
            if (lead && KANA.test(lead)) {
              reading = lead;
              break;
            }
          }
        if (reading && reading !== f.text && primary(learn) === "ja") w.reading = reading;
        // a romanisation, not an English note in italics: about as many words as the phrase (Chinese and Japanese aside)
        const count = (x) => x.trim().split(/\s+/).length;
        const plausible = roman && (isCjk(learn) || count(roman) <= Math.max(2, count(f.text) * 1.5 + 1));
        if (plausible && roman !== f.text && !PHONEME.test(roman) && LATIN.test(roman) && learnScript) w.roman = roman;
        if (regional && f.region) w.region = f.region;
        words.push(w);
      }
    }
  }
  return { words, skipped };
}

/* ---------- Courses ---------- */

export function readCourse(id) {
  return JSON.parse(fs.readFileSync(path.join(CONTENT, id, "course.json"), "utf8"));
}

export function courseIds() {
  return fs
    .readdirSync(CONTENT, { withFileTypes: true })
    .filter((d) => d.isDirectory() && fs.existsSync(path.join(CONTENT, d.name, "course.json")))
    .map((d) => d.name)
    .sort();
}

function overridesOf(id) {
  const p = path.join(CONTENT, id, "vocab-overrides.json");
  return fs.existsSync(p) ? JSON.parse(fs.readFileSync(p, "utf8")) : {};
}

/** The vocab.json of one lesson, and the rows skipped. */
export function lessonVocab(id, slug, course = readCourse(id), overrides = overridesOf(id)) {
  const mdx = fs.readFileSync(path.join(CONTENT, id, "lessons", slug, "lesson.mdx"), "utf8");
  const excluded = new Set([...(overrides.exclude?.["*"] ?? []), ...(overrides.exclude?.[slug] ?? [])].map(norm));
  const meanings = overrides.meaning?.[slug] ?? {};
  const words = [];
  const skipped = [];
  const seen = new Set();
  const skipTables = new Set((overrides.skipTables?.[slug] ?? []).map((h) => h.trim()));
  for (const table of tablesOf(mdx)) {
    const header = `| ${table.header.join(" | ")} |`;
    if (skipTables.has(header)) {
      for (const row of table.rows) skipped.push({ reason: "excluded", row, line: table.line });
      continue;
    }
    const got = wordsOfTable(table, course);
    skipped.push(...got.skipped.map((s) => ({ ...s, line: table.line })));
    for (const w of got.words) {
      const k = norm(w.word);
      if (excluded.has(k)) {
        skipped.push({ reason: "excluded", row: [w.word, w.meaning], line: table.line });
        continue;
      }
      if (seen.has(k)) {
        skipped.push({ reason: "duplicate", row: [w.word, w.meaning], line: table.line });
        continue;
      }
      seen.add(k);
      if (meanings[w.word]) w.meaning = meanings[w.word];
      words.push(w);
    }
  }
  return { file: { words }, skipped };
}

const levelOf = (course) => new Map(course.levels.flatMap((l) => l.lessons.map((s) => [s, l.id])));

/** Every lesson of a course: its slug, its level, its vocab.json and the rows skipped. */
export function courseVocab(id) {
  const course = readCourse(id);
  const overrides = overridesOf(id);
  const levels = levelOf(course);
  const lessons = course.levels.flatMap((l) => l.lessons).map((slug) => ({ slug, level: levels.get(slug), ...lessonVocab(id, slug, course, overrides) }));
  // A word written without its reading in one lesson takes the reading another lesson gives it (the first, in course order).
  const known = new Map();
  for (const l of lessons) for (const w of l.file.words) if ((w.reading || w.roman) && !known.has(w.word)) known.set(w.word, w);
  for (const l of lessons)
    for (const w of l.file.words) {
      const k = known.get(w.word);
      if (!k || w.reading || w.roman) continue;
      if (k.reading) w.reading = k.reading;
      if (k.roman) w.roman = k.roman;
    }
  for (const l of lessons) l.file.words = l.file.words.map(({ word, meaning, lang, reading, roman, region }) => ({ word, meaning, lang, ...(reading ? { reading } : {}), ...(roman ? { roman } : {}), ...(region ? { region } : {}) }));
  return lessons;
}

/** The file as written: two-space indents, one word per line. */
export function stringify(file) {
  return `{\n  "words": [${file.words.length ? "\n" + file.words.map((w) => `    ${JSON.stringify(w)}`).join(",\n") + "\n  " : ""}]\n}\n`;
}

export const vocabPath = (id, slug) => path.join(CONTENT, id, "lessons", slug, "vocab.json");

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const flag = (f) => args.includes(f);
  const named = args.filter((a) => !a.startsWith("--"));
  if (flag("--show") || flag("--skipped")) {
    const [id, reason] = named;
    for (const l of courseVocab(id)) {
      if (flag("--show")) {
        console.log(`\n## ${l.level} ${l.slug} (${l.file.words.length})`);
        for (const w of l.file.words) console.log(`  ${w.word}${w.reading ? ` [${w.reading}]` : ""}${w.roman ? ` {${w.roman}}` : ""}${w.region ? ` <${w.region}>` : ""}  =  ${w.meaning}`);
      } else
        for (const s of l.skipped) if (!reason || s.reason === reason) console.log(`${l.slug}:${s.line} ${s.reason}: ${s.row.map((c) => c.slice(0, 60)).join(" | ")}`);
    }
    process.exit(0);
  }
  const check = flag("--check");
  const ids = named.length ? named : courseIds();
  let stale = 0;
  const totals = {};
  for (const id of ids) {
    const course = readCourse(id);
    const perLevel = Object.fromEntries(course.levels.map((l) => [l.id, 0]));
    const reasons = {};
    for (const l of courseVocab(id)) {
      perLevel[l.level] += l.file.words.length;
      for (const s of l.skipped) reasons[s.reason] = (reasons[s.reason] ?? 0) + 1;
      const p = vocabPath(id, l.slug);
      const text = stringify(l.file);
      if (fs.existsSync(p) && fs.readFileSync(p, "utf8") === text) continue;
      stale++;
      if (check) console.error(`out of date: ${path.relative(ROOT, p)}`);
      else fs.writeFileSync(p, text);
    }
    totals[id] = Object.values(perLevel).reduce((a, b) => a + b, 0);
    if (!check)
      console.log(
        `${id.padEnd(11)} ${String(totals[id]).padStart(5)} words  ${Object.entries(perLevel)
          .map(([k, v]) => `${k} ${v}`)
          .join("  ")}  | skipped: ${Object.entries(reasons)
          .sort((a, b) => b[1] - a[1])
          .map(([k, v]) => `${k} ${v}`)
          .join(", ")}`,
      );
  }
  if (check && stale) {
    console.error("Run: node scripts/vocab-extract.mjs");
    process.exit(1);
  }
  if (!check) console.log(`${stale} file(s) written`);
}
