/**
 * Names and places (content/names-places/, scripts/names-places.py): every course has its countries, in its
 * teaching language; places are read and written, people's names only read; their records are keyed
 * `place:`/`name:` and count for no achievement; and the data is credited under its licences. People's names
 * come from official sources only (scripts/official-names.py): at most 100 men's names, women's names and
 * surnames, in the source's order, each list with its source and licence, and no list where there is none.
 */
import { describe, expect, it } from "vitest";
import { execFileSync } from "node:child_process";
import { checkText } from "@lumenary/core/exercises";
import { courseIds } from "../scripts/vocab-extract.mjs";
import { NAME_LISTS, NP_LISTS, allNpSets, nameSource, noNames, npIndex, npSetFile, npSetWords, type NpList } from "@/lib/names-places";
import { packManifest } from "@/lib/vocab";
import { courses } from "@/lib/site";
import { wordsWritten } from "@/lib/achievements";
import { NAME_PLACE, readChoices, seeded, vocabKey, writeAnswers } from "@/lib/vocab-round";
import { GET } from "@/app/vocabulary/[course]/names-places/[file]/route";
import { GET as listPage, generateStaticParams as listPages } from "@/app/vocabulary/[course]/names-places/[file]/[page]/route";
import { ROOT, json, read } from "./helpers";

const ids = courseIds();
const words = (id: string, list: NpList) => (npIndex(id)?.lists[list].sets ?? []).flatMap((s) => npSetFile(id, list, s.n).words);

describe("every course", () => {
  for (const id of ids)
    it(`${id}: has its places, with every country in its teaching language, and its names only where an official list has them`, () => {
      const index = npIndex(id)!;
      expect(index.groups.countries!.shipped).toBe(true);
      const places = words(id, "places");
      expect(places.length, id).toBeGreaterThanOrEqual(150);
      expect(places.length, id).toBeLessThanOrEqual(600);
      expect(Object.keys(index.lists), id).toEqual([...NP_LISTS]);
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
    expect(words("spanish", "men").find((x) => x.w === "José")?.m).toBe("a man's name (≈ Joseph)");
    expect(words("spanish", "women").find((x) => x.w === "María Carmen")?.m).toBe("a woman's name");
    expect(words("spanish", "surnames").find((x) => x.w === "López")?.m).toBe("a surname");
  });
});

/** A committed extract's rows: the source's names, in its order. */
const extract = (file: string) =>
  read(`content/names-places/official/extracts/${file}`)
    .trim()
    .split("\n")
    .slice(1)
    .map((l) => l.split(","));
/** Letters alone, in capitals without accents: what INE and the French registers print. */
const bare = (s: string) =>
  s
    .toUpperCase()
    .normalize("NFD")
    .replace(/(?!\u0303)\p{M}/gu, "")
    .normalize("NFC");
const bareLoose = (s: string) => bare(s).normalize("NFD").replace(/\p{M}/gu, "");

