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
 * It also holds `top`: the world's 100 most spoken languages by the same figures, which the courses
 * page's "All languages" view lists (src/lib/languages.ts). The languages counted are those of Lumenary
 * Scientia's registry (scripts/registry-tags.json, its tags and English names copied from it), so Lingua lists the same languages
 * with the same exclusions and the same treatment of macrolanguages and varieties; a registry tag with
 * the same language and script as one of Lingua's languages takes Lingua's tag ("zh-Hans" is "zh").
 * Every one of Lingua's languages is kept, in the top 100 or not. Their names go to a file of their
 * own, src/lib/language-names.json, which only the server reads (src/lib/speakers.json also reaches
 * the browser, through the picker's order): each has its names from Unicode CLDR 49's locale data (the `cldr-localenames-full` package, pinned in package.json): its own name, where
 * CLDR has its locale (`endonym`), and its name in each of the site's eleven locales, in English where a
 * locale has none (and the registry's English name where CLDR has none at all, as for `mey`).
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
export const NAMES_FILE = path.join(ROOT, "src/lib/language-names.json");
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

/** How many languages the "All languages" view lists. */
export const TOP = 100;

/** The site's eleven locales, as src/lib/locales.ts lists them (tests/languages.test.ts checks). */
export const SITE_LOCALES = ["en", "es", "ar", "hi", "zh-Hans", "sw", "fr", "pt", "bn", "ru", "id"];

/** Lumenary Scientia's registry languages, `{ tag, name }` with the registry's English name (scripts/registry-tags.json). */
export const registryLanguages = () => JSON.parse(fs.readFileSync(path.join(ROOT, "scripts/registry-tags.json"), "utf8")).languages;

/** CLDR's locale display data, by locale folder, or null where CLDR has no such locale. */
function localeNames() {
  const dir = path.join(path.dirname(require.resolve("cldr-localenames-full/package.json")), "main");
  const cache = new Map();
  // A locale may lack a file (`mg` has no scripts.json): that part is then empty.
  const read = (locale, file) => (fs.existsSync(path.join(dir, locale, file)) ? JSON.parse(fs.readFileSync(path.join(dir, locale, file), "utf8")).main[locale].localeDisplayNames : {});
  return (locale) => {
    if (!cache.has(locale)) {
      const ok = fs.existsSync(path.join(dir, locale, "languages.json"));
      cache.set(locale, ok ? { languages: read(locale, "languages.json").languages, scripts: read(locale, "scripts.json").scripts ?? {}, pattern: read(locale, "localeDisplayNames.json").localeDisplayPattern?.localePattern ?? "{0} ({1})" } : null);
    }
    return cache.get(locale);
  };
}

/** A tag's name in a CLDR locale: its own entry, else its language's with its script ("Punjabi (Arabic)"), else none. */
function nameIn(names, tag, locale) {
  const d = names(locale);
  if (!d) return null;
  if (d.languages[tag]) return d.languages[tag];
  const [lang, script] = tag.split("-");
  if (script && /^[A-Z][a-z]{3}$/.test(script) && d.languages[lang] && d.scripts[script]) return d.pattern.replace("{0}", d.languages[lang]).replace("{1}", d.scripts[script]);
  return null;
}

/** Each tag's speakers and the CLDR codes counted, most first; ties, and tags CLDR has no figures for (last), by tag. */
function count(tags, data) {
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
  return rows.sort((a, b) => (b.speakers ?? -1) - (a.speakers ?? -1) || a.tag.localeCompare(b.tag));
}

/**
 * The world's TOP most spoken languages among the registry's, and any of Lingua's that are not among
 * them, most speakers first, each with its names. A registry tag that is one of Lingua's languages
 * (same language and script) takes Lingua's tag and keeps the registry's as `registry`.
 */
export function topLanguages(lingua = linguaLanguages(), registry = registryLanguages(), data = cldr()) {
  const names = localeNames();
  const ours = new Map(lingua.map((tag) => [languageScript(tag, data.likely), tag]));
  const registryName = new Map(registry.map((l) => [l.tag, l.name]));
  const counted = count(registry.map((l) => l.tag), data);
  const top = counted.slice(0, TOP);
  const kept = new Set(top.map((r) => languageScript(r.tag, data.likely)));
  const extra = counted.filter((r) => ours.has(languageScript(r.tag, data.likely)) && !kept.has(languageScript(r.tag, data.likely)));
  return [...top, ...extra].map((r) => {
    const tag = ours.get(languageScript(r.tag, data.likely)) ?? r.tag;
    // CLDR has no name for a few (`mey`): the registry's English name then.
    const english = nameIn(names, r.tag, "en") ?? registryName.get(r.tag) ?? r.tag;
    const endonym = nameIn(names, r.tag, r.tag);
    return {
      tag,
      ...(tag !== r.tag ? { registry: r.tag } : {}),
      speakers: r.speakers,
      cldr: r.cldr,
      ...(endonym ? { endonym } : {}),
      names: Object.fromEntries(SITE_LOCALES.map((locale) => [locale, nameIn(names, r.tag, locale) ?? english])),
    };
  });
}

export function speakers(tags = linguaLanguages(), data = cldr()) {
  // Most speakers first; ties, and languages CLDR has no figures for (last), by tag.
  const rows = count(tags, data);
  return {
    source: {
      dataset: "Unicode CLDR, supplemental territoryInfo, likelySubtags and languageAlias; names from the locale display names (cldr-localenames-full)",
      cldrVersion: data.version,
      package: `cldr-core@${data.pkg}`,
      url: `https://cldr.unicode.org/downloads/cldr-${data.version}`,
    },
    method:
      "speakers: Σ over CLDR territories of population × the language's populationPercent (first and second language), rounded to the nearest thousand; a tag matches the CLDR languages with the same language and script after likely subtags (zh is CLDR's zh, Simplified); order: most speakers first, then tag. top: the 100 registry languages (Lumenary Scientia's, scripts/registry-tags.json) with the most speakers, and any of Lingua's not among them (their names are in src/lib/language-names.json). Written by scripts/speakers.mjs.",
    languages: rows,
    // The names go to src/lib/language-names.json (languageNames below).
    top: topLanguages(tags, registryLanguages(), data).map(({ endonym, names, ...l }) => l),
  };
}

/** The names of the `top` languages, by tag: their own name where CLDR has it, and their name in each of the site's locales. */
export function languageNames(tags = linguaLanguages(), data = cldr()) {
  const dir = path.dirname(require.resolve("cldr-localenames-full/package.json"));
  return {
    source: {
      dataset: "Unicode CLDR, locale display names (languages, scripts, localeDisplayPattern)",
      package: `cldr-localenames-full@${JSON.parse(fs.readFileSync(path.join(dir, "package.json"), "utf8")).version}`,
    },
    method: "names[locale]: CLDR's name in that locale, else its English name, else the registry's English name; endonym: the name in the language's own locale, where CLDR has that locale. Written by scripts/speakers.mjs.",
    languages: Object.fromEntries(topLanguages(tags, registryLanguages(), data).map((l) => [l.tag, { ...(l.endonym ? { endonym: l.endonym } : {}), names: l.names }])),
  };
}

export const render = (s) => `${JSON.stringify(s, null, 2)}\n`;

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const text = render(speakers());
  const names = render(languageNames());
  if (process.argv.includes("--check")) {
    const current = (file, want) => fs.existsSync(file) && fs.readFileSync(file, "utf8") === want;
    const ok = current(SPEAKERS_FILE, text) && current(NAMES_FILE, names);
    if (!ok) console.error("src/lib/speakers.json or src/lib/language-names.json is out of date: run node scripts/speakers.mjs");
    process.exit(ok ? 0 : 1);
  }
  fs.writeFileSync(SPEAKERS_FILE, text);
  fs.writeFileSync(NAMES_FILE, names);
  const s = JSON.parse(text);
  console.log(`speakers (CLDR ${s.source.cldrVersion}): ${s.languages.length} languages`);
  for (const l of s.languages) console.log(`  ${l.tag.padEnd(4)} ${((l.speakers ?? 0) / 1e6).toFixed(0).padStart(6)}M  ${l.cldr.join(" ")}`);
}
