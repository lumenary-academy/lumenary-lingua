/**
 * The Hindi course's typed answers (scripts/hi-answers.mjs): every answer in Hindi is accepted in
 * Devanagari, with the variant spellings standard Hindi allows, and, at A1 and A2 only, in the course's
 * romanisation with or without its marks; the files hold the expanded lists.
 */
import { describe, expect, it } from "vitest";
import { checkText } from "@lumenary/core/exercises";
import { expandAnswers, expandFile, hasDevanagari, isHindi, isRomanised, variantsOf } from "../scripts/hi-answers.mjs";
import { exists, json, read } from "./helpers";

const ROOT = "content/lingua/hindi";

describe("Hindi answer variants", () => {
  it("keep Devanagari as written, without the danda the core ignores", () => {
    expect(variantsOf("मेरा नाम प्रिया है।")).toEqual(["मेरा नाम प्रिया है"]);
  });
  it("accept the loan sounds without their nukta, but never ड़ or ढ़ without theirs", () => {
    expect(variantsOf("ज़रूर")).toEqual(["ज़रूर", "जरूर"]);
    expect(variantsOf("फ़िल्म")).toEqual(["फ़िल्म", "फिल्म"]);
    expect(variantsOf("लड़का")).toEqual(["लड़का"]);
    expect(variantsOf("पढ़ना")).toEqual(["पढ़ना"]);
  });
  it("accept anusvara for chandrabindu, and a nasal consonant as anusvara or as a half letter", () => {
    expect(variantsOf("हाँ")).toEqual(["हाँ", "हां"]);
    expect(variantsOf("हिंदी")).toEqual(["हिंदी", "हिन्दी"]);
    expect(variantsOf("सम्बन्ध")).toEqual(["सम्बन्ध", "संबंध"]);
    // a nasal vowel after a vowel sign has no half-letter spelling, and a doubled nasal stays as it is
    expect(variantsOf("में")).toEqual(["में"]);
    expect(variantsOf("सम्मान")).toEqual(["सम्मान"]);
    expect(variantsOf("तुम्हें")).toEqual(["तुम्हें"]);
  });
  it("accept the older spellings with य, but not where a word never had one", () => {
    expect(variantsOf("वे चले गए")).toEqual(["वे चले गए", "वे चले गये"]);
    expect(variantsOf("आपको जाना चाहिए")).toEqual(["आपको जाना चाहिए", "आपको जाना चाहिये"]);
    expect(variantsOf("नई किताब")).toEqual(["नई किताब", "नयी किताब"]);
    expect(variantsOf("मेरा भाई")).toEqual(["मेरा भाई"]);
  });
  it("accept a sentence without its inner commas", () => {
    expect(variantsOf("जी, मैं ठीक हूँ")).toEqual(expect.arrayContaining(["जी मैं ठीक हूँ"]));
    expect(variantsOf("jī, maĩ ṭhīk hū̃")).toEqual(expect.arrayContaining(["ji main thik hun", "jī maĩ ṭhīk hū̃"]));
  });
  it("accept the romanisation with its marks, or without them as an English keyboard types it", () => {
    expect(variantsOf("merā nām Priyā hai")).toEqual(["merā nām Priyā hai", "mera nam priya hai", "meraa naam priyaa hai"]);
    expect(variantsOf("maĩ ṭhīk hū̃")).toEqual(expect.arrayContaining(["main thik hun", "main theek hoon"]));
    expect(variantsOf("laṛkā")).toEqual(expect.arrayContaining(["larka", "ladka", "ladkaa"]));
    expect(variantsOf("mẽ")).toEqual(expect.arrayContaining(["men", "mein"]));
    expect(variantsOf("ḵhush")).toEqual(["ḵhush", "khush"]);
  });
  it("let the core accept what a learner types on a Hindi or an English keyboard", () => {
    const answers = expandAnswers(["मैं ठीक हूँ।", "maĩ ṭhīk hū̃"]);
    for (const typed of ["मैं ठीक हूँ", "मैं ठीक हूँ।", "मैं ठीक हूं", "maĩ ṭhīk hū̃", "Main theek hoon.", "main thik hun"]) expect(checkText(typed, answers), typed).toBe("right");
    expect(checkText("maĩ ṭhik hū̃", answers), "a mark left out").toBe("accents");
    expect(checkText("मैं ठीक है", answers), "a vowel sign that differs reads as an accent to the core").toBe("accents");
    expect(checkText("तुम ठीक हो", answers)).toBe("wrong");
  });
  it("are idempotent", () => {
    const once = expandAnswers(["मैं हिंदी बोलता हूँ।", "maĩ hindī boltā hū̃", "अँधेरा", "ज़्यादा"]);
    expect(expandAnswers(once)).toEqual(once);
  });
});

const course = json<{ levels: { short: string; lessons: string[] }[] }>(`${ROOT}/course.json`);
const romanised = new Set(course.levels.filter((l) => l.short === "A1" || l.short === "A2").flatMap((l) => l.lessons));

describe("the Hindi course's typed answers", () => {
  for (const slug of course.levels.flatMap((l) => l.lessons)) {
    const file = `${ROOT}/lessons/${slug}/exercises.json`;
    if (!exists(file)) continue; // the course's own test reports it
    it(`${slug}: answers in Hindi come in Devanagari${romanised.has(slug) ? "" : " only"}, expanded (node scripts/hi-answers.mjs)`, () => {
      const parsed = JSON.parse(read(file)) as { exercises: { id: string; type: string; lang?: string; answers?: string[] }[] };
      for (const ex of parsed.exercises.filter(isHindi)) {
        expect(ex.id, "the course's exercise ids start with hn-").toMatch(/^hn-/);
        expect(ex.answers!.some(hasDevanagari), `${ex.id}: an answer in Devanagari`).toBe(true);
        if (!romanised.has(slug)) expect(ex.answers!.filter(isRomanised), `${ex.id}: romanisation is a support at A1 and A2 only`).toEqual([]);
      }
      for (const ex of parsed.exercises) expect(ex.id, "the course's exercise ids start with hn-").toMatch(/^hn-/);
      expect(expandFile(parsed), "run node scripts/hi-answers.mjs").toEqual(parsed);
    });
  }
});
