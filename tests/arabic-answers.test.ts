/**
 * The Arabic courses' typed answers (scripts/ar-answers.mjs): every answer in Arabic is accepted with or
 * without its vowel marks, the transliteration is accepted at A1 and A2 only, with or without its dots
 * and lines, and the files hold the expanded lists.
 */
import { describe, expect, it } from "vitest";
import { checkText, matchesText } from "@lumenary/core/exercises";
import { ALIF_MAQSURA_HINT, COURSES, FRENCH_HINTS, TAA_MARBUTA_HINT, expandAnswers, expandFeedback, expandFile, isArabic, variantsOf } from "../scripts/ar-answers.mjs";
import { dirs, exists, json, read } from "./helpers";

const ARABIC = /\p{Script=Arabic}/u;
const LATIN = /\p{Script=Latin}/u;

describe("Arabic answer variants", () => {
  it("keep the answer as written, without a final mark, and add it without its vowel marks", () => {
    expect(variantsOf("شُكْرًا")).toEqual(["شُكْرًا", "شكرا"]);
    expect(variantsOf("هٰذَا بَيْتٌ كَبِيرٌ؟")).toEqual(["هٰذَا بَيْتٌ كَبِيرٌ", "هذا بيت كبير"]);
    expect(variantsOf("أَنَا بِخَيْرٍ، شُكْرًا")).toEqual(expect.arrayContaining(["أنا بخير، شكرا", "أنا بخير, شكرا", "أنا بخير,شكرا", "أنا بخير شكرا"]));
  });
  it("accept the transliteration as written and as an ASCII keyboard types it", () => {
    expect(expandAnswers(["ṣabāḥ al-khayr"])).toEqual(expect.arrayContaining(["ṣabāḥ al-khayr", "sabah al-khayr", "sabaah al khayr", "sabah alkhayr"]));
    expect(expandAnswers(["ʿafwan"])).toEqual(expect.arrayContaining(["ʿafwan", "'afwan", "afwan"]));
  });
  it("let the core accept what a learner types on an Arabic or an ASCII keyboard", () => {
    const answers = expandAnswers(["أَنَا مِنْ مِصْرَ", "ana min Miṣr"]);
    for (const typed of ["أَنَا مِنْ مِصْرَ", "أنا من مصر", "أنا من مصر.", "أنا من مصر؟", "ana min Miṣr", "Ana min misr.", "ana min misr"]) expect(checkText(typed, answers), typed).toBe("right");
    expect(checkText("أَنَا مِنْ مِصْر", answers), "some vowel marks left out").toBe("accents");
    expect(checkText("انا من مصر", answers), "the hamza left out").toBe("accents");
    expect(checkText("أنا من لبنان", answers)).toBe("wrong");
  });
  it("give a kind hint for a taa marbuta typed as haa, and for alif maqsura and yaa swapped", () => {
    const answers = expandAnswers(["إِلَى الْمَدْرَسَةِ"]);
    const feedback = expandFeedback([], answers);
    expect(checkText("الى المدرسه", answers)).toBe("wrong");
    expect(feedback.find((f) => matchesText("إلى المدرسه", f.match))?.message).toBe(TAA_MARBUTA_HINT);
    expect(feedback.find((f) => matchesText("إلي المدرسة", f.match))?.message).toBe(ALIF_MAQSURA_HINT);
  });
  it("are idempotent", () => {
    const once = expandAnswers(["هٰذِهِ مَدْرَسَةٌ", "أَنَا بِخَيْرٍ، شُكْرًا", "ʿafwan", "al-bayt kabīr"]);
    expect(expandAnswers(once)).toEqual(once);
    const feedback = expandFeedback([{ match: "مَدْرَسَة", message: "x" }], once);
    expect(expandFeedback(feedback, once)).toEqual(feedback);
  });
});

describe("in the course taught in French", () => {
  it("the transliteration may also be typed with the French spellings ch and ou", () => {
    expect(expandAnswers(["shukran"], "fr")).toEqual(expect.arrayContaining(["shukran", "choukran"]));
    expect(expandAnswers(["kullu shuhūr"], "fr")).toEqual(expect.arrayContaining(["kullu shuhuur", "koullou chouhour"]));
    expect(expandAnswers(["shukran"])).not.toContain("choukran");
  });
  it("the hints are in French", () => {
    const feedback = expandFeedback([], expandAnswers(["مَدْرَسَة"], "fr"), "fr");
    expect(feedback.find((f) => matchesText("مدرسه", f.match))?.message).toBe(FRENCH_HINTS.taa);
  });
  it("the expansion is idempotent", () => {
    const once = expandAnswers(["هٰذِهِ مَدْرَسَةٌ", "shuʾūn", "ash-shamsu ṭāliʿa", "Ūmā"], "fr");
    expect(expandAnswers(once, "fr")).toEqual(once);
  });
});

describe.each(Object.entries(COURSES))("the typed answers of %s", (id, locale) => {
  const COURSE = `content/lingua/${id}`;
  if (!exists(`${COURSE}/course.json`)) return;
  const course = json<{ levels: { short: string; lessons: string[] }[] }>(`${COURSE}/course.json`);
  const levelOf = new Map(course.levels.flatMap((l) => l.lessons.map((s) => [s, l.short] as const)));
  it("has lessons to check", () => expect(dirs(`${COURSE}/lessons`).length).toBeGreaterThan(0));
  for (const slug of dirs(`${COURSE}/lessons`).sort()) {
    const file = `${COURSE}/lessons/${slug}/exercises.json`;
    if (!exists(file)) continue;
    const transliterated = ["A1", "A2"].includes(levelOf.get(slug) ?? "");
    it(`${slug}: answers in Arabic come in Arabic script, ${transliterated ? "may come in transliteration" : "never in transliteration (B1 and later)"}, expanded (node scripts/ar-answers.mjs)`, () => {
      const parsed = JSON.parse(read(file)) as { exercises: { id: string; type: string; lang?: string; answers?: string[] }[] };
      for (const ex of parsed.exercises.filter(isArabic)) {
        expect(ex.answers!.some((a) => ARABIC.test(a)), `${ex.id}: an answer in Arabic script`).toBe(true);
        if (!transliterated) expect(ex.answers!.filter((a) => LATIN.test(a)), `${ex.id}: no transliteration after A2`).toEqual([]);
        for (const a of ex.answers!.filter((x) => ARABIC.test(x))) expect(checkText(a.replace(/[ً-ْٰ]/g, ""), ex.answers!), `${ex.id}: ${a} without its marks`).toBe("right");
      }
      expect(expandFile(parsed, locale), "run node scripts/ar-answers.mjs").toEqual(parsed);
    });
  }
});
