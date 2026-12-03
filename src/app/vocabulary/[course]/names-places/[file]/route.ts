import { allNpSets, npSetFile, npSetName, type NpList } from "@/lib/names-places";

// One file per set of names and places, /vocabulary/<course>/names-places/<list>-<set>.json, for the practice.
export const dynamic = "force-static";
export const dynamicParams = false;

export function generateStaticParams() {
  return allNpSets().map(({ course, list, n }) => ({ course, file: `${npSetName(list, n)}.json` }));
}

export async function GET(_request: Request, { params }: { params: Promise<{ course: string; file: string }> }) {
  const { course, file } = await params;
  const m = /^(places|men|women|surnames)-(\d{3})\.json$/.exec(file);
  return m ? Response.json(npSetFile(course, m[1] as NpList, Number(m[2]))) : new Response(null, { status: 404 });
}
