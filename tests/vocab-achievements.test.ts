/**
 * The vocabulary achievements (the "words" group of src/lib/achievements.ts): each measured from the
 * vocabulary practice's own records (`vocab`, src/lib/vocab-progress.ts) against the word totals the
 * catalogue serves, which come from the lessons' committed vocab.json; and, like every achievement,
 * nothing stored and nothing unlocked while progress is off.
 */
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { evaluate, factsOf, type AchievementCatalogue } from "@lumenary/core/achievements/engine";
import { syncAchievements } from "@lumenary/core/achievements";
import { emptyProgress } from "@lumenary/core/progress";
import { ACHIEVEMENTS, type VocabTotals } from "@/lib/achievements";
import { courses } from "@/lib/site";
import { MIN_ROUND, courseVocab, lessonWords } from "@/lib/vocab";
import type { StoreWithVocab } from "@/lib/vocab-progress";
import { readKey, vocabKey, withVocabAttempt, type VocabRecords } from "@/lib/vocab-round";
import { GET } from "@/app/achievements.json/route";

const at = "2026-12-01T10:00:00.000Z";
const served = (async () => (await GET().json()) as AchievementCatalogue & { site: VocabTotals })();
const WORDS = ["first-word", "words-50", "words-250", "words-1000", "words-read-100", "vocab-level", "vocab-course", "vocab-courses-2"];

/** A store with these answers, in order: [key, right, level]. */
const answers = (...xs: [string, boolean, string?][]): StoreWithVocab => ({
  ...emptyProgress(),
  vocab: xs.reduce<VocabRecords>((r, [key, right, level]) => withVocabAttempt(r, key, right, at, level), {}),
});
const results = async (store: StoreWithVocab) => Object.fromEntries(evaluate(ACHIEVEMENTS, factsOf(store, await served)).filter((r) => WORDS.includes(r.id)).map((r) => [r.id, r]));
const write = (course: string, words: string[], level?: string): [string, boolean, string?][] => words.map((w) => [vocabKey(course, w), true, level]);
const levelWords = (course: string, level: string) => [...new Set(courseVocab(course).find((l) => l.id === level)!.words.map((w) => w.w.normalize("NFC")))];

describe("the word totals in the catalogue", () => {
  it("are each level's distinct words, as the lessons' vocab.json list them", async () => {
    const { site } = await served;
    for (const c of courses.getCourses()) {
      const totals = site.vocab[c.path]!;
      expect(totals, c.path).toBeDefined();
      const all = new Set<string>();
      for (const level of c.course.levels) {
        const words = new Set(level.lessons.flatMap((slug) => lessonWords(c.path, slug).map((w) => w.word.normalize("NFC"))));
        if (words.size >= MIN_ROUND) {
          expect(totals.levels[level.id], `${c.path} ${level.id}`).toBe(words.size);
          for (const w of words) all.add(w);
        } else expect(totals.levels[level.id], `${c.path} ${level.id}`).toBeUndefined();
      }
      expect(totals.words, c.path).toBe(all.size);
    }
  });
  it("cover every level of every course (each has a round)", async () => {
    const { site } = await served;
    for (const c of courses.getCourses()) expect(Object.keys(site.vocab[c.path]!.levels), c.path).toEqual(c.course.levels.map((l) => l.id));
  });
});

