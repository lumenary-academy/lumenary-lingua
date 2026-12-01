#!/usr/bin/env node
/**
 * variety-population.mjs: the plan for regional varieties (docs/varieties.md), with each variety's
 * population from one cited, dated dataset, Unicode CLDR's supplemental territory data (the
 * `cldr-core` package, pinned in package.json). Nothing here is built; this only orders the plan.
 *
 *   population  Σ over the variety's countries of population × the share CLDR gives the language
 *               there (`populationPercent`, first and second language alike), rounded to the nearest
 *               thousand. Where CLDR has a code of its own for the variety (`arz`, `ary`, `apc`, `pcm`,
 *               `yue`, `gsw`…) it is that code; otherwise the language's (`en` in India, `es` in
 *               Mexico). Where CLDR lists one language under two scripts in a country (`yue` and
 *               `yue_Hans` in China), the larger share counts, so nobody is counted twice. Which
 *               countries make up a variety is a judgement: every mapping is in VARIETIES below and
 *               in the doc's tables.
 *   order       population, most first, then id. Population decides only the order in which the
 *               plan is built; varieties are never ranked as better or worse.
 *   lessons     how many lessons of the language's course taught in English mention the variety
 *               (a regular expression over content/lingua/<course>/lessons/<slug>/lesson.mdx).
 *
 * The doc's tables sit between `<!-- varieties:<block> -->` and `<!-- /varieties:<block> -->`
 * markers, one block per language and one for the combined queue; this script writes them.
 *
 *   node scripts/variety-population.mjs           # rewrite the tables in docs/varieties.md
 *   node scripts/variety-population.mjs --check   # exit 1 if they are out of date
 */
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
export const DOC = path.join(ROOT, "docs/varieties.md");
const require = createRequire(import.meta.url);

/** The language's course taught in English, whose lessons are searched; none for bn, sw and id. */
export const COURSES = { en: "english", zh: "chinese", hi: "hindi", es: "spanish", ar: "arabic", fr: "french", bn: null, pt: "portuguese", ru: "russian", sw: null, id: null, de: "german", ja: "japanese" };

/** Courses a unit for each language would go in, by teaching language (src/lib/pairs.ts). */
const UNIT_VIA = {
  en: "all English courses (en, es, zh, hi, ar, fr, sw; planned pt, bn, ru, id)",
  zh: "en",
  hi: "en",
  es: "en (planned pt)",
  fr: "en, ar",
  pt: "en, es",
  ru: "en",
  de: "en",
  ja: "en",
};
const UNIT = "6 lessons in each course";

/**
 * format: "taught"   the course's own standard, or a variety it already teaches side by side;
 *         "unit"     a 6-lesson add-on unit inside the existing course (mutually intelligible);
 *         "course"   a full course of its own (a spoken variety far from the standard, or a separate language);
 *         "teaching" a language Lingua teaches in but not (yet) teaches: a choice of how to write, not a build.
 * cldr: the CLDR codes counted; countries: ISO 3166 codes, or null for every territory CLDR lists.
 * mentions: a regular expression for the lessons that mention the variety.
 */
