/**
 * One vocabulary per course (scripts/vocab-build.mjs): the lessons' words and the core words in one list per level.
 * Each word is listed once, at the earlier of its lesson's level and its frequency band; every word of both
 * sources is there, under the same progress key as before; the lesson's meaning wins; lessons are a filter on
 * the same words; and records and achievements from before the merge still count.
 */
import { describe, expect, it } from "vitest";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import { evaluate, factsOf, type AchievementCatalogue } from "@lumenary/core/achievements/engine";
import { emptyProgress } from "@lumenary/core/progress";
import { checkText } from "@lumenary/core/exercises";
import { MIN_TAIL, SET_SIZE, VOCABULARY, check, coreWords, indexOf, lessonWords, setSizes, unifiedCourse } from "../scripts/vocab-build.mjs";
import { courseIds, readCourse } from "../scripts/vocab-extract.mjs";
import { glossParts, overlaps, sameSense } from "../scripts/vocab-gloss.mjs";
import { ACHIEVEMENTS, levelOfRecord, type VocabTotals } from "@/lib/achievements";
import { GET as catalogue } from "@/app/achievements.json/route";
import { GET as lessonsRoute, generateStaticParams as lessonFiles } from "@/app/vocabulary/[course]/[file]/route";
import { GET as setRoute, generateStaticParams as setParams } from "@/app/vocabulary/[course]/words/[file]/route";
import { GET as setPage, generateStaticParams as setPages } from "@/app/vocabulary/[course]/words/[file]/[page]/route";
import { allSets, courseVocab, hasPack, lessonCount, lessonWordsFile, setFile, vocabIndex, vocabSummary } from "@/lib/vocab";
import type { StoreWithVocab } from "@/lib/vocab-progress";
import { meaningKey, readChoices, seeded, vocabKey, wordsOfLesson, writeAnswers, type LessonWordsFile, type LevelWord, type VocabRecords, type VocabSetFile } from "@/lib/vocab-round";
import { ROOT } from "./helpers";

const ids = courseIds();
const LEVELS = ["a1", "a2", "b1", "b2", "c1", "c2"];
const rank = (l: string) => LEVELS.indexOf(l);
const at = "2026-12-01T10:00:00.000Z";

describe("the pipeline", () => {
  it("is up to date, and the same every time (run node scripts/vocab-build.mjs after changing a lesson or the core words)", () => {
    expect(check()).toEqual([]);
    expect(indexOf(unifiedCourse("chinese"))).toEqual(indexOf(unifiedCourse("chinese")));
  });
  it("passes its own --check", () => {
    expect(() => execFileSync("node", ["scripts/vocab-build.mjs", "--check"], { cwd: ROOT, stdio: "pipe" })).not.toThrow();
  });
  it("commits one file per course, and no other", () => {
    expect(fs.readdirSync(VOCABULARY).sort()).toEqual(ids.map((id) => `${id}.json`).sort());
  });
  it("makes sets of 100, and never leaves a last set too small to practise", () => {
    expect(setSizes(250)).toEqual([100, 100, 50]);
    expect(setSizes(603)).toEqual([100, 100, 100, 100, 100, 103]);
    expect(setSizes(7)).toEqual([7]);
    for (let n = 1; n < 1200; n++) {
      const sizes = setSizes(n);
      expect(sizes.reduce((a, b) => a + b, 0)).toBe(n);
      if (n >= MIN_TAIL) for (const s of sizes) expect(s).toBeGreaterThanOrEqual(MIN_TAIL);
      for (const s of sizes.slice(0, -1)) expect(s).toBe(SET_SIZE);
    }
  });
});

describe("two meanings", () => {
  it("are compared part by part, without brackets, articles or spacing", () => {
    expect(glossParts("to get, receive (a letter)")).toEqual(["get", "receive"]);
    expect(sameSense("cool, nice", "cool, awesome")).toBe(true);
    expect(sameSense("school bag", "satchel; schoolbag")).toBe(true);
    expect(sameSense("aunt", "girl, woman, chick")).toBe(false);
    expect(overlaps("table", "on the table")).toBe(true);
    expect(overlaps("a coin", "a room")).toBe(false);
  });
});