describe("measured from the word records", () => {
  it("unlock nothing for nothing", async () => {
    const r = await results(answers());
    for (const id of WORDS) expect(r[id]!.met, id).toBe(false);
  });
  it("count a word written right at least once, even after a miss, and never one only missed", async () => {
    const r = await results(answers([vocabKey("spanish", "hola"), false, "a1"], [vocabKey("spanish", "adiós"), false, "a1"], [vocabKey("spanish", "hola"), true, "a1"]));
    expect(r["first-word"]).toMatchObject({ have: 1, met: true });
    expect(r["words-50"]).toMatchObject({ have: 1, need: 50, met: false });
  });
  it("still count a word written right once and missed since", async () => {
    const r = await results(answers([vocabKey("spanish", "hola"), true, "a1"], [vocabKey("spanish", "hola"), false, "a1"]));
    expect(r["first-word"]!.met).toBe(true);
  });
  it("count a word once however often it is written, and the same word in two courses twice", async () => {
    const twice = await results(answers(...write("spanish", ["hola", "hola", "hola"], "a1")));
    expect(twice["words-50"]!.have).toBe(1);
    const two = await results(answers(...write("english", ["hello"], "a1"), ...write("anglais", ["hello"], "a1")));
    expect(two["words-50"]!.have).toBe(2);
  });
  it("unlock at fifty, two hundred and fifty and a thousand words, and not one before", async () => {
    const many = (n: number) => answers(...Array.from({ length: n }, (_, i): [string, boolean] => [vocabKey("spanish", `w${i}`), true]));
    for (const [n, id] of [[50, "words-50"], [250, "words-250"], [1000, "words-1000"]] as const) {
      expect((await results(many(n - 1)))[id]!.met, `${id} at ${n - 1}`).toBe(false);
      expect((await results(many(n)))[id]!.met, `${id} at ${n}`).toBe(true);
    }
  });
  it("count Read apart from Write: a hundred meanings chosen right in Read", async () => {
    const read = (n: number) => answers(...Array.from({ length: n }, (_, i): [string, boolean, string] => [readKey("spanish", `w${i}`), true, "a1"]));
    const r99 = await results(read(99));
    expect(r99["words-read-100"]).toMatchObject({ have: 99, met: false });
    expect(r99["first-word"]!.met).toBe(false);
    expect((await results(read(100)))["words-read-100"]!.met).toBe(true);
    const wrong = await results(answers([readKey("spanish", "hola"), false, "a1"]));
    expect(wrong["words-read-100"]!.have).toBe(0);
  });
  it("complete a level only with every one of its words written right in that level", async () => {
    const a1 = levelWords("spanish", "a1");
    const allButOne = await results(answers(...write("spanish", a1.slice(0, -1), "a1")));
    expect(allButOne["vocab-level"]).toMatchObject({ have: a1.length - 1, need: a1.length, met: false });
    const whole = await results(answers(...write("spanish", a1, "a1")));
    expect(whole["vocab-level"]!.met).toBe(true);
    expect(whole["vocab-course"]!.met).toBe(false);
  });
  it("credit no level to words written without one (records from before levels were kept)", async () => {
    const r = await results(answers(...write("spanish", levelWords("spanish", "a1"))));
    expect(r["vocab-level"]!.met).toBe(false);
    expect(r["words-50"]!.met).toBe(true);
  });
  it("count a level per course: the same words written in another course do not complete it", async () => {
    const { site, ...rest } = await served;
    const englishOnly = { ...rest, site: { vocab: { english: site.vocab.english! } } };
    const a1 = levelWords("english", "a1");
    const level = (s: StoreWithVocab) => evaluate(ACHIEVEMENTS, factsOf(s, englishOnly)).find((r) => r.id === "vocab-level")!;
    expect(level(answers(...write("anglais", a1, "a1")))).toMatchObject({ have: 0, met: false });
    expect(level(answers(...write("english", a1, "a1")))).toMatchObject({ have: a1.length, met: true });
  });
  it("complete a course only with every word of every level written right", async () => {
    const levels = courses.getCourses().find((c) => c.path === "english")!.course.levels.map((l) => l.id);
    const every = levels.flatMap((l) => write("english", levelWords("english", l), l));
    const whole = await results(answers(...every));
    expect(whole["vocab-course"]!.met).toBe(true);
    const missing = await results(answers(...every.slice(1).filter(([k]) => k !== every[0]![0])));
    expect(missing["vocab-course"]!.met).toBe(false);
  });
  it("count courses practised, in Read or Write, right or not", async () => {
    expect((await results(answers([vocabKey("spanish", "hola"), true, "a1"])))["vocab-courses-2"]!.met).toBe(false);
    expect((await results(answers([vocabKey("spanish", "hola"), true, "a1"], [readKey("ingles", "hello"), false, "a1"])))["vocab-courses-2"]!.met).toBe(true);
  });
  it("ignore records that are not words, and the core's exercises", async () => {
    const s: StoreWithVocab = { ...answers(), exercises: { greet: { solved: true, attempts: 1, updatedAt: at } }, vocab: { greet: { right: 3, tries: 3, missed: false, updatedAt: at } } };
    expect((await results(s))["first-word"]!.met).toBe(false);
  });
});

describe("with progress switched off", () => {
  const storage = new Map<string, string>();
  const set = (name: string, value: unknown) => Object.defineProperty(globalThis, name, { value, configurable: true, writable: true });
  beforeEach(() => {
    storage.clear();
    set("localStorage", { getItem: (k: string) => storage.get(k) ?? null, setItem: (k: string, v: string) => void storage.set(k, v), removeItem: (k: string) => void storage.delete(k) });
    set("window", new EventTarget());
  });
  afterEach(() => {
    delete (globalThis as { localStorage?: unknown }).localStorage;
    delete (globalThis as { window?: unknown }).window;
  });
  it("store no word and unlock nothing; switched on, the first word right unlocks first-word", async () => {
    const { recordWord } = await import("@/lib/vocab-progress");
    recordWord(vocabKey("spanish", "hola"), true, "a1");
    expect(syncAchievements(ACHIEVEMENTS, await served, at)).toEqual([]);
    expect(storage.size).toBe(0);
    storage.set("lumenary:progress:enabled", "1");
    recordWord(vocabKey("spanish", "hola"), true, "a1");
    expect(syncAchievements(ACHIEVEMENTS, await served, at)).toEqual(["first-word"]);
  });
});
