/**
 * The Russian course's typed answers and its Cyrillic (scripts/ru-answers.mjs): every answer in Russian is
 * accepted without the stress marks the lessons show and with е for ё, the transliteration is accepted at A1
 * only and is generated from the Cyrillic, and the files hold the expanded lists. The lessons write Russian
 * in Cyrillic only, mark the stress on every word from A1 to B1, and transliterate in the course's one
 * scheme, at A1 only.
 */
import { describe, expect, it } from "vitest";
import { checkText, matchesText } from "@lumenary/core/exercises";
import {
  APOSTROPHE_HINT,
  SOFT_SIGN_HINT,
  STRESSED,
  dropStress,
  expandAnswers,
  expandFeedback,
  expandFile,
  isCyrillic,
  isLatin,
  isRussian,
  readableLesson,
  readableStrings,
  scriptProblems,
  stressProblems,
  translitProblems,
  transliterate,
  variantsOf,
} from "../scripts/ru-answers.mjs";
import { dirs, exists, json, read } from "./helpers";

const COURSE = "content/lingua/russian";

describe("the course's transliteration", () => {
  it("follows the spelling letter by letter and keeps the stress mark on its vowel", () => {
    expect(transliterate("Здра́вствуйте!")).toBe("Zdrávstvuyte!");
    expect(transliterate("Хорошо́")).toBe("Khoroshó");
    expect(transliterate("Пожа́луйста")).toBe("Pozháluysta");
    expect(transliterate("щи и борщ")).toBe("shchi i borshch");
    expect(transliterate("сыр, мой, ты")).toBe("syr, moy, ty");
  });
  it("writes е as ye at the start of a word and after a vowel, ь or ъ, and e after a consonant", () => {
    expect(transliterate("есть")).toBe("yest'");
    expect(transliterate("До́брое у́тро")).toBe("Dóbroye útro");
    expect(transliterate("подъе́зд")).toBe("podyézd");
    expect(transliterate("нет")).toBe("net");
  });
  it("writes ё as yo, or o after ж ч ш щ, with the stress it always has in a longer word", () => {
    expect(transliterate("ёлка")).toBe("yólka");
    expect(transliterate("ещё")).toBe("yeshchó");
    expect(transliterate("всё")).toBe("vsyo");
    expect(transliterate("жёлтый")).toBe("zhóltyy");
  });
  it("writes ь as an apostrophe and leaves ъ out", () => {
    expect(transliterate("брать")).toBe("brat'");
    expect(transliterate("семья́")).toBe("sem'yá");
  });
});

describe("Russian answer variants", () => {
  it("keep the answer as written, then without its stress marks and with е for ё", () => {
    expect(variantsOf("молоко́.")).toEqual(["молоко́", "молоко"]);
    expect(variantsOf("Ещё раз")).toEqual(["Ещё раз", "Еще раз"]);
    expect(variantsOf("Всё хорошо́")).toEqual(["Всё хорошо́", "Всё хорошо", "Все хорошо"]);
  });
  it("accept the dash typed as a hyphen or left out, and a sentence without its inner commas", () => {
    expect(variantsOf("Москва́ — столи́ца")).toEqual(["Москва́ — столи́ца", "Москва — столица", "Москва - столица", "Москва столица"]);
    expect(variantsOf("Да, коне́чно")).toEqual(["Да, коне́чно", "Да, конечно", "Да конечно"]);
  });
  it("add the transliteration at A1 only, as the scheme writes it and as an ASCII keyboard types it", () => {
    expect(expandAnswers(["Хорошо́"], { a1: true })).toEqual(["Хорошо́", "Хорошо", "Khoroshó", "Khorosho", "Horosho"]);
    expect(expandAnswers(["есть"], { a1: true })).toEqual(["есть", "yest'", "est'"]);
    expect(expandAnswers(["Хорошо́"]).filter(isLatin)).toEqual([]);
  });
  it("regenerate the transliteration at A1 rather than keep one written by hand", () => {
    expect(expandAnswers(["Хорошо́", "harasho"], { a1: true })).toEqual(expandAnswers(["Хорошо́"], { a1: true }));
  });
  it("let the core accept an answer typed without stress marks, with е for ё, and at A1 in Latin letters", () => {
    const answers = expandAnswers(["Я живу́ в Москве́", "Ещё чай"], { a1: true });
    for (const typed of ["Я живу́ в Москве́", "я живу в москве", "Я живу в Москве.", "Еще чай", "ещё чай!", "Ya zhivú v Moskvé", "ya zhivu v moskve", "Yeshcho chay"]) expect(checkText(typed, answers), typed).toBe("right");
    expect(checkText("Я живу в Москва", answers)).toBe("wrong");
    expect(checkText("Я жиыу в Москве", answers)).toBe("wrong");
  });
  it("tell a learner who typed и for й that only the accents differ", () => {
    expect(checkText("мои", expandAnswers(["мой"]))).toBe("accents");
  });
  it("give a kind hint for a missing soft sign, in Cyrillic and at A1 in Latin letters", () => {
    const answers = expandAnswers(["брать"], { a1: true });
    const feedback = expandFeedback([], answers, { a1: true });
    expect(checkText("брат", answers)).toBe("wrong");
    expect(feedback.find((f) => matchesText("брат", f.match))?.message).toBe(SOFT_SIGN_HINT);
    expect(feedback.find((f) => matchesText("brat", f.match))?.message).toBe(APOSTROPHE_HINT);
    expect(expandFeedback([], expandAnswers(["брать"]))).toEqual([{ match: "брат", message: SOFT_SIGN_HINT }]);
  });
  it("widen hand-written feedback like the answers, and never let it shadow an accepted answer", () => {
    const answers = expandAnswers(["До́брый ве́чер"]);
    const feedback = expandFeedback([{ match: "До́брое ве́чер", message: "x" }, { match: "Добрый вечер", message: "y" }], answers);
    expect(feedback).toEqual([
      { match: "До́брое ве́чер", message: "x" },
      { match: "Доброе вечер", message: "x" },
    ]);
  });
  it("are idempotent", () => {
    for (const a1 of [false, true]) {
      const once = expandAnswers(["Москва́ — столи́ца, да", "ещё раз", "Мне два́дцать лет", "мать"], { a1 });
      expect(expandAnswers(once, { a1 })).toEqual(once);
      const feedback = expandFeedback([{ match: "Москва́ столи́цы", message: "x" }], once, { a1 });
      expect(expandFeedback(feedback, once, { a1 })).toEqual(feedback);
    }
  });
});

