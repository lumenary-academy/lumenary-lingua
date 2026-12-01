/**
 * Lumenary Lingua's achievements (src/lib/achievements.ts): ids frozen and unique, every one titled and
 * described in every locale, nothing commercial or competitive in what they say, and each measured
 * truthfully from what the site records (lessons opened, exercises solved where they were solved),
 * against the catalogue the static export serves at /achievements.json.
 */
import { describe, expect, it } from "vitest";
import { checkAchievements, evaluate, factsOf, type AchievementCatalogue } from "@lumenary/core/achievements/engine";
import { CORE_MESSAGES, makeT } from "@lumenary/core/i18n";
import { emptyProgress, withAttempt, type ProgressStore } from "@lumenary/core/progress";
import { ACHIEVEMENTS, CATALOGUE_URL, LEVELS } from "@/lib/achievements";
import { LINGUA_LOCALES } from "@/lib/locales";
import { courses, i18n } from "@/lib/site";
import { GET } from "@/app/achievements.json/route";
import sitemap from "@/app/sitemap";

/** The shipped ids. Learners' browsers store them: never rename or reuse one; add new ones at the end. */
const SHIPPED = [
  "first-lesson",
  "lessons-10",
  "lessons-25",
  "first-exercise",
  "exercises-10",
  "exercises-100",
  "exercises-250",
  "lesson-complete",
  "level-a1",
  "level-a2",
  "level-b1",
  "level-b2",
  "level-c1",
  "level-c2",
  "course-explored",
  "course-complete",
  "courses-2",
  "first-word",
  "words-50",
  "words-250",
  "words-1000",
  "words-read-100",
  "vocab-level",
  "vocab-course",
  "vocab-courses-2",
];

const at = "2026-12-01T10:00:00.000Z";

describe("the achievements", () => {
  it("are the shipped list, with unique kebab-case ids", () => {
    expect(ACHIEVEMENTS.map((a) => a.id)).toEqual(SHIPPED);
    expect(checkAchievements(ACHIEVEMENTS)).toEqual([]);
  });
  it("are listed under groups the core names, and Lingua's own words", () => {
    const t = makeT(CORE_MESSAGES);
    const own = new Set(["words"]);
    for (const g of new Set(ACHIEVEMENTS.map((a) => a.group))) if (!own.has(g)) expect(t(`achievements.groups.${g}`), g).not.toBe(`achievements.groups.${g}`);
    expect(t("achievements.groups.words")).toBe("achievements.groups.words");
  });
  for (const locale of LINGUA_LOCALES)
    it(`have a title, a description and a group heading in ${locale}`, async () => {
      const t = makeT(await i18n.getMessages(locale));
      for (const g of new Set(ACHIEVEMENTS.map((a) => a.group))) expect(t(`achievements.groups.${g}`), `${locale}: ${g}`).not.toBe(`achievements.groups.${g}`);
      for (const { id } of ACHIEVEMENTS)
        for (const kind of ["titles", "descriptions"]) {
          const key = `achievements.${kind}.${id}`;
          expect(t(key), `${locale}: ${key}`).not.toBe(key);
        }
    });
});

