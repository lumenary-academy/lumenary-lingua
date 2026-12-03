import { allNpSets, nameSource, npSetFile, npSetName, type NpList } from "@/lib/names-places";
import { courses } from "@/lib/site";
import { wordListPage } from "@/lib/word-list-page";

// The same words as a plain table, /vocabulary/<course>/names-places/<list>-<set>/, without JavaScript.
export const dynamic = "force-static";
export const dynamicParams = false;

export function generateStaticParams() {
  return allNpSets().map(({ course, list, n }) => ({ course, file: npSetName(list, n), page: "index.html" }));
}

export async function GET(_request: Request, { params }: { params: Promise<{ course: string; file: string; page: string }> }) {
  const { course, file } = await params;
  const m = /^(places|men|women|surnames)-(\d{3})$/.exec(file);
  if (!m) return new Response(null, { status: 404 });
  const [list, n] = [m[1] as NpList, Number(m[2])];
  const source = nameSource(courses.getCourse(course, "lingua")?.course.learn ?? "", list);
  return wordListPage(course, npSetFile(course, list, n).words, (t) =>
    source
      ? { title: t(`vocab.np.${list}`), source: { ...source, about: t(`vocab.np.about.${source.about}`) } }
      : { title: `${t(`vocab.np.${list}`)} · ${t("vocab.np.set", { n: String(n) })}`, credit: t("vocab.np.credit") },
  );
}
