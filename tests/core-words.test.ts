/**
 * Core words (content/core-words/, written by scripts/core-words.py from wordfreq and Wiktionary): the bands
 * have the sizes the method sets; each level's coverage is what its words' frequencies add up to; no proper
 * noun or left-out word is drilled; every word has a meaning in the course's teaching language; a word is one
 * key with the lessons' words and never two; Write accepts the course's widened answers; and the data is
 * credited under its licence.
 */
import { describe, expect, it } from "vitest";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { checkText } from "@lumenary/core/exercises";
import { courseIds, readCourse } from "../scripts/vocab-extract.mjs";
import { CORE_ROOT, coreIndex, coreSetFile, coreSetWords, shippedLevels, type CoreWord } from "@/lib/core-words";
import { courseVocab } from "@/lib/vocab";
import { vocabKey, writeAnswers, type LevelWord } from "@/lib/vocab-round";
import { GET, generateStaticParams } from "@/app/vocabulary/[course]/core/[file]/route";
import { ROOT, exists, json, read } from "./helpers";

/** The courses with core words (the others have none yet, and their pages show none). */
const ids = courseIds().filter((id) => coreIndex(id));
const has = (id: string) => ids.includes(id);
const BANDS: [string, number | null][] = [
  ["a1", 500],
  ["a2", 1000],
  ["b1", 2000],
  ["b2", 5000],
  ["c1", 10000],
  ["c2", null],
];
const words = (course: string) => shippedLevels(course).flatMap((l) => l.sets.flatMap((s) => coreSetWords(course, l.id, s.n).map((w) => ({ ...w, level: l.id }))));
const hash = (w: string) => createHash("sha256").update(w.normalize("NFC")).digest("hex").slice(0, 12);

describe("every course", () => {
  for (const id of ids)
    describe(id, () => {
      const index = coreIndex(id)!;
      it("has its index, A1 to C2", () => {
        expect(index.course).toBe(id);
        expect(index.levels.map((l) => l.id)).toEqual(BANDS.map(([l]) => l));
      });
      it("has bands of the method's sizes: 500, 1,000, 2,000, 5,000, 10,000, then C2 to 98% coverage (10,000 to 20,000)", () => {
        const { c2 } = index;
        if (c2.exhausted) expect(c2.words).toBeLessThan(10000);
        else {
          expect(c2.words).toBeGreaterThanOrEqual(10000);
          expect(c2.words).toBeLessThanOrEqual(20000);
          if (c2.reached) expect(c2.coverage).toBeGreaterThanOrEqual(0.98);
          // not reached: the list runs to the cap, or to the last lemma the sources give (Arabic)
          else expect(c2.words).toBe(Math.min(20000, c2.ranked ?? 20000));
        }
        let from = 1;
        for (const [[lid, to], level] of BANDS.map((b, i) => [b, index.levels[i]!] as const)) {
          const end = Math.min(to ?? c2.words, c2.words);
          expect([level.from, level.to], `${id} ${lid}`).toEqual([from, Math.max(end, from - 1)]);
          from = end + 1;
          if (!level.shipped) continue;
          // a course taught in English drills every word of the band; another drops the few with no meaning in its language
          if (index.teach === "en") expect(level.count, `${id} ${lid}`).toBe(level.to - level.from + 1);
          else expect(level.count / (level.to - level.from + 1), `${id} ${lid}`).toBeGreaterThanOrEqual(0.95);
          expect(level.sets.map((s) => s.count).reduce((a, b) => a + b, 0)).toBe(level.count);
          level.sets.forEach((s, i) => expect(s.count, `${id} ${lid} set ${s.n}`).toBe(i < level.sets.length - 1 ? 100 : s.count));
        }
      });
      it("reaches, level by level, the coverage its index states (the sum of its words' frequencies, with the names, numbers and marginal words counted as known)", () => {
        let cum = index.credited;
        let prev = 0;
        for (const level of index.levels) {
          if (level.shipped) for (const s of level.sets) for (const w of coreSetWords(id, level.id, s.n)) cum += w.n;
          expect(Math.abs(cum / index.total - level.coverage), `${id} ${level.id}`).toBeLessThan(0.00006);
          expect(level.coverage).toBeGreaterThanOrEqual(prev);
          prev = level.coverage;
        }
      });
      const all = words(id);
      it("lists its words by frequency, each once, with a meaning and a part of speech", () => {
        for (let i = 1; i < all.length; i++) expect(all[i]!.n, `${id}: ${all[i]!.w}`).toBeLessThanOrEqual(all[i - 1]!.n);
        expect(new Set(all.map((w) => vocabKey(id, w.w))).size).toBe(all.length);
        for (const w of all) {
          expect(w.w.trim(), id).not.toBe("");
          expect(w.m.trim(), `${id}: ${w.w}`).not.toBe("");
          expect(w.p, `${id}: ${w.w}`).toMatch(/^[a-z_]+$/);
        }
      });
      it("drills no proper noun and no word left out (vulgar, offensive, derogatory, a slur)", () => {
        const excluded = new Set(index.excluded);
        for (const w of all) {
          expect(w.p, `${id}: ${w.w}`).not.toBe("name");
          for (const form of [w.w, w.w.replace(/^(el|la|los|las|le|la|les|un|une|der|die|das|o|a|os|as) /, "")]) expect(excluded.has(hash(form)), `${id}: ${w.w}`).toBe(false);
        }
      });
      it("gives every meaning in the language the course is taught in", () => {
        const script: Record<string, RegExp> = { en: /[A-Za-z]/, es: /[A-Za-zÁÉÍÓÚáéíóúñÑ]/, fr: /[A-Za-zÀ-ÿ]/, sw: /[A-Za-z]/, zh: /\p{Script=Han}/u, ar: /\p{Script=Arabic}/u, hi: /\p{Script=Devanagari}/u };
        for (const w of all) expect(w.m, `${id}: ${w.w}`).toMatch(script[index.teach]!);
      });
      it("shares its keys with the lessons' words: a lesson's word that differs only in stress marks or harakat is the same word", () => {
        const learn = readCourse(id).learn.split("-")[0];
        const loose = (s: string) => {
          let x = s.normalize("NFC");
          if (learn === "ru") x = x.normalize("NFD").replace(/[̀́]/g, "").normalize("NFC");
          if (learn === "ar") x = x.replace(/[ؐ-ًؚ-ٰٟۖ-ۭـ]/g, "");
          return x;
        };
        const lesson = new Map<string, Set<string>>();
        for (const level of courseVocab(id)) for (const w of level.words) lesson.set(loose(w.w), (lesson.get(loose(w.w)) ?? new Set()).add(w.w));
        for (const w of all) {
          const same = lesson.get(loose(w.w));
          if (same?.size === 1) expect(w.w, id).toBe([...same][0]);
        }
      });
    });
});