describe("every course", () => {
  for (const id of ids)
    describe(id, () => {
      const unified = unifiedCourse(id);
      const lessons = lessonWords(id);
      const core = coreWords(id).words;
      const words = unified.levels.flatMap((l) => l.words);
      const level = new Map(words.map((w) => [w.w.normalize("NFC"), w.level]));

      it("lists each word once, at one level", () => {
        expect(level.size).toBe(words.length);
        for (const l of unified.levels) for (const w of l.words) expect(w.level, w.w).toBe(l.id);
      });
      it("has exactly the words of its lessons and its core words, under the progress keys they had", () => {
        const before = new Set([...lessons.map((w) => vocabKey(id, w.word)), ...core.map((w) => vocabKey(id, w.w))]);
        const now = new Set(courseVocab(id).flatMap((l) => l.words.map((w) => vocabKey(id, w.w))));
        expect([...now].sort()).toEqual([...before].sort());
        for (const w of courseVocab(id).flatMap((l) => l.words)) expect(w.k).toBeUndefined();
      });
      it("puts each word at the earlier of its lesson's level and its core band", () => {
        const earliest = new Map<string, string>();
        for (const [word, l] of [...lessons.map((w) => [w.word, w.level] as const), ...core.map((w) => [w.w, w.level] as const)]) {
          const key = word.normalize("NFC");
          const prev = earliest.get(key);
          if (prev === undefined || rank(l) < rank(prev)) earliest.set(key, l);
        }
        expect(Object.fromEntries(level)).toEqual(Object.fromEntries(earliest));
      });
      it("keeps every lesson word, with every lesson that teaches it and the lesson's meaning", () => {
        const byWord = new Map(words.map((w) => [w.w.normalize("NFC"), w]));
        for (const x of lessons) {
          const w = byWord.get(x.word.normalize("NFC"))!;
          expect(w.lessons, x.word).toContain(x.slug);
          expect(w.l).toBe(lessons.find((y) => y.word === x.word)!.lang);
          // the meaning shown in that lesson's round is the lesson's own
          const shown = w.variants?.[x.slug]?.m ?? w.m;
          expect(meaningKey(shown), `${x.slug}: ${x.word}`).toBe(meaningKey(x.meaning));
        }
        for (const w of words) expect(new Set(w.lessons).size).toBe(w.lessons.length);
      });
      it("gives a word that no lesson teaches the core words' meaning", () => {
        const byWord = new Map(core.map((w) => [w.w, w]));
        for (const w of words) if (!w.lessons.length) expect([w.m, w.g, w.y]).toEqual([byWord.get(w.w)!.m, byWord.get(w.w)!.g, byWord.get(w.w)!.y]);
      });
      it("has the counts and sets it commits, and serves them", () => {
        const index = vocabIndex(id);
        expect(index.words).toBe(words.length);
        for (const [i, l] of index.levels.entries()) {
          expect(l.count).toBe(unified.levels[i]!.words.length);
          expect(l.fromLessons).toBe(unified.levels[i]!.words.filter((w) => w.lessons.length).length);
          expect(l.sets.reduce((n, s) => n + s.count, 0)).toBe(l.count);
          const served = l.sets.flatMap((s) => setFile(id, l.id, s.n).words.map((w) => w.w));
          expect(served).toEqual(unified.levels[i]!.words.map((w) => w.w));
          for (const s of l.sets) {
            const file = setFile(id, l.id, s.n);
            expect([file.words.length, file.words[0]!.w, file.words.at(-1)!.w]).toEqual([s.count, s.first, s.last]);
          }
        }
      });
      it("states the share of everyday text its levels cover: never less than the core words alone, the same in the end", () => {
        const { index } = coreWords(id) as { index: { levels: { id: string; shipped: boolean; coverage: number }[] } | null };
        const covered = vocabIndex(id).levels.filter((l) => l.coverage !== null);
        expect(covered.map((l) => l.id)).toEqual(index?.levels.filter((l) => l.shipped).map((l) => l.id) ?? []);
        for (const l of covered) {
          const alone = index!.levels.find((x) => x.id === l.id)!.coverage;
          expect(l.coverage!, l.id).toBeGreaterThanOrEqual(alone - 0.00005);
          expect(l.coverage!).toBeLessThanOrEqual(1);
        }
        if (covered.length === LEVELS.length) expect(covered.at(-1)!.coverage).toBeCloseTo(index!.levels.at(-1)!.coverage, 3);
        expect(vocabSummary(id)?.levels ?? []).toEqual(covered.map((l) => l.id));
      });
      it("filters by lesson on the same words, each with the meaning that lesson gives it", () => {
        const file = lessonWordsFile(id);
        const all = new Map(courseVocab(id).flatMap((l) => l.words.map((w) => [w.w, w])));
        for (const w of file.words) {
          expect(all.get(w.w), w.w).toEqual(w);
          expect(w.v).toBe(level.get(w.w.normalize("NFC")));
        }
        for (const l of readCourse(id).levels)
          for (const slug of l.lessons) {
            const own = lessons.filter((x) => x.slug === slug);
            const got = wordsOfLesson(file.words, slug);
            expect(got.length, slug).toBe(lessonCount(id, slug));
            expect(new Map(got.map((w) => [w.w, meaningKey(w.m)]))).toEqual(new Map(own.map((x) => [x.word, meaningKey(x.meaning)])));
          }
      });
      it("offers Read four meanings in every set and every lesson, one of them right", () => {
        const random = seeded(11);
        const right = (w: LevelWord, pool: readonly LevelWord[]) => {
          const choices = readChoices(w, pool, random);
          expect(choices.length, w.w).toBe(4);
          expect(choices.filter((c) => meaningKey(c) === meaningKey(w.m)).length, w.w).toBe(1);
        };
        for (const l of vocabIndex(id).levels.filter((x) => x.id === "a1" || x.id === "c2"))
          for (const s of [l.sets[0]!, l.sets.at(-1)!]) {
            const pool = setFile(id, l.id, s.n).words;
            for (const w of pool) right(w, pool);
          }
        const { words: taught } = lessonWordsFile(id);
        for (const l of readCourse(id).levels) {
          const pool = taught.filter((w) => w.s.some((slug) => l.lessons.includes(slug)));
          for (const slug of l.lessons) for (const w of wordsOfLesson(taught, slug)) right(w, pool);
        }
      });
    });
});