export const VARIETIES = [
  // English
  { id: "en-US", language: "en", name: "US English", cldr: ["en"], countries: ["US"], format: "taught", mentions: /American|en-US/ },
  { id: "en-GB", language: "en", name: "British English", cldr: ["en"], countries: ["GB"], format: "taught", mentions: /British|en-GB/ },
  { id: "en-IN", language: "en", name: "Indian English", cldr: ["en"], countries: ["IN"], format: "unit", mentions: /India/ },
  { id: "en-PK", language: "en", name: "Pakistani English", cldr: ["en"], countries: ["PK"], format: "unit", mentions: /Pakistan/ },
  { id: "en-NG", language: "en", name: "Nigerian English", cldr: ["en"], countries: ["NG"], format: "unit", mentions: /Nigeria/ },
  { id: "en-PH", language: "en", name: "Philippine English", cldr: ["en"], countries: ["PH"], format: "unit", mentions: /Philippin|Filipino/ },
  { id: "en-EA", language: "en", name: "East African English (Kenyan, Ugandan, Tanzanian)", cldr: ["en"], countries: ["KE", "UG", "TZ"], format: "unit", mentions: /Kenya|Uganda|Tanzania/ },
  { id: "en-CA", language: "en", name: "Canadian English", cldr: ["en"], countries: ["CA"], format: "unit", mentions: /Canad/ },
  { id: "en-AU", language: "en", name: "Australian and New Zealand English", cldr: ["en"], countries: ["AU", "NZ"], format: "unit", mentions: /Australia|New Zealand/ },
  { id: "en-ZA", language: "en", name: "South African English", cldr: ["en"], countries: ["ZA"], format: "unit", mentions: /South Africa/ },
  { id: "en-SG", language: "en", name: "Singapore and Malaysian English", cldr: ["en"], countries: ["SG", "MY"], format: "unit", mentions: /Singapore|Malaysia/ },
  { id: "en-GH", language: "en", name: "Ghanaian English", cldr: ["en"], countries: ["GH"], format: "unit", mentions: /Ghana/ },
  { id: "en-IE", language: "en", name: "Irish English", cldr: ["en"], countries: ["IE"], format: "unit", mentions: /Ireland|Irish/ },
  { id: "en-029", language: "en", name: "Caribbean English", cldr: ["en"], countries: ["JM", "TT", "BB", "BS", "GY", "BZ", "AG", "DM", "GD", "KN", "LC", "VC"], format: "unit", mentions: /Caribbean|Jamaica|Trinidad|Barbad/ },
  { id: "pcm", language: "en", name: "Nigerian Pidgin (Naijá)", cldr: ["pcm"], countries: null, format: "course", via: "en", size: "36 lessons (A1–C2)", mentions: /Pidgin|Naij/ },
  { id: "kri", language: "en", name: "Krio (Sierra Leone)", cldr: ["kri"], countries: null, format: "course", via: "en", size: "24 lessons (A1–B2)", mentions: /Krio/ },
  { id: "jam", language: "en", name: "Jamaican Creole (Patwa)", cldr: ["jam"], countries: null, format: "course", via: "en", size: "24 lessons (A1–B2)", mentions: /Patois|Patwa|Jamaican Creole/ },
  { id: "wes", language: "en", name: "Cameroonian Pidgin", cldr: ["wes"], countries: null, format: "course", via: "en, fr", size: "24 lessons (A1–B2)", mentions: /Cameroonian Pidgin|Kamtok/ },
  // Chinese
  { id: "zh-CN", language: "zh", name: "Mainland Mandarin (Putonghua, Simplified)", cldr: ["zh"], countries: ["CN"], format: "taught" },
  { id: "zh-TW", language: "zh", name: "Taiwan Mandarin (Guoyu: Traditional characters, zhuyin, vocabulary)", cldr: ["zh_Hant"], countries: ["TW"], format: "unit", mentions: /Taiwan/ },
  { id: "zh-SG", language: "zh", name: "Singapore and Malaysian Mandarin (Huayu)", cldr: ["zh"], countries: ["SG", "MY"], format: "unit", mentions: /Singapore|Malaysia/ },
  { id: "wuu", language: "zh", name: "Wu (Shanghainese as the reference)", cldr: ["wuu"], countries: null, format: "course", via: "zh, en", size: "24 lessons (A1–B2)", mentions: /Shanghai|\bWu\b/ },
  { id: "yue", language: "zh", name: "Cantonese", cldr: ["yue", "yue_Hans"], countries: null, format: "course", via: "en, zh", size: "36 lessons (A1–C2)", mentions: /Cantonese/ },
  { id: "nan", language: "zh", name: "Hokkien / Min Nan (incl. Taiwanese)", cldr: ["nan", "nan_Hant"], countries: null, format: "course", via: "en, zh", size: "24 lessons (A1–B2)", mentions: /Hokkien|Min Nan|Taiwanese/ },
  { id: "hak", language: "zh", name: "Hakka", cldr: ["hak", "hak_Hant"], countries: null, format: "course", via: "zh, en", size: "24 lessons (A1–B2)", mentions: /Hakka/ },
  // Hindi
  { id: "hi-IN", language: "hi", name: "Standard Hindi", cldr: ["hi"], countries: null, format: "taught" },
  { id: "ur", language: "hi", name: "Urdu", cldr: ["ur"], countries: null, format: "course", via: "en, hi", size: "36 lessons via English; about 12 via Hindi (Nastaliq script and formal vocabulary)", mentions: /Urdu/ },
  { id: "hi-regional", language: "hi", name: "Regional colloquial Hindi (Mumbai, Hyderabad/Dakhini, Bihar, Kolkata)", cldr: [], countries: [], format: "unit", mentions: /Mumbai|Bambaiya|Hyderabad|Dakhini|Bihar/ },
  // Spanish
  { id: "es-MX", language: "es", name: "Mexican Spanish", cldr: ["es"], countries: ["MX"], format: "unit", mentions: /México|Mexic/ },
  { id: "es-AND", language: "es", name: "Andean Spanish", cldr: ["es"], countries: ["CO", "EC", "PE", "BO"], format: "unit", mentions: /Colombia|Ecuador|Perú|Peru|Bolivia|Andean|Andes/ },
  { id: "es-RP", language: "es", name: "Rioplatense Spanish (Buenos Aires/CABA, Montevideo) and Paraguayan", cldr: ["es"], countries: ["AR", "UY", "PY"], format: "unit", mentions: /Argentin|Uruguay|Paraguay|Rioplatense|voseo/ },
  { id: "es-ES", language: "es", name: "Peninsular Spanish (and Canarian)", cldr: ["es"], countries: ["ES", "IC"], format: "taught", mentions: /Spain|España|vosotros/ },
  { id: "es-CAR", language: "es", name: "Caribbean Spanish", cldr: ["es"], countries: ["CU", "DO", "PR", "VE", "PA"], format: "unit", mentions: /Cuba|Caribe|Caribbean|Puerto Ric|Dominican|Venezuela|Panam/ },
  { id: "es-CAM", language: "es", name: "Central American Spanish", cldr: ["es"], countries: ["GT", "HN", "SV", "NI", "CR"], format: "unit", mentions: /Guatemala|Honduras|Salvador|Nicaragua|Costa Rica|Central America|Centroamérica/ },
  { id: "es-US", language: "es", name: "US Spanish", cldr: ["es"], countries: ["US"], format: "unit", mentions: /United States|Estados Unidos|Spanglish/ },
  { id: "es-CL", language: "es", name: "Chilean Spanish", cldr: ["es"], countries: ["CL"], format: "unit", mentions: /Chile/ },
  { id: "es-GQ", language: "es", name: "Equatoguinean Spanish", cldr: ["es"], countries: ["GQ"], format: "unit", mentions: /Equatorial Guinea|Guinea Ecuatorial/ },
  // Arabic
  { id: "ar-MSA", language: "ar", name: "Modern Standard Arabic", cldr: ["ar"], countries: null, format: "taught" },
  { id: "arz", language: "ar", name: "Egyptian Arabic", cldr: ["arz"], countries: null, format: "course", via: "en", size: "36 lessons (A1–C2)", mentions: /Egypt/ },
  { id: "ar-GULF", language: "ar", name: "Gulf / Peninsular Arabic", cldr: ["ar"], countries: ["SA", "AE", "KW", "QA", "BH", "OM"], format: "course", via: "en", size: "24 lessons (A1–B2)", mentions: /Gulf|Saudi|Emirat|Kuwait|Qatar|Bahrain|Oman/ },
  { id: "apc", language: "ar", name: "Levantine Arabic", cldr: ["apc"], countries: null, format: "course", via: "en, fr", size: "36 lessons (A1–C2)", mentions: /Levant|Syria|Leban|Jordan|Palestin/ },
  { id: "arq", language: "ar", name: "Algerian Arabic (Darja)", cldr: ["arq"], countries: null, format: "course", via: "fr, en", size: "24 lessons (A1–B2), sharing a Maghrebi core with Moroccan", mentions: /Algeri|Algér/ },
  { id: "ary", language: "ar", name: "Moroccan Arabic (Darija)", cldr: ["ary"], countries: null, format: "course", via: "fr, en", size: "24 lessons (A1–B2)", mentions: /Morocc|Maroc|Darija/ },
  { id: "apd", language: "ar", name: "Sudanese Arabic", cldr: ["apd"], countries: null, format: "course", via: "en", size: "24 lessons (A1–B2)", mentions: /Sudan/ },
  { id: "ar-IQ", language: "ar", name: "Iraqi Arabic", cldr: ["ar"], countries: ["IQ"], format: "course", via: "en", size: "24 lessons (A1–B2)", mentions: /Iraq/ },
  { id: "ar-YE", language: "ar", name: "Yemeni Arabic", cldr: ["ar"], countries: ["YE"], format: "course", via: "en", size: "24 lessons (A1–B2)", mentions: /Yemen/ },
  { id: "aeb", language: "ar", name: "Tunisian Arabic", cldr: ["aeb"], countries: null, format: "course", via: "fr, en", size: "24 lessons (A1–B2)", mentions: /Tunisi/ },
  { id: "mey", language: "ar", name: "Hassaniya Arabic", cldr: ["mey", "mey_Latn"], countries: null, format: "course", via: "fr, ar", size: "24 lessons (A1–B2)", mentions: /Hassaniya|Mauritani/ },
  // French
  { id: "fr-FR", language: "fr", name: "French of France", cldr: ["fr"], countries: ["FR"], format: "taught" },
  { id: "fr-BE-CH", language: "fr", name: "Belgian and Swiss French", cldr: ["fr"], countries: ["BE", "CH", "LU"], format: "taught", mentions: /Belgi|Suisse|Switzerland|septante/ },
  { id: "fr-CD", language: "fr", name: "Congolese French (DRC, Congo)", cldr: ["fr"], countries: ["CD", "CG"], format: "unit", mentions: /Congo|Kinshasa/ },
  { id: "fr-MAGHREB", language: "fr", name: "Maghreb French", cldr: ["fr"], countries: ["DZ", "MA", "TN"], format: "unit", mentions: /Maghreb|Maroc|Morocc|Algér|Algeri|Tunisi/ },
  { id: "fr-WA", language: "fr", name: "Sahel and coastal West African French", cldr: ["fr"], countries: ["ML", "BF", "GN", "BJ", "TG", "NE"], format: "unit", mentions: /Mali|Burkina|Guinée|Bénin|Benin|Togo|Niger\b/ },
  { id: "fr-CM", language: "fr", name: "Cameroonian French", cldr: ["fr"], countries: ["CM"], format: "unit", mentions: /Cameroun|Cameroon/ },
  { id: "fr-CA", language: "fr", name: "Québec and Canadian French", cldr: ["fr"], countries: ["CA"], format: "unit", mentions: /Québec|Quebec/ },
  { id: "fr-CI", language: "fr", name: "Ivorian French (incl. Nouchi)", cldr: ["fr"], countries: ["CI"], format: "unit", mentions: /Ivoire|Ivoir|Abidjan/ },
  { id: "ht", language: "fr", name: "Haitian Creole", cldr: ["ht"], countries: null, format: "course", via: "fr, en", size: "36 lessons (A1–C2)", mentions: /Haïti|Haiti|créole haïtien/ },
  { id: "fr-SN", language: "fr", name: "Senegalese French", cldr: ["fr"], countries: ["SN"], format: "unit", mentions: /Sénégal|Senegal|Dakar/ },
  // Bengali
  { id: "bn-BD", language: "bn", name: "Bengali of Bangladesh (Dhaka register)", cldr: ["bn"], countries: ["BD"], format: "teaching" },
  { id: "bn-IN", language: "bn", name: "Bengali of India (Kolkata register)", cldr: ["bn"], countries: ["IN"], format: "teaching" },
  { id: "rkt", language: "bn", name: "Rangpuri", cldr: ["rkt"], countries: null, format: "course", via: "bn, en", size: "24 lessons (A1–B2)" },
  { id: "syl", language: "bn", name: "Sylheti", cldr: ["syl"], countries: null, format: "course", via: "bn, en", size: "24 lessons (A1–B2)" },
  { id: "ctg", language: "bn", name: "Chittagonian", cldr: ["ctg"], countries: null, format: "course", via: "bn, en", size: "24 lessons (A1–B2)" },
  // Portuguese
  { id: "pt-BR", language: "pt", name: "Brazilian Portuguese", cldr: ["pt"], countries: ["BR"], format: "taught", mentions: /Brazil|Brasil/ },
  { id: "pt-PT", language: "pt", name: "European Portuguese", cldr: ["pt"], countries: ["PT"], format: "taught", mentions: /Portugal/ },
  { id: "pt-AO", language: "pt", name: "Angolan Portuguese", cldr: ["pt"], countries: ["AO"], format: "unit", mentions: /Angola/ },
  { id: "pt-MZ", language: "pt", name: "Mozambican Portuguese", cldr: ["pt"], countries: ["MZ"], format: "unit", mentions: /Mozambi|Moçambique/ },
  { id: "pt-AF-AS", language: "pt", name: "Portuguese of Guinea-Bissau, Cape Verde, São Tomé and Príncipe and Timor-Leste", cldr: ["pt"], countries: ["GW", "CV", "ST", "TL"], format: "unit", mentions: /Guiné|Guinea-Bissau|Cabo Verde|Cape Verde|São Tomé|Timor/ },
  { id: "kea", language: "pt", name: "Cape Verdean Creole (Kriolu)", cldr: ["kea"], countries: null, format: "course", via: "pt, en", size: "24 lessons (A1–B2)", mentions: /Kriolu|Cape Verdean Creole|crioulo/ },
  // Russian
  { id: "ru-RU", language: "ru", name: "Russian of Russia", cldr: ["ru"], countries: ["RU"], format: "taught" },
  { id: "ru-NEAR", language: "ru", name: "Russian in Ukraine, Belarus, Kazakhstan and Central Asia", cldr: ["ru"], countries: ["UA", "BY", "KZ", "UZ", "KG", "TJ", "TM"], format: "unit", mentions: /Ukrain|Belarus|Kazakh|Uzbek|Kyrgyz|Central Asia/ },
  // Swahili
  { id: "sw-TZ", language: "sw", name: "Tanzanian Swahili", cldr: ["sw"], countries: ["TZ"], format: "teaching" },
  { id: "sw-CD", language: "sw", name: "Congo Swahili", cldr: ["sw"], countries: ["CD"], format: "teaching" },
  { id: "sw-KE", language: "sw", name: "Kenyan Swahili (and Sheng)", cldr: ["sw"], countries: ["KE"], format: "teaching" },
  { id: "sw-UG", language: "sw", name: "Ugandan Swahili", cldr: ["sw"], countries: ["UG"], format: "teaching" },
  // Indonesian
  { id: "id-ID", language: "id", name: "Formal Indonesian (bahasa baku)", cldr: ["id"], countries: ["ID"], format: "teaching" },
  { id: "id-colloquial", language: "id", name: "Colloquial Jakarta Indonesian (bahasa gaul)", cldr: [], countries: [], format: "teaching" },
  { id: "ms", language: "id", name: "Malaysian Malay (with Singapore and Brunei)", cldr: ["ms"], countries: ["MY", "SG", "BN"], format: "course", via: "en, id", size: "36 lessons via English; about 12 via Indonesian" },
  // German
  { id: "de-DE-AT", language: "de", name: "Standard German of Germany and Austria, and Swiss Standard German", cldr: ["de"], countries: ["DE", "AT", "CH", "LI", "LU"], format: "taught", mentions: /Österreich|Austria|Swiss|Schweiz/ },
  { id: "bar", language: "de", name: "Bavarian and Austrian dialects", cldr: ["bar"], countries: null, format: "unit", mentions: /Bavari|Bayer|Bairisch|Wien|Vienna/ },
  { id: "gsw", language: "de", name: "Swiss German (Schweizerdeutsch) and Alsatian", cldr: ["gsw"], countries: null, format: "course", via: "de, en, fr", size: "24 lessons (A1–B2)", mentions: /Schweizerdeutsch|Swiss German|Mundart|Grüezi/ },
  // Japanese
  { id: "ja-std", language: "ja", name: "Standard Japanese (hyōjungo)", cldr: ["ja"], countries: null, format: "taught" },
  { id: "ja-kansai", language: "ja", name: "Kansai Japanese (Osaka, Kyoto, Kobe)", cldr: [], countries: [], format: "unit", mentions: /Kansai|Osaka|関西|大阪/ },
  { id: "ryu", language: "ja", name: "Okinawan and the Ryukyuan languages", cldr: ["ryu"], countries: null, format: "course", via: "ja, en", size: "24 lessons (A1–B2)", mentions: /Okinawa|Ryukyu|琉球/ },
];

