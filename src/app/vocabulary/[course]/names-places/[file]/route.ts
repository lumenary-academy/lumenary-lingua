import { LOCALE_META, type Locale } from "@lumenary/core/i18n";
import { allNpSets, npSetFile, npSetName, type NpList } from "@/lib/names-places";
import { courses, href, i18n } from "@/lib/site";

// Two files per set of names and places: /vocabulary/<course>/names-places/<list>-<set>.json for the
// practice, and the same words as a plain table, …/<list>-<set>.html, without JavaScript.
export const dynamic = "force-static";
export const dynamicParams = false;

export function generateStaticParams() {
  return allNpSets().flatMap(({ course, list, n }) => ["json", "html"].map((ext) => ({ course, file: `${npSetName(list, n)}.${ext}` })));
}

const esc = (s: string) => s.replace(/[&<>"]/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[ch]!);

export async function GET(_request: Request, { params }: { params: Promise<{ course: string; file: string }> }) {
  const { course, file } = await params;
  const m = /^(places|names)-(\d{3})\.(json|html)$/.exec(file);
  if (!m) return new Response(null, { status: 404 });
  const [, list, num, ext] = m as unknown as [string, NpList, string, string];
  const set = npSetFile(course, list, Number(num));
  if (ext === "json") return Response.json(set);
  const c = courses.getCourse(course, "lingua")!;
  const locale = c.course.locale as Locale;
  const t = await i18n.getT(locale);
  const title = `${t(`vocab.np.${list}`)} · ${t("vocab.np.set", { n: String(Number(num)) })}`;
  const rows = set.words.map((w) => `<tr><td lang="${esc(w.l)}" dir="auto">${esc(w.w)}</td><td>${esc(w.m)}</td></tr>`).join("\n");
  const html = `<!doctype html>
<html lang="${esc(LOCALE_META[locale].tag)}" dir="${LOCALE_META[locale].dir}">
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
td:first-child{font-weight:600}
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
<p><small>${esc(t("vocab.np.credit"))}</small></p>
</body>
</html>
`;
  return new Response(html, { headers: { "content-type": "text/html; charset=utf-8" } });
}
