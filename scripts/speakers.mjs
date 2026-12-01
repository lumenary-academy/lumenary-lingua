#!/usr/bin/env node
/**
 * speakers.mjs: how many people speak each of Lumenary Lingua's languages, from one cited, dated
 * dataset, Unicode CLDR's supplemental territory data (the `cldr-core` package, pinned in
 * package.json). Writes src/lib/speakers.json, which orders every list of languages on the site
 * (src/lib/speakers.ts): the picker's menus, the courses page's groups and filters, the pairs matrix.
 *
 * The languages are those of src/lib/pairs.ts and of every course (content/lingua/<course>/course.json:
 * the language it teaches and the one it is taught in), as base languages ("zh-Hans" is "zh").
 *
 *   speakers  Σ over CLDR territories of population × the language's populationPercent: CLDR's
 *             estimate of the people in each territory who use the language, first or second
 *             language alike, rounded to the nearest thousand. A tag matches the CLDR languages with
 *             the same language and script once both are expanded with CLDR's likely subtags, so
 *             "zh" is CLDR's "zh" (Simplified), not "zh_Hant"; a tag CLDR replaces by a language in
 *             one country (its languageAlias: "prs" is "fa-AF") counts that language there only.
 *             The same computation as Lumenary Scientia's scripts/language-priority.mjs.
 *
 *   node scripts/speakers.mjs           # write the file
 *   node scripts/speakers.mjs --check   # exit 1 if the file is out of date
 */
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
export const SPEAKERS_FILE = path.join(ROOT, "src/lib/speakers.json");
const require = createRequire(import.meta.url);

function cldr() {
  const dir = path.dirname(require.resolve("cldr-core/package.json"));
  const load = (f) => JSON.parse(fs.readFileSync(path.join(dir, "supplemental", f), "utf8")).supplemental;
  const info = load("territoryInfo.json");
  return {
    version: info.version._cldrVersion,
    pkg: JSON.parse(fs.readFileSync(path.join(dir, "package.json"), "utf8")).version,
    territories: info.territoryInfo,
    likely: load("likelySubtags.json").likelySubtags,
    aliases: load("aliases.json").metadata.alias.languageAlias,
  };
}

const base = (tag) => tag.toLowerCase().split("-")[0];

/** Lingua's languages: every language of src/lib/pairs.ts and of every course, as base languages, by tag. */
export function linguaLanguages() {
  const pairs = fs.readFileSync(path.join(ROOT, "src/lib/pairs.ts"), "utf8");
  const tags = [...pairs.matchAll(/\{\s*learn:\s*"([^"]+)",\s*via:\s*\[([^\]]*)\]/g)].flatMap(([, learn, via]) => [learn, ...[...via.matchAll(/"([^"]+)"/g)].map((m) => m[1])]);
  const dir = path.join(ROOT, "content/lingua");
  for (const course of fs.readdirSync(dir)) {
    const file = path.join(dir, course, "course.json");
    if (!fs.existsSync(file)) continue;
    const c = JSON.parse(fs.readFileSync(file, "utf8"));
    tags.push(...[c.learn, c.locale].filter(Boolean));
  }
  return [...new Set(tags.map(base))].sort();
}

/** "lang-Script" for a BCP 47 tag or a CLDR code (`zh_Hant`), via CLDR's likely subtags. */
export function languageScript(code, likely) {
  const parts = code.replace(/_/g, "-").split("-");
  const lang = parts[0].toLowerCase();
  const script = parts.slice(1).find((p) => /^[A-Za-z]{4}$/.test(p));
  if (script) return `${lang}-${script[0].toUpperCase()}${script.slice(1).toLowerCase()}`;
  const max = likely[lang];
  const s = max?.split("-").find((p, i) => i > 0 && /^[A-Za-z]{4}$/.test(p));
  return s ? `${lang}-${s}` : lang;
}

/** Speakers of every CLDR language code: Σ population × populationPercent. */
function cldrSpeakers(data) {
  const out = new Map();
  for (const info of Object.values(data.territories)) {
    const population = Number(info._population ?? 0);
    for (const [code, lp] of Object.entries(info.languagePopulation ?? {})) out.set(code, (out.get(code) ?? 0) + (population * Number(lp._populationPercent ?? 0)) / 100);
  }
  return out;
}

/** A tag CLDR replaces by a language in one country (`prs` → `fa-AF`): that language's largest share of that country. */
function regionalAlias(tag, data) {
  const m = /^([a-z]{2,3})-([A-Z]{2})$/.exec(data.aliases[tag]?._replacement ?? "");
  const info = m && data.territories[m[2]];
  if (!info) return null;
  const codes = Object.entries(info.languagePopulation ?? {}).filter(([c]) => c.split("_")[0] === m[1]);
  if (!codes.length) return null;
  const percent = Math.max(...codes.map(([, lp]) => Number(lp._populationPercent ?? 0)));
  return { speakers: (Number(info._population ?? 0) * percent) / 100, cldr: codes.map(([c]) => `${c}@${m[2]}`).sort() };
}

export function speakers(tags = linguaLanguages(), data = cldr()) {
  const figures = cldrSpeakers(data);
  const byKey = new Map();
  for (const [code, n] of figures) {
    const key = languageScript(code, data.likely);
    byKey.set(key, [...(byKey.get(key) ?? []), [code, n]]);
  }
  const rows = tags.map((tag) => {
    const matched = byKey.get(languageScript(tag, data.likely)) ?? [];
    const alias = matched.length ? null : regionalAlias(tag, data);
    const n = alias ? alias.speakers : matched.reduce((sum, [, x]) => sum + x, 0);
    return { tag, speakers: matched.length || alias ? Math.round(n / 1000) * 1000 : null, cldr: alias ? alias.cldr : matched.map(([c]) => c).sort() };
  });
  // Most speakers first; ties, and languages CLDR has no figures for (last), by tag.
  rows.sort((a, b) => (b.speakers ?? -1) - (a.speakers ?? -1) || a.tag.localeCompare(b.tag));
  return {
    source: {
      dataset: "Unicode CLDR, supplemental territoryInfo, likelySubtags and languageAlias",
      cldrVersion: data.version,
      package: `cldr-core@${data.pkg}`,
      url: `https://cldr.unicode.org/downloads/cldr-${data.version}`,
    },
    method:
      "speakers: Σ over CLDR territories of population × the language's populationPercent (first and second language), rounded to the nearest thousand; a tag matches the CLDR languages with the same language and script after likely subtags (zh is CLDR's zh, Simplified); order: most speakers first, then tag. Written by scripts/speakers.mjs.",
    languages: rows,
  };
}

export const render = (s) => `${JSON.stringify(s, null, 2)}\n`;

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const text = render(speakers());
  if (process.argv.includes("--check")) {
    const ok = fs.existsSync(SPEAKERS_FILE) && fs.readFileSync(SPEAKERS_FILE, "utf8") === text;
    if (!ok) console.error("src/lib/speakers.json is out of date: run node scripts/speakers.mjs");
    process.exit(ok ? 0 : 1);
  }
  fs.writeFileSync(SPEAKERS_FILE, text);
  const s = JSON.parse(text);
  console.log(`speakers (CLDR ${s.source.cldrVersion}): ${s.languages.length} languages`);
  for (const l of s.languages) console.log(`  ${l.tag.padEnd(4)} ${((l.speakers ?? 0) / 1e6).toFixed(0).padStart(6)}M  ${l.cldr.join(" ")}`);
}
