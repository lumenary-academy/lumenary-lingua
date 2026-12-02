import { LOCALE_META, type Locale } from "@lumenary/core/i18n";
import { courses, href, i18n } from "@/lib/site";
import { allSets, setFile, setName, vocabSummary } from "@/lib/vocab";

// The static export writes two files per set of words: /vocabulary/<course>/words/<level>-<set>.json,
// which the vocabulary page loads to practise the set (src/components/VocabPractice.tsx), and the same
// words as a plain HTML table, …/<level>-<set>.html, the set's word list without JavaScript.
export const dynamic = "force-static";
export const dynamicParams = false;

export function generateStaticParams() {
  return allSets().flatMap(({ course, level, n }) => ["json", "html"].map((ext) => ({ course, file: `${setName(level, n)}.${ext}` })));
}

const esc = (s: string) => s.replace(/[&<>"]/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[ch]!);

export async function GET(_request: Request, { params }: { params: Promise<{ course: string; file: string }> }) {
  const { course, file } = await params;
  const m = /^([a-c][12])-(\d{3})\.(json|html)$/.exec(file);
  if (!m) return new Response(null, { status: 404 });
  const [, level, num, ext] = m as unknown as [string, string, string, string];
  const set = setFile(course, level, Number(num));
  if (ext === "json") return Response.json(set);

  const c = courses.getCourse(course, "lingua")!;
  const locale = c.course.locale as Locale;
  const t = await i18n.getT(locale);
  const short = c.course.levels.find((l) => l.id === level)?.short ?? level.toUpperCase();
  const title = `${t("vocab.wordsTitle")} · ${t("vocab.core.setTitle", { level: short, n: String(Number(num)) })}`;
  // a course with the lessons' words alone has nothing from wordfreq and Wiktionary to credit
  const credit = vocabSummary(course) ? `<p><small>${esc(t("vocab.core.credit"))}</small></p>\n` : "";
  const dir = LOCALE_META[locale].dir;
  const region = new Intl.DisplayNames([LOCALE_META[locale].intl], { type: "region" });
  const rows = set.words
    .map((w) => `<tr><td lang="${esc(w.l)}" dir="auto">${esc(w.w)}${w.r || w.ro ? ` <small>${esc([w.r, w.ro].filter(Boolean).join(" · "))}</small>` : ""}${w.g ? ` <small>${esc(region.of(w.g) ?? w.g)}</small>` : ""}</td><td>${esc(w.m)}</td></tr>`)
    .join("\n");
  const html = `<!doctype html>
<html lang="${esc(LOCALE_META[locale].tag)}" dir="${dir}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>${esc(title)} · ${esc(c.course.title)}</title>
<style>
:root{color-scheme:light dark;--ink:#14213d;--muted:#5b6475;--line:#d9dee7;--bg:#fbfaf7}
@media (prefers-color-scheme:dark){:root{--ink:#e8ecf3;--muted:#a3adbf;--line:#2d3648;--bg:#0f1624}}
body{margin:0 auto;max-width:48rem;padding:1.5rem 1rem 3rem;font:16px/1.5 system-ui,sans-serif;color:var(--ink);background:var(--bg)}
h1{font-size:1.4rem;margin:.25rem 0 1rem}p{color:var(--muted)}a{color:inherit}
table{border-collapse:collapse;width:100%}th,td{text-align:start;padding:.4rem .5rem;border-bottom:1px solid var(--line);vertical-align:top}
td:first-child{font-weight:600}small{display:block;font-weight:400;color:var(--muted)}
</style>
</head>
<body>
<p>${esc(c.course.title)}</p>
<h1>${esc(title)}</h1>
<p><a href="${esc(href(locale, `${c.path}/vocabulary`))}">${esc(t("vocab.core.back"))}</a></p>
<table>
<thead><tr><th scope="col">${esc(t("vocab.word"))}</th><th scope="col">${esc(t("vocab.meaning"))}</th></tr></thead>
<tbody>
${rows}
</tbody>
</table>
${credit}</body>
</html>
`;
  return new Response(html, { headers: { "content-type": "text/html; charset=utf-8" } });
}
