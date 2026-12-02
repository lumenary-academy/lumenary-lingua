/**
 * English typed on a Chinese keyboard. The course taught in Chinese (yingyu) used to tell learners to switch
 * to an English input method; it no longer does, because the answers are read as an ASCII keyboard would
 * have typed them (@lumenary/core's `checkText`): a Chinese input method's punctuation (， 。 ？ ！ ： ； ’ ” （ ）),
 * with its space or without (1，000, p。m。), and full-width letters, digits and spaces.
 */
import { describe, expect, it } from "vitest";
import { checkText } from "@lumenary/core/exercises";
import { courseVocab } from "@/lib/vocab";
import { writeAnswers } from "@/lib/vocab-round";
import { dirs, exists, json, read } from "./helpers";

/** The punctuation a Chinese input method types for each ASCII mark. */
const ZH_MARKS: Record<string, string> = { ",": "，", ".": "。", "?": "？", "!": "！", ":": "：", ";": "；", "'": "’", '"': "”", "(": "（", ")": "）" };
/** Chinese punctuation, Latin letters as typed. */
const zhMarks = (s: string) => [...s].map((c) => ZH_MARKS[c] ?? c).join("");
/** Full-width mode: every ASCII character and the space full-width. */
const fullWidth = (s: string) => [...s].map((c) => (c === " " ? "　" : c >= "!" && c <= "~" ? String.fromCharCode(c.charCodeAt(0) + 0xfee0) : c)).join("");
const ways = (s: string) => [zhMarks(s), fullWidth(s), fullWidth(zhMarks(s))];

const DIR = "content/lingua/yingyu/lessons";

describe("English typed with a Chinese input method", () => {
  it("is read as typed on an English keyboard", () => {
    expect(checkText("Ｈｅｌｌｏ，ｍｙ　ｎａｍｅ　ｉｓ　Ｌｉ　Ｍｉｎｇ。", ["Hello, my name is Li Ming."])).toBe("right");
    expect(checkText("Hello，my name is Li Ming。", ["Hello, my name is Li Ming."])).toBe("right");
    expect(checkText("I’m fine，thanks！", ["I'm fine, thanks!"])).toBe("right");
    expect(checkText("It is 1，000 years old", ["It is 1,000 years old"])).toBe("right");
    expect(checkText("at 8 p。m。", ["at 8 p.m."])).toBe("right");
    // still strict about the words and the commas themselves
    expect(checkText("Hello my name is Li Ming。", ["Hello, my name is Li Ming."])).toBe("wrong");
    expect(checkText("Ｈｅｌｌｏ", ["Goodbye"])).toBe("wrong");
  });

  it("is accepted for every typed answer of the course taught in Chinese", () => {
    let n = 0;
    for (const slug of dirs(DIR)) {
      const file = `${DIR}/${slug}/exercises.json`;
      if (!exists(file)) continue;
      for (const ex of json<{ exercises: { id: string; type: string; answers?: string[] }[] }>(file).exercises) {
        if (ex.type !== "text") continue;
        for (const answer of ex.answers ?? [])
          for (const typed of ways(answer)) {
            n++;
            expect(checkText(typed, ex.answers!), `${slug}/${ex.id}: ${typed}`).toBe("right");
          }
      }
    }
    expect(n).toBeGreaterThan(3000);
  });

  it("is accepted for every word of the course's vocabulary practice (Write)", () => {
    let n = 0;
    for (const level of courseVocab("yingyu"))
      for (const word of level.words)
        for (const typed of ways(word.w)) {
          n++;
          expect(checkText(typed, writeAnswers(word)), `${level.id}: ${typed}`).toBe("right");
        }
    expect(n).toBeGreaterThan(1000);
  });

  it("needs no English input method: no lesson asks for one", () => {
    for (const slug of dirs(DIR)) expect(read(`${DIR}/${slug}/lesson.mdx`), slug).not.toMatch(/切换到英文输入法|英文输入法/);
  });
});
