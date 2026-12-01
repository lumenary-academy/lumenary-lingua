/**
 * The Japanese course's typed answers (scripts/ja-answers.mjs): every answer in Japanese is accepted in
 * Japanese script, a kanji answer also in kana, and, at A1 and A2 only, in Hepburn romaji with its long
 * vowels written any common way; the files hold the expanded lists.
 */
import { describe, expect, it } from "vitest";
import { checkText } from "@lumenary/core/exercises";
import { expandAnswers, expandFile, hasKanji, inJapaneseScript, isJapanese, isRomanised, variantsOf } from "../scripts/ja-answers.mjs";
import { exists, json, read } from "./helpers";

const ROOT = "content/lingua/japanese";
const ASKS_ROMAJI = /\bin romaji\b/i;
const ASKS_SCRIPT = /\bin (?:hiragana|katakana|kana|kanji)\b/i;

describe("Japanese answer variants", () => {
  it("keep Japanese script as written, without the end punctuation the core ignores, and with or without its 、", () => {
    expect(variantsOf("学生です。")).toEqual(["学生です"]);
    expect(variantsOf("はい、そうです。")).toEqual(["はい、そうです", "はいそうです", "はい,そうです", "はい, そうです"]);
  });
  it("replace bracketed readings by the kanji, the kana and every mix of the two", () => {
    expect(variantsOf("学生[がくせい]です")).toEqual(["学生です", "がくせいです"]);
    expect(variantsOf("日本語[にほんご]が好[す]きです。")).toEqual(["日本語が好きです", "にほんごがすきです", "日本語がすきです", "にほんごが好きです"]);
  });
  it("accept Hepburn's long vowels with a bar, a circumflex, doubled, or ō as ou, but never short", () => {
    expect(variantsOf("arigatō")).toEqual(["arigatō", "arigatô", "arigatoo", "arigatou"]);
    expect(variantsOf("obāsan")).toEqual(["obāsan", "obâsan", "obaasan"]);
    expect(variantsOf("obāsan")).not.toContain("obasan");
  });
  it("accept を as o or wo, a suffix with or without its hyphen, n' as n or nn, and a sentence without its commas", () => {
    expect(variantsOf("hon o yomimasu")).toEqual(["hon o yomimasu", "hon wo yomimasu"]);
    expect(variantsOf("Tanaka-san")).toEqual(["Tanaka-san", "Tanakasan", "Tanaka san"]);
    expect(variantsOf("kin'en")).toEqual(["kin'en", "kinen", "kinnen"]);
    expect(variantsOf("hai, sō desu")).toEqual(expect.arrayContaining(["hai sō desu", "hai sou desu"]));
    // o inside a word is not the particle
    expect(variantsOf("ocha desu")).toEqual(["ocha desu"]);
  });
  it("let the core accept what a learner types on a Japanese or an English keyboard", () => {
    const answers = expandAnswers(["東京[とうきょう]に行[い]きます。", "Tōkyō ni ikimasu"]);
    for (const typed of ["東京に行きます", "東京に行きます。", "とうきょうにいきます", "東京にいきます", "Tōkyō ni ikimasu.", "toukyou ni ikimasu", "Tookyoo ni ikimasu", "tôkyô ni ikimasu"]) expect(checkText(typed, answers), typed).toBe("right");
    expect(checkText("tokyo ni ikimasu", answers), "a long vowel typed short").toBe("accents");
    expect(checkText("大阪に行きます", answers)).toBe("wrong");
  });
  it("are idempotent", () => {
    const once = expandAnswers(["日本語[にほんご]が好[す]きです。", "nihongo ga suki desu", "はい、そうです", "Tanaka-san o machimasu", "kin'en"]);
    expect(expandAnswers(once)).toEqual(once);
  });
});

describe("the Japanese course's typed answers", () => {
  if (!exists(`${ROOT}/course.json`)) return;
  const course = json<{ levels: { short: string; lessons: string[] }[] }>(`${ROOT}/course.json`);
  for (const level of course.levels) {
    const romaji = level.short === "A1" || level.short === "A2";
    for (const slug of level.lessons) {
      const file = `${ROOT}/lessons/${slug}/exercises.json`;
      if (!exists(file)) continue;
      it(`${slug}: answers in Japanese come in Japanese script, kanji with their kana, ${romaji ? "with romaji" : "without romaji"}, expanded (node scripts/ja-answers.mjs)`, () => {
        const text = read(file);
        const parsed = JSON.parse(text) as { exercises: { id: string; type: string; lang?: string; prompt: string; answers?: string[] }[] };
        for (const ex of parsed.exercises.filter(isJapanese)) {
          const answers = ex.answers!;
          // An exercise that asks for romaji ("Write …in romaji") needs no answer in Japanese script, and one that
          // asks for a script ("…in hiragana", "…in kanji") no answer in romaji.
          if (!ASKS_ROMAJI.test(ex.prompt)) expect(answers.some(inJapaneseScript), `${ex.id}: an answer in Japanese script`).toBe(true);
          if (answers.some(hasKanji)) expect(answers.some((a) => inJapaneseScript(a) && !hasKanji(a)), `${ex.id}: a kanji answer is also accepted in kana`).toBe(true);
          if (!romaji) expect(answers.filter(isRomanised), `${ex.id}: romaji is a support at A1 and A2 only`).toEqual([]);
          else if (!ASKS_SCRIPT.test(ex.prompt)) expect(answers.some(isRomanised), `${ex.id}: at ${level.short}, an answer in romaji`).toBe(true);
        }
        expect(expandFile(parsed), "run node scripts/ja-answers.mjs").toEqual(parsed);
      });
    }
  }
});