describe("people's names", () => {
  const learnOf = (id: string) => courses.getCourse(id, "lingua")!.course.learn!;
  for (const id of ids)
    it(`${id}: at most 100 of each, in the official order, none from anywhere but the committed extracts`, () => {
      const learn = learnOf(id);
      const none = noNames(learn);
      for (const list of NAME_LISTS) {
        const ws = npIndex(id)!.lists[list].sets.flatMap((s) => npSetWords(id, list, s.n));
        const source = nameSource(learn, list);
        expect(ws.length > 0, `${learn} ${list}`).toBe(Boolean(source));
        expect(ws.length, `${id} ${list}`).toBeLessThanOrEqual(100);
        if (!source) {
          expect(none === "all" || (none === "surnames") === (list === "surnames"), `${learn} ${list}`).toBe(true);
          continue;
        }
        expect(none === "all" || (none === "surnames" && list === "surnames") || (none === "first" && list !== "surnames")).toBe(false);
        for (const field of ["publisher", "title", "url", "place", "period", "licence", "licenceUrl", "terms", "read", "credit", "about"] as const) expect(source[field], `${learn} ${list} ${field}`).toBeTruthy();
        expect(source.url).toMatch(/^https:/);
        expect(source.terms).toMatch(/^https:/);
        // the order: the official counts never rise
        ws.forEach((w, i) => i > 0 && expect(ws[i - 1]!.n, `${id} ${list} ${w.w}`).toBeGreaterThanOrEqual(w.n));
        expect(new Set(ws.map((w) => w.w)).size, `${id} ${list}`).toBe(ws.length);
        const rows = extract(`${learn}-${list}.csv`);
        const simplified = learn === "zh" ? new Map(extract("zh-characters.csv").map(([a, b]) => [a!, b!])) : null;
        const published = new Set(rows.map(([name]) => (simplified ? [...name!].map((ch) => simplified.get(ch)).join("") : learn === "ru" ? name!.toUpperCase() : bareLoose(name!))));
        for (const w of ws) expect(published.has(simplified ? w.w : learn === "ru" ? w.w.toUpperCase() : bareLoose(w.w)), `${id} ${list}: ${w.w} is not in the source`).toBe(true);
        // in the source's order, wherever no rule adds two spellings up
        if (learn !== "fr" && learn !== "zh") expect(ws.map((w) => bareLoose(w.w))).toEqual(rows.slice(0, 100).map(([name]) => bareLoose(name!)));
        expect(ws.map((w) => w.n).slice(0, 1)).toEqual([learn === "zh" || learn === "fr" ? ws[0]!.n : Number(rows[0]![1])]);
      }
    });

  it("are the official ones: the first of each list, as its source counts them", () => {
    const first = (id: string, list: NpList) => [npSetWords(id, list, 1)[0]!.w, npSetWords(id, list, 1)[0]!.n];
    expect(first("english", "men")).toEqual(["Jack", 190333]);
    expect(first("english", "surnames")).toEqual(["Smith", 179781]);
    expect(first("spanish", "women")).toEqual(["María Carmen", 618622]);
    expect(first("spanish", "surnames")).toEqual(["García", 1446937]);
    expect(first("french", "surnames")).toEqual(["Martin", 157523]);
    expect(first("portuguese", "women")).toEqual(["Maria", 5699]);
    expect(first("german", "men")).toEqual(["Michael", 3919]);
    expect(first("german", "surnames")).toEqual(["Müller", 48697]);
    expect(first("russian", "women")).toEqual(["Татьяна", 105602]);
    expect(first("russian", "surnames")).toEqual(["Иванов", 18962]);
    expect(npSetFile("chinese", "surnames", 1).words[0]).toMatchObject({ w: "陈", m: "a surname: Chén", k: "name:陈", n: 2618994 });
  });

  it("have none of the old lists' famous people and companies", () => {
    const odd = /obama|trump|merkel|hitler|stalin|putin|обама|трамп|меркель|путин|порошенко|гитлер|сталин|特朗普|奥巴马|波音|希特勒/i;
    for (const id of ids) for (const list of NAME_LISTS) for (const w of words(id, list)) expect(w.w, `${id} ${list}`).not.toMatch(odd);
    // and none of them is in an official list either
    for (const learn of ["en", "es", "fr", "pt", "de", "ru", "zh"]) for (const list of NAME_LISTS) if (nameSource(learn, list)) for (const [name] of extract(`${learn}-${list}.csv`)) expect(name).not.toMatch(odd);
  });

  it("say where they come from, in every locale, and what there is no list of", () => {
    const en = json<{ vocab: { np: { about: Record<string, string>; none: Record<string, string> } } }>("src/i18n/messages/en.json").vocab.np;
    const abouts = new Set<string>();
    for (const id of ids) for (const list of NAME_LISTS) if (nameSource(learnOf(id), list)) abouts.add(nameSource(learnOf(id), list)!.about);
    expect([...abouts].sort()).toEqual(Object.keys(en.about).sort());
    expect(Object.keys(en.none).sort()).toEqual(["all", "first", "surnames"]);
    for (const learn of ["ar", "hi", "ja"]) expect(noNames(learn)).toBe("all");
    expect([noNames("pt"), noNames("zh"), noNames("en")]).toEqual(["surnames", "first", null]);
  });

  it("are asked together, so that Read has different answers, and are one word pack", () => {
    for (const id of ids) {
      const all = NAME_LISTS.flatMap((list) => words(id, list));
      if (!all.length) continue;
      const choices = readChoices(all[0]!, all, seeded(1));
      expect(choices.length, id).toBeGreaterThan(1);
      expect(choices, id).toContain(all[0]!.m);
      const pack = packManifest().packs.find((p) => p.id === `${id}/names`)!;
      expect(pack.files).toEqual(NAME_LISTS.filter((l) => npIndex(id)!.lists[l].count).map((l) => `/vocabulary/${id}/names-places/${l}-001.json`));
    }
    expect(packManifest().packs.some((p) => p.id === "arabic/names")).toBe(false);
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
    const html = await (await listPage(new Request("http://x"), { params: Promise.resolve({ course: "spanish", file: "surnames-001", page: "index.html" }) })).text();
    expect(listPages().length).toBe(allNpSets().length);
    expect(html).toContain("<table>");
    for (const s of ["García", "1,446,937", "Instituto Nacional de Estadística", "CC BY 4.0", "Elaboración propia con datos extraídos del sitio web del INE"]) expect(html).toContain(s);
  });
  it("pass scripts/names-places.py --check, and are credited: Wikidata (CC0), Unicode CLDR, Wiktionary and wordfreq (CC BY-SA 4.0), and every official source", () => {
    expect(() => execFileSync("python3", ["scripts/names-places.py", "--check"], { cwd: ROOT, stdio: "pipe" })).not.toThrow();
    const a = read("content/names-places/ATTRIBUTION.md");
    for (const s of ["Wikidata", "CC0", "Unicode", "CLDR", "Wiktionary", "wordfreq", "CC BY-SA 4.0"]) expect(a).toContain(s);
    for (const id of ids) for (const list of NAME_LISTS) {
      const s = nameSource(courses.getCourse(id, "lingua")!.course.learn!, list);
      if (s) for (const x of [s.publisher, s.url, s.licence, s.terms, s.credit]) expect(a).toContain(x);
    }
  });
});
