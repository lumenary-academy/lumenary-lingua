/**
 * Portuguese, taught in English (content/lingua/portuguese): every phrase read aloud names its variety, so
 * that learners hear a Brazilian and a European voice; every exercise id carries the course's prefix; and a
 * typed answer with a comma inside is also accepted without it, since the core ignores the punctuation that
 * ends a sentence but not the commas inside it.
 */
import { describe, expect, it } from "vitest";
import { checkText } from "@lumenary/core/exercises";
import { dirs, exists, json, read } from "./helpers";

const ROOT = "content/lingua/portuguese";
const VOICES = new Set(["pt-BR", "pt-PT"]);
/** A prompt about punctuation, where a comma may be the point of the exercise. */
const ABOUT_PUNCTUATION = /\b(?:comma|punctuat\w*|vírgula)/i;

type Ex = { id: string; type: string; lang?: string; prompt: string; answers?: string[] };

/** The answer without its inner commas, spaced as a learner would type it. */
const withoutCommas = (answer: string) => answer.replace(/\s*,\s*/g, " ").trim();

describe("the Portuguese course", () => {
  if (!exists(`${ROOT}/course.json`)) return;
  const course = json<{ learn: string; levels: { lessons: string[] }[] }>(`${ROOT}/course.json`);
  // A missing lesson fails the course's own test (tests/courses.test.ts), not this one.
  const slugs = course.levels.flatMap((l) => l.lessons).filter((s) => exists(`${ROOT}/lessons/${s}/lesson.mdx`) && exists(`${ROOT}/lessons/${s}/exercises.json`));

  it("teaches Portuguese, in all its lessons", () => {
    expect(course.learn).toBe("pt");
    expect(dirs(`${ROOT}/lessons`).sort()).toEqual([...course.levels.flatMap((l) => l.lessons)].sort());
  });

  it("checks typed answers as the core does: without the inner comma is accepted only when listed", () => {
    expect(checkText("Bom dia, Ana.", ["Bom dia, Ana"])).toBe("right");
    expect(checkText("Bom dia Ana", ["Bom dia, Ana"])).toBe("wrong");
    expect(withoutCommas("Bom dia, Ana")).toBe("Bom dia Ana");
  });

  describe.each(slugs)("%s", (slug) => {
    const mdx = read(`${ROOT}/lessons/${slug}/lesson.mdx`);
    const exercises = json<{ exercises: Ex[] }>(`${ROOT}/lessons/${slug}/exercises.json`).exercises;

    it("reads every phrase in a Brazilian or a European voice, and has both", () => {
      const langs = [...mdx.matchAll(/<Say\s+lang="([^"]+)"/g)].map((m) => m[1]!);
      expect(langs.filter((l) => !VOICES.has(l)), "<Say lang> is pt-BR or pt-PT").toEqual([]);
      expect(new Set(langs), "both voices are heard").toEqual(VOICES);
    });

    it("prefixes its exercise ids with pten-", () => {
      expect(exercises.map((e) => e.id).filter((id) => !id.startsWith("pten-"))).toEqual([]);
    });

    it("accepts each typed answer with an inner comma without it too", () => {
      const missing = exercises
        .filter((e) => e.type === "text" && !ABOUT_PUNCTUATION.test(e.prompt))
        .flatMap((e) => (e.answers ?? []).filter((a) => a.includes(",") && checkText(withoutCommas(a), e.answers!) !== "right").map((a) => `${e.id}: ${withoutCommas(a)}`));
      expect(missing).toEqual([]);
    });
  });
});