describe("the method", () => {
  it("has core words for Spanish at least, and none for a course that does not exist", () => {
    expect(ids).toContain("spanish");
    for (const d of fs.readdirSync(CORE_ROOT, { withFileTypes: true })) if (d.isDirectory()) expect(courseIds(), d.name).toContain(d.name);
  });
  it("reaches 98% coverage, or says it does not", () => {
    for (const id of ids) {
      const { c2 } = coreIndex(id)!;
      expect(typeof c2.reached).toBe("boolean");
      if (c2.reached) expect(c2.coverage).toBeGreaterThanOrEqual(0.98);
    }
  });
  it("ships every level of the courses taught in English, and only well-glossed levels of the others", () => {
    for (const id of ids) {
      const index = coreIndex(id)!;
      for (const l of index.levels) {
        if (index.teach === "en" && !index.c2.exhausted) expect(l.shipped, `${id} ${l.id}`).toBe(true);
        if (l.shipped && index.teach !== "en") expect(l.glossed, `${id} ${l.id}`).toBeGreaterThanOrEqual(0.95);
        if (!l.shipped) expect(fs.existsSync(path.join(CORE_ROOT, id, l.id)), `${id} ${l.id}`).toBe(false);
      }
    }
  });
  it("passes scripts/core-words.py --check (no network, no wordfreq)", () => {
    expect(() => execFileSync("python3", ["scripts/core-words.py", "--check"], { cwd: ROOT, stdio: "pipe" })).not.toThrow();
  });
});

/** A core word's practice entry, found by its text. */
function find(course: string, word: string): LevelWord {
  for (const l of shippedLevels(course))
    for (const s of l.sets) {
      const w = coreSetFile(course, l.id, s.n).words.find((x) => x.w === word);
      if (w) return w;
    }
  throw new Error(`${course}: no core word ${word}`);
}
const accepts = (w: LevelWord, typed: string) => checkText(typed, writeAnswers(w)) === "right";
const firstWith = (course: string, test: (w: CoreWord) => boolean) => words(course).find(test)!;

