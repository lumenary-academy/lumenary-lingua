/**
 * Lumenary Lingua's interface strings (src/i18n/messages): every one of the site's eleven locales has
 * every key, with the same placeholders; the site adds strings without overriding the ones
 * @lumenary/core shares; and every key the site's code looks up exists.
 */
import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { CORE_MESSAGES, LOCALES, makeT } from "@lumenary/core/i18n";
import { i18n } from "@/lib/site";
import { LINGUA_LOCALES } from "@/lib/locales";
import { ROOT, json } from "./helpers";

type Tree = { [k: string]: string | Tree };
function flatten(tree: Tree, prefix = ""): Map<string, string> {
  const out = new Map<string, string>();
  for (const [k, v] of Object.entries(tree)) {
    const key = prefix ? `${prefix}.${k}` : k;
    if (typeof v === "string") out.set(key, v);
    else for (const [kk, vv] of flatten(v, key)) out.set(kk, vv);
  }
  return out;
}
const placeholders = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
const en = flatten(json<Tree>("src/i18n/messages/en.json"));
const core = flatten(CORE_MESSAGES as Tree);

describe("Lingua's message catalogues", () => {
  it("English has only string leaves (no arrays)", () => {
    const walk = (t: unknown): void => {
      expect(Array.isArray(t)).toBe(false);
      if (t && typeof t === "object") Object.values(t).forEach(walk);
    };
    walk(json("src/i18n/messages/en.json"));
  });
  it("add strings without overriding the shared ones (a site's English would lose to the core's translations)", () => {
    expect([...en.keys()].filter((k) => core.has(k))).toEqual([]);
  });
  it("exist for exactly the site's eleven locales: @lumenary/core's six and five more", () => {
    expect(LINGUA_LOCALES).toEqual([...LOCALES, "fr", "pt", "bn", "ru", "id"]);
    expect(i18n.locales).toEqual(LINGUA_LOCALES);
    const files = fs.readdirSync(path.join(ROOT, "src/i18n/messages")).map((f) => f.replace(/\.json$/, ""));
    expect(files.sort()).toEqual([...LINGUA_LOCALES].sort());
  });
  for (const locale of LINGUA_LOCALES.filter((l) => l !== "en")) {
    describe(locale, () => {
      const flat = flatten(json<Tree>(`src/i18n/messages/${locale}.json`));
      it("has exactly the keys English has", () => {
        expect([...flat.keys()].filter((k) => !en.has(k)), "orphan keys").toEqual([]);
        expect([...en.keys()].filter((k) => !flat.has(k)), "missing keys").toEqual([]);
      });
      it("keeps the same {placeholders}", () => {
        for (const [k, v] of flat) expect(placeholders(v), `${locale}: ${k}`).toEqual(placeholders(en.get(k)!));
      });
      it("translates every string", async () => {
        const t = makeT(await i18n.getMessages(locale));
        const english = makeT(await i18n.getMessages("en"));
        // Brand names and similar may be identical; anything longer than a few words must differ.
        for (const k of en.keys()) if (en.get(k)!.split(" ").length > 3) expect(t(k), `${locale}: ${k}`).not.toBe(english(k));
        // The shared strings come from @lumenary/core's catalogue for the locale, too.
        for (const k of ["language.draftNote", "divisions.pending", "nav.about"]) expect(t(k), `${locale}: ${k}`).not.toBe(english(k));
      });
      it("keeps the names that are never translated", () => {
        for (const [k, v] of flat) {
          for (const name of ["Lumenary Academy", "Lumenary Lingua", "Lumenary Scientia", "Gideon Tasks", "Gideon Solutions, LLC", "Apache-2.0", "CC BY-SA 4.0", "$50"])
            if (en.get(k)!.includes(name)) expect(v, `${locale}: ${k} keeps "${name}"`).toContain(name);
        }
      });
    });
  }
});

describe("counts, in each language's own order", () => {
  // A count is a whole string with a {n}, never a number glued to a word in code, so each language puts
  // the number where it goes: before the noun in most, after it in Swahili (masomo 36, maneno 147), and
  // as "noun: n" where the noun's form would change with the number (Russian, Arabic, French and
  // Portuguese words). The picker's card and the courses page show `lingua.lessons`; the vocabulary page
  // shows `vocab.words` under each level, each lesson round and each list of names and places.
  const counts: Record<string, [lessons: string, words: string]> = {
    en: ["{n} lessons", "{n} words"],
    es: ["{n} lecciones", "{n} palabras"],
    ar: ["{n} درسًا", "عدد الكلمات: {n}"],
    hi: ["{n} पाठ", "{n} शब्द"],
    sw: ["masomo {n}", "Maneno {n}"],
    "zh-Hans": ["{n} 课", "{n} 个词"],
    fr: ["{n} leçons", "Mots : {n}"],
    pt: ["{n} lições", "Palavras: {n}"],
    bn: ["{n}টি পাঠ", "{n}টি শব্দ"],
    ru: ["Уроков: {n}", "Слов: {n}"],
    id: ["{n} pelajaran", "{n} kata"],
  };
  it("covers every locale", () => expect(Object.keys(counts).sort()).toEqual([...LINGUA_LOCALES].sort()));
  for (const [locale, [lessons, words]] of Object.entries(counts))
    it(`${locale}: ${lessons}; ${words}`, () => {
      const flat = flatten(json<Tree>(`src/i18n/messages/${locale}.json`));
      expect(flat.get("lingua.lessons")).toBe(lessons);
      expect(flat.get("vocab.words")).toBe(words);
    });
  it("Swahili never puts a number before the thing it counts", () => {
    const sw = flatten(json<Tree>("src/i18n/messages/sw.json"));
    for (const [k, v] of sw) expect(v, k).not.toMatch(/\{\w+\} (masomo|maneno|neno|lugha|kozi|viwango|makundi|jozi|majibu|mazoezi)\b/iu);
  });
});

describe("the site's code", () => {
  const sources = fs
    .readdirSync(path.join(ROOT, "src"), { recursive: true, encoding: "utf8" })
    .filter((f) => /\.tsx?$/.test(f))
    .map((f) => fs.readFileSync(path.join(ROOT, "src", f), "utf8"));
  it("looks up only keys that exist", async () => {
    const all = flatten((await i18n.getMessages("en")) as Tree);
    const used = new Set(sources.flatMap((s) => [...s.matchAll(/\bt\("([a-zA-Z.]+)"/g)].map((m) => m[1]!)));
    expect(used.size).toBeGreaterThan(20);
    expect([...used].filter((k) => !all.has(k))).toEqual([]);
  });
});
