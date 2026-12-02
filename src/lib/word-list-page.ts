import "server-only";
import { LOCALE_META, type Locale } from "@lumenary/core/i18n";
import { courses, href, i18n } from "@/lib/site";
import type { LevelWord } from "@/lib/vocab-round";

const esc = (s: string) => s.replace(/[&<>"]/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[ch]!);

type T = Awaited<ReturnType<typeof i18n.getT>>;

/**
 * A set's word list as a plain HTML page, for reading without JavaScript. The export writes it as
 * <set>/index.html, and its address is /…/<set>/: the website's host serves no address that ends in .html.
 */
export async function wordListPage(course: string, words: readonly LevelWord[], text: (t: T) => { title: string; credit?: string }): Promise<Response> {
  const c = courses.getCourse(course, "lingua")!;
  const locale = c.course.locale as Locale;
  const t = await i18n.getT(locale);
  const { title, credit } = text(t);
  const region = new Intl.DisplayNames([LOCALE_META[locale].intl], { type: "region" });
  const rows = words
    .map((w) => `<tr><td lang="${esc(w.l)}" dir="auto">${esc(w.w)}${w.r || w.ro ? ` <small>${esc([w.r, w.ro].filter(Boolean).join(" · "))}</small>` : ""}${w.g ? ` <small>${esc(region.of(w.g) ?? w.g)}</small>` : ""}</td><td>${esc(w.m)}</td></tr>`)
    .join("\n");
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
${credit ? `<p><small>${esc(credit)}</small></p>\n` : ""}</body>
</html>
`;
  return new Response(html, { headers: { "content-type": "text/html; charset=utf-8" } });
}