function cldr() {
  const dir = path.dirname(require.resolve("cldr-core/package.json"));
  const info = JSON.parse(fs.readFileSync(path.join(dir, "supplemental/territoryInfo.json"), "utf8")).supplemental;
  return { version: info.version._cldrVersion, territories: info.territoryInfo };
}

/** Σ over the countries of population × the largest share CLDR gives any of the codes there; null when CLDR has none. */
export function population(variety, territories = cldr().territories) {
  let total = 0;
  let found = false;
  for (const [territory, info] of Object.entries(territories)) {
    if (variety.countries && !variety.countries.includes(territory)) continue;
    const shares = variety.cldr.map((c) => info.languagePopulation?.[c]?._populationPercent).filter((p) => p !== undefined).map(Number);
    if (!shares.length) continue;
    found = true;
    total += (Number(info._population ?? 0) * Math.max(...shares)) / 100;
  }
  return found ? Math.round(total / 1000) * 1000 : null;
}

/** Lessons of the language's course taught in English that match the variety's `mentions`. */
function lessonsMentioning(variety) {
  const course = COURSES[variety.language];
  if (!course || !variety.mentions) return null;
  const dir = path.join(ROOT, "content/lingua", course, "lessons");
  const lessons = fs.readdirSync(dir).filter((s) => fs.existsSync(path.join(dir, s, "lesson.mdx")));
  const n = lessons.filter((s) => variety.mentions.test(fs.readFileSync(path.join(dir, s, "lesson.mdx"), "utf8"))).length;
  return { n, of: lessons.length, course };
}

