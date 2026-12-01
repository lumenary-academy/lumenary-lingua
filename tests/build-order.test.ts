/**
 * The order in which language pairs are built (src/lib/pairs.ts): by the speakers of the language a
 * pair is taught in, then of the language it teaches (the owner's rule of 1 December 2026, "What we
 * build should follow population"); the queue of planned pairs without a course; the candidates the
 * rule would add next, which are not plans; and the README's list of both.
 */
import { describe, expect, it } from "vitest";
import { courses } from "@/lib/site";
import { PAIRS, buildQueue, byBuildOrder, candidatePairs, courseFor, type Pair } from "@/lib/pairs";
import { speakersOf } from "@/lib/speakers";
import { read } from "./helpers";

const all = courses.getCourses();
const label = (p: Pair) => `${p.learn} via ${p.via}`;
const readme = read("README.md");
const section = readme.slice(readme.indexOf("**What is built next"), readme.indexOf("**Interface languages.**"));

describe("the build order of language pairs", () => {
  it("ranks a pair by its teaching language's speakers, then by its learned language's", () => {
    expect(speakersOf("fr")! > speakersOf("bn")!).toBe(true);
    expect(byBuildOrder({ learn: "ar", via: "fr" }, { learn: "en", via: "bn" })).toBeLessThan(0);
    expect(byBuildOrder({ learn: "en", via: "pt" }, { learn: "es", via: "pt" })).toBeLessThan(0);
    expect(byBuildOrder({ learn: "es", via: "pt" }, { learn: "en", via: "pt" })).toBeGreaterThan(0);
    expect(byBuildOrder({ learn: "de", via: "en" }, { learn: "de", via: "en" })).toBe(0);
  });

  it("queues every planned pair without a course exactly once, in that order", () => {
    const queue = buildQueue(all);
    const planned = PAIRS.flatMap((p) => p.via.map((via) => ({ learn: p.learn, via }))).filter((p) => !courseFor(all, p.learn, p.via));
    expect(queue.map(label).sort()).toEqual(planned.map(label).sort());
    for (let i = 1; i < queue.length; i++) expect(byBuildOrder(queue[i - 1]!, queue[i]!)).toBeLessThan(0);
  });

  it("lists candidates that are neither planned, published nor taught in themselves, in that order", () => {
    const candidates = candidatePairs(all);
    const planned = new Set(PAIRS.flatMap((p) => p.via.map((via) => `${p.learn} via ${via}`)));
    for (const p of candidates) {
      expect(p.learn).not.toBe(p.via);
      expect(planned.has(label(p))).toBe(false);
      expect(courseFor(all, p.learn, p.via)).toBeUndefined();
    }
    expect(new Set(candidates.map(label)).size).toBe(candidates.length);
    for (let i = 1; i < candidates.length; i++) expect(byBuildOrder(candidates[i - 1]!, candidates[i]!)).toBeLessThan(0);
  });

  it("is what the README lists", () => {
    const listed = [...section.matchAll(/\(`([a-z]+)` via `([a-z]+)`\)/g)].map(([, learn, via]) => `${learn} via ${via}`);
    expect(listed).toEqual(buildQueue(all).map(label));
    const candidates = candidatePairs(all).map(label);
    expect(candidates.slice(0, 3)).toEqual(["bn via en", "sw via en", "id via en"]);
    expect(section).toContain(`(${candidates.length} today)`);
    expect(section).toContain(`English taught in German is candidate ${candidates.indexOf("en via de") + 1} of ${candidates.length}`);
    expect(section).toContain(`English taught in Japanese candidate ${candidates.indexOf("en via ja") + 1}`);
  });
});