describe("the course's checks", () => {
  it("find Latin look-alikes inside Cyrillic words and stress written with the wrong mark", () => {
    expect(scriptProblems("Москва and Mосква")).toEqual(['mixes Cyrillic and Latin letters: "Mосква"']);
    expect(scriptProblems("молокó")).toHaveLength(1);
    expect(scriptProblems("ь-nouns, по-русски")).toEqual([]);
  });
  it("find words without their stress, and marks where none belongs", () => {
    expect(stressProblems("молоко́, кто́-нибудь, ещё, дом, СССР, не́ был, не́ было, не́ были, не была́")).toEqual([]);
    expect(stressProblems("не было")).toEqual(['no stress mark: "было"']);
    expect(stressProblems("молоко")).toEqual(['no stress mark: "молоко"']);
    expect(stressProblems("до́м")).toHaveLength(1);
    expect(stressProblems("ещё́")).toHaveLength(1);
    expect(stressProblems("мо́ло́ко")).toHaveLength(1);
    expect(stressProblems("Москва {/* unstressed */}")).toEqual([]);
  });
  it("find transliteration that is not the scheme's, and any after A1", () => {
    expect(translitProblems('<Say lang="ru">Приве́т!</Say> *Privét!*')).toEqual([]);
    expect(translitProblems('| <Say lang="ru">ещё</Say> | *yeshchó* | more |')).toEqual([]);
    expect(translitProblems('<Say lang="ru">Приве́т!</Say> *Privet!*')).toHaveLength(1);
    expect(translitProblems('<Say lang="ru">Приве́т!</Say> *Privét!*', { allowed: false })).toHaveLength(1);
    expect(translitProblems('<Say lang="ru">Приве́т!</Say> *Hi!*', { allowed: false })).toEqual([]);
  });
});

describe("the Russian course", () => {
  if (!exists(`${COURSE}/course.json`)) return;
  const course = json<{ levels: { short: string; lessons: string[] }[] }>(`${COURSE}/course.json`);
  const levelOf = new Map(course.levels.flatMap((l) => l.lessons.map((s) => [s, l.short] as const)));
  it("has lessons to check", () => expect(dirs(`${COURSE}/lessons`).length).toBeGreaterThan(0));

  for (const slug of dirs(`${COURSE}/lessons`).sort()) {
    const level = levelOf.get(slug) ?? "";
    const a1 = level === "A1";
    const stressed = STRESSED.has(level);

    const mdxFile = `${COURSE}/lessons/${slug}/lesson.mdx`;
    if (exists(mdxFile))
      it(`${slug}: writes Russian in Cyrillic only${stressed ? ", with every stress marked" : ""}, ${a1 ? "transliterated in the course's scheme" : "with no transliteration"}`, () => {
        const mdx = read(mdxFile);
        const text = readableLesson(mdx);
        expect(scriptProblems(text)).toEqual([]);
        if (stressed) expect(stressProblems(text)).toEqual([]);
        expect(translitProblems(mdx, { allowed: a1 })).toEqual([]);
      });

    const file = `${COURSE}/lessons/${slug}/exercises.json`;
    if (!exists(file)) continue;
    it(`${slug}: answers in Russian come in Cyrillic, ${a1 ? "and in transliteration" : "never in transliteration (after A1)"}, expanded (node scripts/ru-answers.mjs)`, () => {
      const parsed = JSON.parse(read(file)) as { exercises: { id: string; type: string; lang?: string; answers?: string[] }[] };
      for (const ex of parsed.exercises) expect(ex.id, "the course's exercise ids start with ru-").toMatch(/^ru-/);
      for (const ex of parsed.exercises.filter(isRussian)) {
        expect(ex.answers!.some(isCyrillic), `${ex.id}: an answer in Cyrillic`).toBe(true);
        if (!a1) expect(ex.answers!.filter(isLatin), `${ex.id}: no transliteration after A1`).toEqual([]);
        for (const a of ex.answers!) expect(scriptProblems(a), `${ex.id}: ${a}`).toEqual([]);
        for (const a of ex.answers!.filter(isCyrillic)) expect(checkText(dropStress(a), ex.answers!), `${ex.id}: ${a} without its stress marks`).toBe("right");
      }
      expect(expandFile(parsed, { a1 }), "run node scripts/ru-answers.mjs").toEqual(parsed);
    });
    it(`${slug}: exercises write Russian in Cyrillic only${stressed ? ", with every stress marked" : ""}`, () => {
      const text = readableStrings(JSON.parse(read(file))).join("\n");
      expect(scriptProblems(text)).toEqual([]);
      if (stressed) expect(stressProblems(text)).toEqual([]);
    });
  }
});
