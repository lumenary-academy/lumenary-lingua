import { allSets, setFile, setName } from "@/lib/vocab";

// The static export writes one file per set of words, /vocabulary/<course>/words/<level>-<set>.json, which the
// vocabulary page loads to practise the set (src/components/VocabPractice.tsx).
export const dynamic = "force-static";
export const dynamicParams = false;

export function generateStaticParams() {
  return allSets().map(({ course, level, n }) => ({ course, file: `${setName(level, n)}.json` }));
}

export async function GET(_request: Request, { params }: { params: Promise<{ course: string; file: string }> }) {
  const { course, file } = await params;
  const m = /^([a-c][12])-(\d{3})\.json$/.exec(file);
  return m ? Response.json(setFile(course, m[1]!, Number(m[2]))) : new Response(null, { status: 404 });
}
