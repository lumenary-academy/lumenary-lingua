import { courses } from "@/lib/site";
import { allSets, setFile, setName, vocabSummary } from "@/lib/vocab";
import { wordListPage } from "@/lib/word-list-page";

// The same words as a plain table, /vocabulary/<course>/words/<level>-<set>/: the set's word list without JavaScript.
export const dynamic = "force-static";
export const dynamicParams = false;

export function generateStaticParams() {
  return allSets().map(({ course, level, n }) => ({ course, file: setName(level, n), page: "index.html" }));
}

export async function GET(_request: Request, { params }: { params: Promise<{ course: string; file: string; page: string }> }) {
  const { course, file } = await params;
  const m = /^([a-c][12])-(\d{3})$/.exec(file);
  if (!m) return new Response(null, { status: 404 });
  const [level, n] = [m[1]!, Number(m[2])];
  const short = courses.getCourse(course, "lingua")?.course.levels.find((l) => l.id === level)?.short ?? level.toUpperCase();
  return wordListPage(course, setFile(course, level, n).words, (t) => ({
    title: `${t("vocab.wordsTitle")} · ${t("vocab.core.setTitle", { level: short, n: String(n) })}`,
    // a course with the lessons' words alone has nothing from wordfreq and Wiktionary to credit
    ...(vocabSummary(course) ? { credit: t("vocab.core.credit") } : {}),
  }));
}