const word = (course: string, w: string) => courseVocab(course).flatMap((l) => l.words).find((x) => x.w === w)!;

describe("a word that is both a lesson's and a core word", () => {
  it("stays at the lesson's level when that is earlier (adiós: A1 in a lesson, B2 by frequency)", () => {
    const w = word("spanish", "adiós");
    expect([w.v, w.m, w.s]).toEqual(["a1", "goodbye", ["sounds-and-greetings"]]);
  });
  it("moves to its core band when that is earlier (luego: a lesson at A1 and at B1; mientras: B1 in a lesson)", () => {
    const index = vocabIndex("spanish");
    const { words: core } = coreWords("spanish");
    const earlier = core.filter((c) => index.moved[c.w] === c.level && word("spanish", c.w).s.length);
    expect(earlier.length).toBeGreaterThan(100);
    for (const c of earlier) expect(word("spanish", c.w).v).toBe(c.level);
  });
  it("keeps the core words' region and synonyms when the two mean the same, and not when they do not", () => {
    expect(word("spanish", "el camarero").g).toBe("ES");
    expect(word("spanish", "la tía")).toMatchObject({ m: "aunt" });
    expect(word("spanish", "la tía").g).toBeUndefined();
    expect(checkText("bondi", writeAnswers(word("spanish", "el autobús")))).toBe("right");
    expect(checkText("estande", writeAnswers(word("portuguese", "a banca")))).toBe("wrong");
  });
  it("joins the lessons' meanings when they are two senses, and each lesson's round shows its own", () => {
    const piece = word("french", "une pièce");
    expect(piece.m).toBe("a coin; a room");
    const shown = piece.s.map((slug) => wordsOfLesson(lessonWordsFile("french").words, slug).find((w) => w.w === "une pièce")!.m);
    expect(shown).toEqual(["a coin", "a room"]);
  });
  it("accepts in Write every word of the course with the meaning shown, from a lesson or not", () => {
    expect(checkText("el jugo", writeAnswers(word("spanish", "el zumo")))).toBe("right");
    expect(checkText("o sumo", writeAnswers(word("portuguese", "o suco")))).toBe("right");
  });
});

