import { allNpSets, npSetFile, npSetName, type NpList } from "@/lib/names-places";
import { wordListPage } from "@/lib/word-list-page";

// The same words as a plain table, /vocabulary/<course>/names-places/<list>-<set>/, without JavaScript.
export const dynamic = "force-static";
export const dynamicParams = false;

export function generateStaticParams() {
  return allNpSets().map(({ course, list, n }) => ({ course, file: npSetName(list, n), page: "index.html" }));
}

export async function GET(_request: Request, { params }: { params: Promise<{ course: string; file: string; page: string }> }) {
  const { course, file } = await params;
  const m = /^(places|names)-(\d{3})$/.exec(file);
  if (!m) return new Response(null, { status: 404 });
  const [list, n] = [m[1] as NpList, Number(m[2])];
  return wordListPage(course, npSetFile(course, list, n).words, (t) => ({ title: `${t(`vocab.np.${list}`)} · ${t("vocab.np.set", { n: String(n) })}`, credit: t("vocab.np.credit") }));
}