const byPopulation = (a, b) => (b.population ?? -1) - (a.population ?? -1) || a.id.localeCompare(b.id);

/** Every variety with its population and mentions, in population order. */
export function varieties() {
  const { version, territories } = cldr();
  const rows = VARIETIES.map((v) => ({ ...v, population: population(v, territories), lessons: lessonsMentioning(v) })).sort(byPopulation);
  return { cldrVersion: version, rows };
}

/** The combined build queue: what is not already taught and is a build (a unit or a course), with a CLDR figure. */
export const queue = (rows) => rows.filter((r) => (r.format === "unit" || r.format === "course") && r.population !== null).sort(byPopulation);

const FORMAT = { taught: "already taught", unit: "add-on unit", course: "full course", teaching: "teaching-side choice" };
const millions = (n) => (n === null ? "no CLDR figure" : `${(n / 1e6).toFixed(1)} M`);
const where = (r) => (r.countries === null ? "all" : r.countries.length ? r.countries.join(", ") : "sub-national");
const codes = (r) => (r.cldr.length ? r.cldr.map((c) => `\`${c}\``).join(", ") : "none");
const via = (r) => (r.format === "unit" ? UNIT_VIA[r.language] : r.format === "course" ? r.via : "");
const size = (r) => (r.format === "unit" ? UNIT : r.format === "course" ? r.size : "");
const mentioned = (r) => (r.lessons ? `${r.lessons.n}/${r.lessons.of}` : r.format === "taught" ? "the course's standard" : "no course");

