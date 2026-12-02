/**
 * Names and places (content/names-places/, scripts/names-places.py): every course has its countries, in its
 * teaching language; places are read and written, people's names only read; their records are keyed
 * `place:`/`name:` and count for no achievement; and the data is credited under its three licences.
 */
import { describe, expect, it } from "vitest";
import { execFileSync } from "node:child_process";
import { checkText } from "@lumenary/core/exercises";
import { courseIds } from "../scripts/vocab-extract.mjs";
import { NP_LISTS, allNpSets, npIndex, npSetFile } from "@/lib/names-places";
import { wordsWritten } from "@/lib/achievements";
import { NAME_PLACE, vocabKey, writeAnswers } from "@/lib/vocab-round";
import { GET } from "@/app/vocabulary/[course]/names-places/[file]/route";
import { GET as listPage, generateStaticParams as listPages } from "@/app/vocabulary/[course]/names-places/[file]/[page]/route";
import { ROOT, read } from "./helpers";

const ids = courseIds();
const words = (id: string, list: "places" | "names") => (npIndex(id)?.lists[list].sets ?? []).flatMap((s) => npSetFile(id, list, s.n).words);

describe("every course", () => {
  for (const id of ids)
    it(`${id}: has its places, with every country in its teaching language, and people's names`, () => {
      const index = npIndex(id)!;
      expect(index.groups.countries!.shipped).toBe(true);
      const places = words(id, "places");
      expect(places.length, id).toBeGreaterThanOrEqual(150);
      expect(places.length, id).toBeLessThanOrEqual(600);
      expect(index.lists.names.count, id).toBeGreaterThanOrEqual(50);
      for (const list of NP_LISTS) for (const w of words(id, list)) expect(w.k, `${id}: ${w.w}`).toBe(`${list === "places" ? "place" : "name"}:${w.w}`);
      expect(new Set(places.map((w) => w.w)).size).toBe(places.length);
    });
});

describe("Spanish", () => {
  const places = words("spanish", "places");
  it("opens with the Spanish-speaking countries and their capitals, and names the world's places as Spanish does", () => {
    expect(places.slice(0, 4).map((w) => [w.w, w.m])).toEqual([
      ["México", "Mexico"],
      ["Ciudad de México", "Mexico City: capital of Mexico"],
      ["Colombia", "Colombia"],
      ["Bogotá", "Bogotá: capital of Colombia"],
    ]);
    const has = (w: string) => places.find((x) => x.w === w);
    for (const w of ["Montevideo", "Buenos Aires", "Alemania", "Estados Unidos", "Londres", "Moscú"]) expect(has(w), w).toBeTruthy();
  });
  it("writes a place's Spanish name, its accents as the exercises take them", () => {
    const alemania = places.find((x) => x.w === "Alemania")!;
    expect(alemania.m).toBe("Germany");
    expect(checkText("Alemania", writeAnswers(alemania))).toBe("right");
    expect(checkText("Mexico", writeAnswers(places.find((x) => x.w === "México")!))).toBe("accents");
  });
  it("gives a person's name its kind and, where Wiktionary has one, the English equivalent", () => {
    const names = words("spanish", "names");
    expect(names.find((x) => x.w === "José")?.m).toBe("a man's name (≈ Joseph)");
    expect(names.find((x) => x.w === "López")?.m).toBe("a surname");
  });
});

describe("the records", () => {
  it("are keyed apart from words and count for no achievement", () => {
    const key = vocabKey("spanish", "place:Alemania");
    expect(NAME_PLACE.test("place:Alemania")).toBe(true);
    const rec = { right: 1, tries: 1, missed: false, updatedAt: "" };
    const progress = { version: 1, lessons: {}, exercises: {}, trails: {}, vocab: { [key]: rec, [vocabKey("spanish", "name:José")]: rec, [vocabKey("spanish", "la casa")]: rec } };
    expect(wordsWritten(1)({ progress } as never).have).toBe(1);
  });
});

describe("the files", () => {
  it("are a JSON file and an HTML table per set", async () => {
    expect(allNpSets().length).toBeGreaterThan(36);
    const res = await GET(new Request("http://x"), { params: Promise.resolve({ course: "spanish", file: "places-001.json" }) });
    expect(((await res.json()) as { words: unknown[] }).words.length).toBe(100);
    const html = await (await listPage(new Request("http://x"), { params: Promise.resolve({ course: "spanish", file: "names-001", page: "index.html" }) })).text();
    expect(listPages().length).toBe(allNpSets().length);
    expect(html).toContain("<table>");
  });
  it("pass scripts/names-places.py --check, and are credited: Wikidata (CC0), Unicode CLDR, Wiktionary and wordfreq (CC BY-SA 4.0)", () => {
    expect(() => execFileSync("python3", ["scripts/names-places.py", "--check"], { cwd: ROOT, stdio: "pipe" })).not.toThrow();
    const a = read("content/names-places/ATTRIBUTION.md");
    for (const s of ["Wikidata", "CC0", "Unicode", "CLDR", "Wiktionary", "wordfreq", "CC BY-SA 4.0"]) expect(a).toContain(s);
  });
});