describe("Read's other meanings", () => {
  it("leave out one that shares a part with the answer while there are enough others", () => {
    const w = (x: string, m: string): LevelWord => ({ w: x, m, l: "es", s: [] });
    const pool = [w("hablar", "to speak"), w("charlar", "to speak, to chat"), w("comer", "to eat"), w("beber", "to drink"), w("ir", "to go")];
    for (let i = 0; i < 20; i++) expect(readChoices(pool[0]!, pool, seeded(i))).not.toContain("to speak, to chat");
    expect(readChoices(pool[0]!, pool.slice(0, 4), seeded(1))).toContain("to speak, to chat");
  });
});

describe("the files the browser loads", () => {
  it("are one JSON file and one HTML table per set of every course, and one file of lesson words per course", () => {
    expect(setParams().length).toBe(allSets().length);
    // a page of its own, never an address ending in .html, which the website's host answers with 404
    expect(setPages().length).toBe(allSets().length);
    for (const { file, page } of setPages()) expect([file, page]).toEqual([expect.stringMatching(/^[a-c][12]-\d{3}$/), "index.html"]);
    expect(lessonFiles()).toEqual(expect.arrayContaining([{ course: "spanish", file: "lessons.json" }]));
    expect(lessonFiles().length).toBe(ids.length);
  });
  it("give a set's words with Write's answers, and the same words as a table", async () => {
    const get = (course: string, file: string) => setRoute(new Request("http://x"), { params: Promise.resolve({ course, file }) });
    const file = (await (await get("spanish", "a1-001.json")).json()) as VocabSetFile;
    expect([file.level, file.set, file.words.length]).toEqual(["a1", 1, 100]);
    const list = (course: string, set: string) => setPage(new Request("http://x"), { params: Promise.resolve({ course, file: set, page: "index.html" }) });
    const html = await (await list("spanish", "a1-001")).text();
    expect(html).toContain("<table>");
    for (const w of file.words.slice(0, 5)) expect(html).toContain(w.w);
    expect(html).toMatch(/wordfreq/);
    expect(await (await list("yingyu", "a1-001")).text()).not.toMatch(/wordfreq/);
    expect((await get("spanish", "places-001.json")).status).toBe(404);
    const page = fs.readFileSync(`${ROOT}/src/app/[locale]/[course]/vocabulary/page.tsx`, "utf8");
    expect(page).toContain("/words/${setName(l.id, n)}/`");
    expect(page).toContain('/names-places/${npSetName("places", n)}/`');
    expect(page).toContain("/names-places/${npSetName(id, 1)}/`");
  });
  it("are small: no set over 45 kB, no course's lesson words over 260 kB", () => {
    for (const { course, level, n } of allSets()) expect(JSON.stringify(setFile(course, level, n)).length, `${course} ${level} ${n}`).toBeLessThan(45_000);
    for (const id of ids) expect(Buffer.byteLength(JSON.stringify(lessonWordsFile(id))), id).toBeLessThan(260_000);
  });
  it("leave a level of lesson words alone out of the packs: the apps make its sets from the lesson words they carry", async () => {
    for (const id of ids)
      for (const l of vocabIndex(id).levels.filter((x) => !hasPack(x))) {
        const body = (await (await lessonsRoute(new Request("http://x"), { params: Promise.resolve({ course: id, file: "lessons.json" }) })).json()) as LessonWordsFile;
        expect(body.words.filter((w) => w.v === l.id).map((w) => w.w), `${id} ${l.id}`).toEqual(l.sets.flatMap((s) => setFile(id, l.id, s.n).words.map((w) => w.w)));
      }
    expect(vocabIndex("yingyu").levels.some(hasPack)).toBe(false);
    expect(vocabIndex("spanish").levels.every(hasPack)).toBe(true);
  });
});