/** One language's table. */
function languageTable(rows, language) {
  const out = ["| Variety | CLDR | Countries | Population | Format | Taught in | Size | Lessons mentioning it now |", "|---|---|---|---:|---|---|---|---:|"];
  for (const r of rows.filter((x) => x.language === language)) out.push(`| ${r.name} | ${codes(r)} | ${where(r)} | ${millions(r.population)} | ${FORMAT[r.format]} | ${via(r)} | ${size(r)} | ${mentioned(r)} |`);
  return out.join("\n");
}

/** The combined queue; the first ten are "build next". */
function queueTable(rows) {
  const out = ["| # | Variety | Language | Population | Format | Taught in |", "|---:|---|---|---:|---|---|"];
  queue(rows).forEach((r, i) => out.push(`| ${i + 1}${i < 10 ? " (build next)" : ""} | ${r.name} | \`${r.language}\` | ${millions(r.population)} | ${FORMAT[r.format]} | ${via(r)} |`));
  return out.join("\n");
}

/** The first ten of the queue, as a list. */
function nextList(rows) {
  return queue(rows)
    .slice(0, 10)
    .map((r, i) => `${i + 1}. **${r.name}** (\`${r.language}\`), ${FORMAT[r.format]}: ${millions(r.population)}`)
    .join("\n");
}

