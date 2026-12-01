/**
 * The regional varieties plan (docs/varieties.md, scripts/variety-population.mjs): its tables are what
 * the script computes from Unicode CLDR, every language of Lingua has a section with a verdict, and the
 * combined queue is in order of population, most first.
 */
import { describe, expect, it } from "vitest";
import { COURSES, VARIETIES, queue, renderDoc, varieties } from "../scripts/variety-population.mjs";
import { linguaLanguages } from "../scripts/speakers.mjs";
import { read } from "./helpers";

const doc = read("docs/varieties.md");
const { rows } = varieties();

describe("the regional varieties plan", () => {
  it("is what scripts/variety-population.mjs writes", () => {
    expect(doc).toBe(renderDoc(doc));
  });

  it("covers every language Lingua has or plans, each with a verdict", () => {
    expect(Object.keys(COURSES).sort()).toEqual(linguaLanguages());
    const sections = doc.split("\n### ").slice(1);
    expect(sections).toHaveLength(linguaLanguages().length);
    for (const s of sections) expect(s).toMatch(/\n\n\*\*(Major issue|Minor|Not a real issue)/);
    for (const language of linguaLanguages()) expect(rows.some((r) => r.language === language)).toBe(true);
  });

  it("gives each variety one id and a population from CLDR where it can", () => {
    expect(new Set(VARIETIES.map((v) => v.id)).size).toBe(VARIETIES.length);
    expect(rows.find((r) => r.id === "arz")!.population).toBeGreaterThan(50e6);
    expect(rows.find((r) => r.id === "ja-kansai")!.population).toBeNull();
    for (const r of rows) if (r.format === "course") expect(r.via && r.size).toBeTruthy();
  });

  it("queues units and courses by population, most first, leaving out what is taught", () => {
    const q = queue(rows);
    expect(q.every((r) => r.format === "unit" || r.format === "course")).toBe(true);
    for (let i = 1; i < q.length; i++) expect(q[i - 1]!.population!).toBeGreaterThanOrEqual(q[i]!.population!);
  });
});
