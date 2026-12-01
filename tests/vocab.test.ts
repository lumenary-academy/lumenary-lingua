/**
 * Vocabulary practice: each lesson's vocab.json is exactly what scripts/vocab-extract.mjs reads from the
 * lesson; every course has words at every level; Write accepts what each course's typed-answer rules
 * accept; Read's other meanings are never the answer; the learner's word records can never be taken for
 * an exercise's; and every course has its vocabulary page and one word file per level.
 */
import { beforeEach, describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { checkText } from "@lumenary/core/exercises";
import { courseIds, courseVocab as extracted, readCourse, stringify, tablesOf, vocabPath, wordsOfTable } from "../scripts/vocab-extract.mjs";
import { bracketed, looseForms } from "../scripts/vocab-answers.mjs";
import { courses } from "@/lib/site";
import { MIN_ROUND, courseVocab, levelFile } from "@/lib/vocab";
import { VOCAB_PREFIX, meaningKey, parseVocabKey, pickRound, readChoices, readKey, requeue, seeded, vocabKey, withVocabAttempt, writeAnswers, type LevelWord } from "@/lib/vocab-round";
import { generateStaticParams as vocabularyPages } from "@/app/[locale]/[course]/vocabulary/page";
import { GET, generateStaticParams as wordFiles } from "@/app/vocabulary/[course]/[file]/route";
import { ROOT, dirs, exists, json } from "./helpers";

const ids = courseIds();
const LEVELS = ["a1", "a2", "b1", "b2", "c1", "c2"];

describe("vocab.json", () => {
  it("is read from all eighteen courses", () => {
    expect(ids.length).toBe(courses.getCourses().length);
    expect(ids.length).toBeGreaterThanOrEqual(18);
  });
  for (const id of ids)
    it(`${id}: every lesson's vocab.json is what scripts/vocab-extract.mjs makes of the lesson (run it after changing a lesson)`, () => {
      const stale = extracted(id).filter((l) => !exists(path.relative(ROOT, vocabPath(id, l.slug))) || fs.readFileSync(vocabPath(id, l.slug), "utf8") !== stringify(l.file));
      expect(stale.map((l) => l.slug)).toEqual([]);
    });
  it("exists only beside a lesson of its course", () => {
    for (const id of ids) {
      const slugs = new Set(readCourse(id).levels.flatMap((l) => l.lessons));
      for (const d of dirs(`content/lingua/${id}/lessons`)) if (exists(`content/lingua/${id}/lessons/${d}/vocab.json`)) expect(slugs.has(d), `${id}/${d}`).toBe(true);
    }
  });
  it("lists each word once per lesson, with a meaning and the course's language", () => {
    for (const id of ids) {
      const learn = readCourse(id).learn.split("-")[0];
      for (const l of extracted(id)) {
        const words = l.file.words.map((w) => w.word);
        expect(new Set(words).size, `${id}/${l.slug}`).toBe(words.length);
        for (const w of l.file.words) {
          expect(w.meaning.trim(), `${id}/${l.slug}: ${w.word}`).not.toBe("");
          expect(w.lang.split("-")[0], `${id}/${l.slug}: ${w.word}`).toBe(learn);
        }
      }
    }
  });
  it("keeps only overrides that still match a table of their lesson", () => {
    for (const id of ids) {
      const file = `content/lingua/${id}/vocab-overrides.json`;
      if (!exists(file)) continue;
      const { skipTables = {} } = json<{ skipTables?: Record<string, string[]> }>(file);
      for (const [slug, headers] of Object.entries(skipTables)) {
        const tables = tablesOf(fs.readFileSync(path.join(ROOT, `content/lingua/${id}/lessons/${slug}/lesson.mdx`), "utf8")).map((t) => `| ${t.header.join(" | ")} |`);
        for (const h of headers) expect(tables, `${id}/${slug}`).toContain(h);
      }
    }
  });
});

describe("the extractor", () => {
  const course = { learn: "es", locale: "en" };
  const table = (md: string) => tablesOf(md)[0]!;
  it("reads a word column and its meaning, pairing a cell's phrases with the meaning's parts", () => {
    const { words } = wordsOfTable(table(`| Spanish | English | Notes |\n| --- | --- | --- |\n| <Say lang="es">hola</Say> | hello | |\n| <Say lang="es">gracias</Say> / <Say lang="es">muchas gracias</Say> | thank you / thank you very much | |\n| <Say lang="es">encantado</Say> / <Say lang="es">encantada</Say> | pleased to meet you | |`), course);
    expect(words.map((w) => [w.word, w.meaning])).toEqual([
      ["hola", "hello"],
      ["gracias", "thank you"],
      ["muchas gracias", "thank you very much"],
      ["encantado", "pleased to meet you"],
      ["encantada", "pleased to meet you"],
    ]);
  });
  it("skips paradigms, dialogues and pronunciation tables, saying why", () => {
    const paradigm = wordsOfTable(table(`| Person | Form |\n| --- | --- |\n| yo | <Say lang="es">soy</Say> |\n| tú | <Say lang="es">eres</Say> |`), course);
    expect(paradigm.words).toEqual([]);
    expect(paradigm.skipped.map((s) => s.reason)).toEqual(["paradigm", "paradigm"]);
    const dialogue = wordsOfTable(table(`| | Spanish | English |\n| --- | --- | --- |\n| Ana | <Say lang="es">Hola, ¿cómo te llamas? Yo soy Ana.</Say> | Hello, what's your name? I'm Ana. |\n| Leo | <Say lang="es">Me llamo Leo y vivo en Madrid.</Say> | My name's Leo and I live in Madrid. |`), course);
    expect(dialogue.words).toEqual([]);
    expect(new Set(dialogue.skipped.map((s) => s.reason))).toEqual(new Set(["sentence"]));
    const sounds = wordsOfTable(table(`| Written | Sounds like |\n| --- | --- |\n| <Say lang="es">ha</Say> | *a* |\n| <Say lang="es">he</Say> | *e* |`), course);
    expect(sounds.words).toEqual([]);
  });
  it("keeps the regions of a row's forms, and readings from their own column", () => {
    const pt = wordsOfTable(table(`| Brazil | Portugal | English |\n| --- | --- | --- |\n| <Say lang="pt-BR">o suco</Say> | <Say lang="pt-PT">o sumo</Say> | juice |`), { learn: "pt", locale: "en" });
    expect(pt.words).toEqual([
      { word: "o suco", meaning: "juice", lang: "pt-BR", region: "BR" },
      { word: "o sumo", meaning: "juice", lang: "pt-PT", region: "PT" },
    ]);
    const zh = wordsOfTable(table(`| Chinese | Pinyin | English | Notes |\n| --- | --- | --- | --- |\n| <Say lang="zh-CN">今天</Say> | *jīntiān* | today | |\n| <Say lang="zh-CN">明天</Say> | *míngtiān* | tomorrow | |`), { learn: "zh", locale: "en" });
    expect(zh.words[0]).toEqual({ word: "今天", meaning: "today", lang: "zh-CN", roman: "jīntiān" });
    const ar = wordsOfTable(table(`| الإنجليزية | العربية |\n| --- | --- |\n| <Say lang="en">a book</Say> | كتاب |\n| <Say lang="en">a pen</Say> | قلم |`), { learn: "en", locale: "ar" });
    expect(ar.words.map((w) => w.meaning)).toEqual(["كتاب", "قلم"]);
  });
});

describe("every course", () => {
  for (const c of courses.getCourses())
    it(`${c.path}: has words at every level, enough for Read's four meanings`, () => {
      const levels = courseVocab(c.path);
      expect(levels.map((l) => l.id)).toEqual(LEVELS);
      for (const l of levels) {
        expect(l.words.length, `${c.path} ${l.id}`).toBeGreaterThanOrEqual(MIN_ROUND);
        expect(new Set(l.words.map((w) => meaningKey(w.m))).size, `${c.path} ${l.id}`).toBeGreaterThanOrEqual(4);
      }
    });
});

/** A level's word, found by its text and (optionally) a part of its meaning. */
function find(course: string, word: string, meaning?: string): LevelWord {
  const w = courseVocab(course)
    .flatMap((l) => l.words)
    .find((x) => x.w === word && (!meaning || x.m.includes(meaning)));
  if (!w) throw new Error(`${course}: no word ${word}`);
  return w;
}
const accepts = (w: LevelWord, typed: string) => checkText(typed, writeAnswers(w)) === "right";

describe("Write accepts what the course's typed-answer rules accept", () => {
  it("Chinese: characters, and pinyin with tone marks or tone numbers, joined or spaced", () => {
    const w = find("chinese", "今天");
    for (const typed of ["今天", "jīntiān", "jīn tiān", "jin1tian1", "jin1 tian1", "Jīntiān"]) expect(accepts(w, typed), typed).toBe(true);
    expect(accepts(w, "明天")).toBe(false);
    expect(checkText("jintian", writeAnswers(w))).toBe("accents");
  });
  it("Japanese: kanji, kana for the kanji, and the lesson's romaji", () => {
    const w = find("japanese", "小さい");
    for (const typed of ["小さい", "ちいさい", "chiisai"]) expect(accepts(w, typed), typed).toBe(true);
    expect(bracketed("増加する", "ぞうか")).toBe("増加[ぞうか]する");
    expect(bracketed("頭を下げる", "あたまをさげる")).toBe("頭[あたま]を下[さ]げる");
    const ohayo = find("japanese", "おはようございます");
    for (const typed of ["おはようございます", "ohayō gozaimasu", "ohayou gozaimasu", "ohayoo gozaimasu"]) expect(accepts(ohayo, typed), typed).toBe(true);
  });
  it("Russian: without stress marks, ё as е, and at A1 the transliteration", () => {
    const w = find("russian", "Здра́вствуйте!");
    for (const typed of ["Здра́вствуйте!", "здравствуйте", "zdravstvuyte"]) expect(accepts(w, typed), typed).toBe(true);
    const yo = courseVocab("russian")
      .flatMap((l) => l.words)
      .find((x) => x.w.includes("ё"))!;
    expect(accepts(yo, yo.w.replace(/́/g, "").replace(/ё/g, "е"))).toBe(true);
  });
  it("Arabic: with or without the harakat, and the lesson's transliteration as an ASCII keyboard types it", () => {
    const w = find("arabic", "شُكْرًا");
    for (const typed of ["شُكْرًا", "شكرا", "shukran"]) expect(accepts(w, typed), typed).toBe(true);
    const salam = find("arabic", "مَعَ السَّلَامَةِ");
    for (const typed of ["مع السلامة", "maʿa s-salāma", "ma'a s-salama", "maa s salama"]) expect(accepts(salam, typed), typed).toBe(true);
  });
  it("both regional forms of a row, and every word with the same meaning", () => {
    const br = find("portuguese", "o café da manhã");
    expect(br.g).toBe("BR");
    for (const typed of ["o café da manhã", "o pequeno-almoço"]) expect(accepts(br, typed), typed).toBe(true);
    const tu = find("spanish", "¿Y tú?");
    for (const typed of ["¿Y tú?", "y tu", "¿Y usted?"]) expect(checkText(typed, writeAnswers(tu)) !== "wrong", typed).toBe(true);
  });
  it("an optional part in brackets and a frame's ellipsis, typed or not", () => {
    expect(looseForms("cerca (de)")).toEqual(["cerca (de)", "cerca de", "cerca"]);
    expect(looseForms("如果 … 就")).toContain("如果…就");
    expect(looseForms("如果 … 就")).toContain("如果...就");
  });
});

describe("Read", () => {
  it("never offers the answer's meaning twice, nor another word's identical meaning", () => {
    const random = seeded(7);
    for (const c of courses.getCourses())
      for (const level of courseVocab(c.path)) {
        for (const w of level.words) {
          const choices = readChoices(w, level.words, random);
          const keys = choices.map(meaningKey);
          expect(new Set(keys).size, `${c.path} ${level.id}: ${w.w}`).toBe(keys.length);
          expect(keys.filter((k) => k === meaningKey(w.m)).length, `${c.path} ${level.id}: ${w.w}`).toBe(1);
          const own = new Set(level.words.filter((x) => x.w === w.w).map((x) => meaningKey(x.m)));
          expect(keys.filter((k) => own.has(k)).length, `${c.path} ${level.id}: ${w.w}`).toBe(1);
          expect(choices.length).toBe(4);
        }
      }
  });
});

describe("a round", () => {
  const words: LevelWord[] = Array.from({ length: 30 }, (_, i) => ({ w: `w${i}`, m: `m${i % 25}`, l: "es", s: ["x"] }));
  it("has ten words, never one meaning twice in Write, and brings missed words back first", () => {
    const missed = new Set([vocabKey("spanish", "w29"), vocabKey("spanish", "w3")]);
    const round = pickRound(words, { mode: "write", course: "spanish", missed, random: seeded(1) });
    expect(round.length).toBe(10);
    expect(new Set(round.map((w) => w.m)).size).toBe(10);
    expect(round.slice(0, 2).map((w) => w.w).sort()).toEqual(["w29", "w3"]);
  });
  it("puts a word missed in saved progress first, and words written right often last", () => {
    const records = withVocabAttempt(withVocabAttempt({}, vocabKey("spanish", "w5"), false, "t"), vocabKey("spanish", "w6"), true, "t");
    const round = pickRound(words.slice(0, 8), { mode: "read", course: "spanish", records, size: 8, random: seeded(2) });
    expect(round[0]!.w).toBe("w5");
    expect(round.at(-1)!.w).toBe("w6");
  });
  it("asks a missed word again once, a few words later", () => {
    const q = ["a", "b", "c", "d", "e", "f"];
    expect(requeue(q, 1, "b", new Set())).toEqual(["a", "b", "c", "d", "e", "b", "f"]);
    expect(requeue(q, 1, "b", new Set(["b"]))).toEqual(q);
    expect(requeue(q, 4, "e", new Set())).toEqual(["a", "b", "c", "d", "e", "f", "e"]);
  });
});

describe("the learner's word records", () => {
  const exerciseIds: string[] = [];
  for (const id of ids)
    for (const slug of readCourse(id).levels.flatMap((l) => l.lessons)) {
      const f = `content/lingua/${id}/lessons/${slug}/exercises.json`;
      if (exists(f)) exerciseIds.push(...json<{ exercises: { id: string }[] }>(f).exercises.map((e) => e.id));
    }
  it("use keys no exercise id can ever have", () => {
    expect(exerciseIds.length).toBeGreaterThan(1000);
    for (const e of exerciseIds) expect(e, e).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
    expect(VOCAB_PREFIX).toContain(":");
    for (const c of courses.getCourses())
      for (const level of courseVocab(c.path))
        for (const w of level.words) {
          const key = vocabKey(c.path, w.w);
          expect(key.startsWith(`${VOCAB_PREFIX}${c.path}/`)).toBe(true);
          expect(exerciseIds.includes(key)).toBe(false);
        }
  });
  it("count right answers and tries, and remember the last miss", () => {
    let r = withVocabAttempt(undefined, "vocab:spanish/hola", true, "1");
    r = withVocabAttempt(r, "vocab:spanish/hola", false, "2");
    r = withVocabAttempt(r, "vocab:spanish/hola", true, "3");
    expect(r["vocab:spanish/hola"]).toEqual({ right: 2, tries: 3, missed: false, updatedAt: "3" });
  });
  it("remember the levels a word was answered right in, and only right answers", () => {
    let r = withVocabAttempt(undefined, "vocab:spanish/hola", false, "1", "a1");
    expect(r["vocab:spanish/hola"]!.in).toBeUndefined();
    r = withVocabAttempt(r, "vocab:spanish/hola", true, "2", "a1");
    r = withVocabAttempt(r, "vocab:spanish/hola", true, "3", "b1");
    r = withVocabAttempt(r, "vocab:spanish/hola", true, "4", "a1");
    expect(r["vocab:spanish/hola"]!.in).toEqual(["a1", "b1"]);
  });
  it("keep Read apart from Write, in the same map, under keys of their own", () => {
    expect(readKey("spanish", "hola")).toBe("vocab-read:spanish/hola");
    expect(readKey("spanish", "hola").startsWith(VOCAB_PREFIX)).toBe(false);
    expect(parseVocabKey(vocabKey("ingles", "and/or"))).toEqual({ mode: "write", course: "ingles", word: "and/or" });
    expect(parseVocabKey(readKey("spanish", "hola"))).toEqual({ mode: "read", course: "spanish", word: "hola" });
    expect(parseVocabKey("greet")).toBeNull();
  });

  describe("in the browser's progress store", () => {
    const storage = new Map<string, string>();
    beforeEach(() => {
      storage.clear();
      Object.assign(globalThis, {
        localStorage: { getItem: (k: string) => storage.get(k) ?? null, setItem: (k: string, v: string) => void storage.set(k, v), removeItem: (k: string) => void storage.delete(k) },
        window: { dispatchEvent: () => true },
      });
    });
    it("are kept only with progress switched on, under `vocab`, never among the exercises", async () => {
      const { recordWord, loadVocab } = await import("@/lib/vocab-progress");
      recordWord(vocabKey("spanish", "hola"), true, "a1");
      expect(storage.size).toBe(0);
      storage.set("lumenary:progress:enabled", "1");
      recordWord(vocabKey("spanish", "hola"), true, "a1");
      recordWord(readKey("spanish", "hola"), false, "a1");
      const saved = JSON.parse(storage.get("lumenary:progress:v1")!);
      expect(saved.exercises).toEqual({});
      expect(saved.vocab[vocabKey("spanish", "hola")]).toMatchObject({ right: 1, tries: 1, in: ["a1"] });
      expect(saved.vocab[readKey("spanish", "hola")]).toMatchObject({ right: 0, tries: 1, missed: true });
      expect(loadVocab()[vocabKey("spanish", "hola")]!.right).toBe(1);
    });
  });
});

describe("the pages", () => {
  it("give every course its vocabulary page, in its teaching locale", () => {
    expect(vocabularyPages()).toEqual(courses.getCourses().map((c) => ({ locale: c.course.locale, course: c.path })));
  });
  it("never collide with a lesson: no lesson is called vocabulary", () => {
    for (const c of courses.getCourses()) expect(c.slugs).not.toContain("vocabulary");
  });
  it("serve one word file per level of every course, with the level's words", async () => {
    const files = wordFiles();
    expect(files.length).toBe(courses.getCourses().length * 6);
    const res = await GET(new Request("http://x/"), { params: Promise.resolve({ course: "japanese", file: "a1.json" }) });
    const body = (await res.json()) as ReturnType<typeof levelFile>;
    expect(body.level).toBe("a1");
    expect(body.learn).toBe("ja");
    expect(body.words.length).toBe(courseVocab("japanese")[0]!.words.length);
  });
});