describe("Write accepts the course's widened answers", () => {
  it.skipIf(!has("chinese"))("Chinese: the characters, and the pinyin with tone marks or tone numbers", () => {
    const w = find("chinese", "学习");
    expect(w.ro).toBe("xuéxí");
    for (const typed of ["学习", "xuéxí", "xué xí", "xue2xi2", "xue2 xi2"]) expect(accepts(w, typed), typed).toBe(true);
    expect(accepts(w, "学")).toBe(false);
  });
  it.skipIf(!has("japanese"))("Japanese: the kanji, and the word in kana", () => {
    const w = find("japanese", "食べる");
    expect(w.r).toBe("たべる");
    for (const typed of ["食べる", "たべる"]) expect(accepts(w, typed), typed).toBe(true);
  });
  it.skipIf(!has("russian"))("Russian: without stress marks, and ё as е", () => {
    const stressed = firstWith("russian", (w) => /́/.test(w.w.normalize("NFD")));
    const w = find("russian", stressed.w);
    expect(accepts(w, w.w.normalize("NFD").replace(/́/g, "").normalize("NFC"))).toBe(true);
    const yo = firstWith("russian", (x) => x.w.includes("ё"));
    expect(accepts(find("russian", yo.w), yo.w.normalize("NFD").replace(/́/g, "").normalize("NFC").replace(/ё/g, "е"))).toBe(true);
  });
  it.skipIf(!has("arabic"))("Arabic: with or without the harakat, and Wiktionary's transliteration as a keyboard types it", () => {
    const w = find("arabic", "كِتَاب");
    for (const typed of ["كِتَاب", "كتاب", "kitāb", "kitab"]) expect(accepts(w, typed), typed).toBe(true);
  });
  it("Spanish: the noun with its article, accents as the course's exercises take them, and a regional synonym Wiktionary marks", () => {
    const casa = find("spanish", "la casa");
    expect(accepts(casa, "la casa")).toBe(true);
    expect(accepts(casa, "la cosa")).toBe(false);
    const tambien = find("spanish", "también");
    expect(accepts(tambien, "también")).toBe(true);
    expect(checkText("tambien", writeAnswers(tambien))).toBe("accents");
    const camiseta = find("spanish", "la camiseta");
    expect(accepts(camiseta, "playera")).toBe(true);
  });
  it("Spanish: forms are counted for their lemma (estoy, está, estaba → estar; casas → casa)", () => {
    const all = words("spanish").map((w) => w.w);
    for (const lemma of ["estar", "ser", "la casa", "tener", "ir"]) expect(all, lemma).toContain(lemma);
    for (const form of ["estoy", "está", "estaba", "casas", "tengo", "fue"]) expect(all, form).not.toContain(form);
  });
});

describe("the files the browser loads", () => {
  const params = generateStaticParams();
  it("are one JSON file and one HTML table per set of every course", () => {
    const sets = ids.flatMap((id) => shippedLevels(id).flatMap((l) => l.sets.map(() => 1))).length;
    expect(params.length).toBe(sets * 2);
  });
  it("give a set's words with Write's answers, and the same words as a table", async () => {
    const res = await GET(new Request("http://x"), { params: Promise.resolve({ course: "spanish", file: "a1-001.json" }) });
    const file = (await res.json()) as { words: LevelWord[]; level: string };
    expect(file.level).toBe("a1");
    expect(file.words.length).toBe(100);
    const html = await (await GET(new Request("http://x"), { params: Promise.resolve({ course: "spanish", file: "a1-001.html" }) })).text();
    expect(html).toContain("<table>");
    for (const w of file.words.slice(0, 5)) expect(html).toContain(w.w);
    expect(html).toMatch(/wordfreq/);
  });
  it("are small: no set file over 40 kB", () => {
    for (const id of ids)
      for (const l of shippedLevels(id))
        for (const s of l.sets) expect(JSON.stringify(coreSetFile(id, l.id, s.n)).length, `${id} ${l.id} ${s.n}`).toBeLessThan(40_000);
  });
});

describe("the licence", () => {
  it("is CC BY-SA 4.0, crediting wordfreq and Wiktionary's contributors, beside the data and in the README", () => {
    const attribution = read("content/core-words/ATTRIBUTION.md");
    for (const s of ["CC BY-SA 4.0", "wordfreq", "Wiktionary", "kaikki.org", "Robyn Speer"]) expect(attribution).toContain(s);
    expect(read("README.md")).toMatch(/Core words[\s\S]*wordfreq[\s\S]*Wiktionary[\s\S]*CC BY-SA 4\.0/);
    expect(json<{ vocab: { core: { credit: string } } }>("src/i18n/messages/en.json").vocab.core.credit).toMatch(/wordfreq.*Wiktionary.*CC BY-SA 4\.0/);
    expect(exists("content/core-words/sources.json")).toBe(true);
  });
});