describe("progress from before the two lists became one", () => {
  const served = (async () => (await catalogue().json()) as AchievementCatalogue & { site: VocabTotals })();
  /** A record as the site wrote it then: `in` named the lesson's level, or core-<band>. */
  const record = (level?: string) => ({ right: 1, tries: 1, missed: false, updatedAt: at, ...(level ? { in: [level] } : {}) });
  const store = (vocab: VocabRecords): StoreWithVocab => ({ ...emptyProgress(), vocab });
  const result = async (vocab: VocabRecords, id: string, course: string) => {
    const { site, ...rest } = await served;
    return evaluate(ACHIEVEMENTS, factsOf(store(vocab), { ...rest, site: { vocab: { [course]: site.vocab[course]! } } })).find((r) => r.id === id)!;
  };

  for (const id of ["spanish", "chinese", "anglais", "hindi", "yingyu"])
    it(`${id}: a learner who wrote every word under the old levels has every level and the course`, async () => {
      const unified = unifiedCourse(id);
      const lessons = lessonWords(id);
      const core = coreWords(id).words;
      const old: VocabRecords = {};
      // the latest level a record could name, so that every word whose level moved is in the wrong place
      for (const w of core) old[vocabKey(id, w.w)] = record(`core-${w.level}`);
      for (const w of lessons) if (!old[vocabKey(id, w.word)] || rank(w.level) > rank(old[vocabKey(id, w.word)]!.in![0]!.replace("core-", ""))) old[vocabKey(id, w.word)] = record(w.level);
      const { site } = await served;
      const perLevel: Record<string, number> = {};
      for (const [key, r] of Object.entries(old)) {
        const l = levelOfRecord(key.slice(`vocab:${id}/`.length), r.in!, site.vocab[id]!.moved)!;
        perLevel[l] = (perLevel[l] ?? 0) + 1;
      }
      expect(perLevel).toEqual(Object.fromEntries(unified.levels.map((l) => [l.id, l.words.length])));
      expect((await result(old, "vocab-course", id)).met).toBe(true);
      expect((await result(old, "vocab-level", id)).met).toBe(true);
      const a1 = unified.levels[0]!.words.map((w) => vocabKey(id, w.w));
      const onlyA1 = Object.fromEntries(Object.entries(old).filter(([k]) => a1.includes(k)));
      expect(await result(onlyA1, "vocab-level", id)).toMatchObject({ have: a1.length, need: a1.length, met: true });
      const oneShort = Object.fromEntries(Object.entries(onlyA1).slice(1));
      expect((await result(oneShort, "vocab-level", id)).met).toBe(false);
    });

  it("maps a core level and a lesson's level onto the word's one level", () => {
    const moved = vocabIndex("spanish").moved;
    expect(levelOfRecord("de", ["core-a1"], moved)).toBe("a1");
    expect(levelOfRecord("adiós", ["core-b2"], moved)).toBe("a1");
    expect(levelOfRecord("adiós", ["a1", "core-b2"], moved)).toBe("a1");
    expect(levelOfRecord("buenos días", ["a1"], moved)).toBe("a1");
    expect(levelOfRecord("buenos días", [], moved)).toBeNull();
  });
  it("lists a moved word for each word whose lesson or band alone would say another level, and no other", () => {
    for (const id of ids) {
      const { moved, levels } = unifiedCourse(id);
      const level = new Map(levels.flatMap((l) => l.words.map((w) => [w.w.normalize("NFC"), l.id])));
      const said = new Map<string, Set<string>>();
      for (const [w, l] of [...lessonWords(id).map((w) => [w.word, w.level] as const), ...coreWords(id).words.map((w) => [w.w, w.level] as const)]) said.set(w.normalize("NFC"), (said.get(w.normalize("NFC")) ?? new Set()).add(l));
      const expected = [...said].filter(([, ls]) => ls.size > 1).map(([w]) => [w, level.get(w)]);
      expect(moved, id).toEqual(Object.fromEntries(expected));
    }
  });
});
