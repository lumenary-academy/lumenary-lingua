/**
 * The Chinese course's typed answers (scripts/zh-answers.mjs): every answer in Chinese is accepted in
 * characters and in pinyin, with tone marks or tone numbers, and the files hold the expanded lists.
 */
import { describe, expect, it } from "vitest";
import { expandAnswers, expandFile, isChinese, variantsOf } from "../scripts/zh-answers.mjs";
import { dirs, exists, read } from "./helpers";

const DIR = "content/lingua/chinese/lessons";
const HAN = /\p{Script=Han}/u;
const MARKED = /[āáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ]/;

describe("Chinese answer variants", () => {
  it("accept characters with or without a full-width full stop", () => {
    expect(variantsOf("你好")).toEqual(expect.arrayContaining(["你好", "你好。", "你好？", "你好！"]));
  });
  it("accept pinyin with tone marks, one syllable at a time, and tone numbers", () => {
    expect(expandAnswers(["xīngqīyī"])).toEqual(expect.arrayContaining(["xīngqīyī", "xīng qī yī", "xing1qi1yi1", "xing1 qi1 yi1"]));
    expect(expandAnswers(["nǐ hǎo"])).toEqual(expect.arrayContaining(["nǐhǎo", "ni3 hao3", "ni3hao3"]));
  });
  it("write the neutral tone as 5 or leave it bare, and ü as ü or v", () => {
    expect(expandAnswers(["xièxie"])).toEqual(expect.arrayContaining(["xie4xie", "xie4xie5"]));
    expect(expandAnswers(["nǚ'ér"])).toEqual(expect.arrayContaining(["nü3er2", "nv3er2"]));
  });
  it("are idempotent", () => {
    const once = expandAnswers(["我是学生。", "wǒ shì xuésheng", "Xī'ān"]);
    expect(expandAnswers(once)).toEqual(once);
  });
});

describe("the Chinese course's typed answers", () => {
  for (const slug of dirs(DIR).sort()) {
    const file = `${DIR}/${slug}/exercises.json`;
    if (!exists(file)) continue;
    it(`${slug}: answers in Chinese come in characters and pinyin, expanded (node scripts/zh-answers.mjs)`, () => {
      const text = read(file);
      const parsed = JSON.parse(text) as { exercises: { id: string; type: string; lang?: string; answers?: string[] }[] };
      for (const ex of parsed.exercises.filter(isChinese)) {
        expect(ex.answers!.some((a) => HAN.test(a)), `${ex.id}: an answer in characters`).toBe(true);
        expect(ex.answers!.some((a) => MARKED.test(a)), `${ex.id}: an answer in pinyin with tone marks`).toBe(true);
      }
      expect(expandFile(parsed), "run node scripts/zh-answers.mjs").toEqual(parsed);
    });
  }
});