/** The doc with every generated block rewritten. */
export function renderDoc(doc = fs.readFileSync(DOC, "utf8"), data = varieties()) {
  const blocks = { ...Object.fromEntries(Object.keys(COURSES).map((l) => [l, languageTable(data.rows, l)])), queue: queueTable(data.rows), next: nextList(data.rows) };
  let out = doc;
  for (const [name, table] of Object.entries(blocks)) {
    const re = new RegExp(`(<!-- varieties:${name} -->)[\\s\\S]*?(<!-- /varieties:${name} -->)`);
    if (!re.test(out)) throw new Error(`docs/varieties.md has no block <!-- varieties:${name} -->`);
    out = out.replace(re, (_, open, close) => `${open}\n${table}\n${close}`);
  }
  return out;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const text = renderDoc();
  if (process.argv.includes("--check")) {
    const ok = fs.readFileSync(DOC, "utf8") === text;
    if (!ok) console.error("docs/varieties.md is out of date: run node scripts/variety-population.mjs");
    process.exit(ok ? 0 : 1);
  }
  fs.writeFileSync(DOC, text);
  const data = varieties();
  console.log(`varieties (CLDR ${data.cldrVersion}): ${data.rows.length}; queue:`);
  queue(data.rows).forEach((r, i) => console.log(`  ${String(i + 1).padStart(2)} ${millions(r.population).padStart(14)}  ${r.format.padEnd(6)} ${r.id}`));
}