describe("what achievements say", () => {
  /** Anything that sells, pressures or compares: achievements reward learning only. */
  const DENY = [
    /\btutor/i,
    /\bteacher/i,
    /\bclass(es)?\b/i,
    /\bprep\b/i,
    /\bgideon\b/i,
    /\btasks?\b/i,
    /\bbuy/i,
    /\bbought\b/i,
    /\bpurchas/i,
    /\bprice/i,
    /\bpay/i,
    /\bpaid\b/i,
    /\bcost/i,
    /\bfree trial/i,
    /\bsubscri/i,
    /\bupgrade/i,
    /\bpremium\b/i,
    /\bpro\b/i,
    /\bplan\b/i,
    /\bshop/i,
    /\bsale\b/i,
    /\bdiscount/i,
    /\bcoupon/i,
    /\boffer/i,
    /\bsponsor/i,
    /\bpartner/i,
    /\badvert/i,
    /\bsign[ -]?up\b/i,
    /\bregister/i,
    /\baccount\b/i,
    /\bshare\b/i,
    /\binvite/i,
    /\brefer/i,
    /\bfriend/i,
    /\bstreak/i,
    /\bleaderboard/i,
    /\brank/i,
    /\bbeat\b/i,
    /\bdon[’']t lose\b/i,
    /\bdaily\b/i,
    /\bevery day\b/i,
    /\bin a row\b/i,
    /\bconsecutive/i,
    /\bfast/i,
    /\bquick/i,
    /\btimer/i,
  ];
  const strings = async (locale: (typeof LINGUA_LOCALES)[number]) => {
    const t = makeT(await i18n.getMessages(locale));
    const own = [...ACHIEVEMENTS.flatMap(({ id }) => [t(`achievements.titles.${id}`), t(`achievements.descriptions.${id}`)]), t("achievements.groups.words")];
    const shared = ["title", "lead", "off", "count", "unlocked", "unlockedOn", "locked", "progress", "notice.one", "notice.many", "notice.more", "notice.see", "notice.dismiss"].map((k) => t(`achievements.${k}`));
    return [...own, ...shared];
  };
  it("is never commercial or competitive (English)", async () => {
    for (const s of await strings("en")) for (const word of DENY) expect(s, String(word)).not.toMatch(word);
  });
  for (const locale of LINGUA_LOCALES)
    it(`names no product, price or brand in ${locale}`, async () => {
      for (const s of await strings(locale)) expect(s).not.toMatch(/[$€£₹¥]|Gideon|Prep|Tasks|Peace Cat|Keep\b|Lumenary/);
    });
});

describe("the catalogue at /achievements.json", () => {
  it("is served by a static route", async () => {
    expect(CATALOGUE_URL).toBe("/achievements.json");
    const served = (await GET().json()) as AchievementCatalogue;
    expect(served.version).toBe(1);
    expect(served.courses.map((c) => c.key).sort()).toEqual(courses.getCourses().map((c) => c.path).sort());
  });
  it("lists every lesson, keyed as progress records it, with its distinct exercises", async () => {
    const served = (await GET().json()) as AchievementCatalogue;
    for (const c of courses.getCourses()) {
      const entry = served.courses.find((x) => x.key === c.path)!;
      expect(entry.levels.map((l) => l.id)).toEqual(c.course.levels.map((l) => l.id));
      for (const slug of c.slugs) {
        const lesson = entry.levels.flatMap((l) => l.lessons).find((l) => l.key === `${c.path}/${slug}`);
        expect(lesson, `${c.path}/${slug}`).toBeDefined();
        expect(lesson!.exercises).toBe(new Set(courses.getCourseExercises(c, slug).map((e) => e.id)).size);
      }
    }
  });
  it("has every level an achievement names, in every course", async () => {
    const served = (await GET().json()) as AchievementCatalogue;
    for (const c of served.courses) expect(c.levels.map((l) => l.id), c.key).toEqual([...LEVELS]);
  });
  it("is not a page of the sitemap", () => {
    expect(sitemap().some((u) => u.url.includes("achievements") || u.url.includes("/progress/"))).toBe(false);
  });
});

describe("measured from what the site records", () => {
  const catalogue = (async () => (await GET().json()) as AchievementCatalogue)();
  const unlocked = async (store: ProgressStore) => evaluate(ACHIEVEMENTS, factsOf(store, await catalogue)).filter((r) => r.met).map((r) => r.id);
  const course = courses.getCourses().find((c) => c.path === "spanish")!;
  const level = (id: string) => course.course.levels.find((l) => l.id === id)!.lessons;
  /** Solves every exercise of these lessons, each in its own lesson, as the lesson pages record them. */
  const solveAll = (store: ProgressStore, slugs: string[]) =>
    slugs.reduce((s, slug) => courses.getCourseExercises(course, slug).reduce((acc, e) => withAttempt(acc, e.id, true, `spanish/${slug}`, at), s), store);

  it("unlocks nothing for nothing", async () => {
    expect(await unlocked(emptyProgress())).toEqual([]);
  });
  it("counts a first lesson and a first answer", async () => {
    const s = withAttempt({ ...emptyProgress(), lessons: { [`spanish/${course.slugs[0]}`]: { visitedAt: at } } }, "anything", true, undefined, at);
    expect(await unlocked(s)).toEqual(["first-lesson", "first-exercise"]);
  });
  it("completes a lesson, and then level A1, only with every exercise solved there", async () => {
    const a1 = level("a1");
    const oneLesson = solveAll(emptyProgress(), [a1[0]!]);
    expect(await unlocked(oneLesson)).toContain("lesson-complete");
    expect(await unlocked(oneLesson)).not.toContain("level-a1");
    const allButOne = solveAll(emptyProgress(), a1.slice(0, -1));
    expect(await unlocked(allButOne)).not.toContain("level-a1");
    const whole = solveAll(emptyProgress(), a1);
    expect(await unlocked(whole)).toContain("level-a1");
    expect(await unlocked(whole)).not.toContain("level-a2");
  });
  it("does not credit answers whose lesson is unknown to any lesson or level", async () => {
    const s = level("a1").reduce((acc, slug) => courses.getCourseExercises(course, slug).reduce((x, e) => withAttempt(x, e.id, true, undefined, at), acc), emptyProgress());
    const got = await unlocked(s);
    expect(got).toContain("exercises-10");
    expect(got).not.toContain("lesson-complete");
    expect(got).not.toContain("level-a1");
  });
  it("needs lessons in two courses for a second course", async () => {
    const [a, b] = courses.getCourses();
    const s = { ...emptyProgress(), lessons: { [`${a!.path}/${a!.slugs[0]}`]: { visitedAt: at }, [`${b!.path}/${b!.slugs[0]}`]: { visitedAt: at } } };
    expect(await unlocked(s)).toContain("courses-2");
  });
});
