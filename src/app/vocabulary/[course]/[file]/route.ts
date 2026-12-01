import { courses } from "@/lib/site";
import { levelFile } from "@/lib/vocab";

// The static export writes one file per level of each course, /vocabulary/<course>/<level>.json: the
// level's words, with the answers Write accepts. The vocabulary page loads only the level a learner
// practises (src/components/VocabPractice.tsx).
export const dynamic = "force-static";
export const dynamicParams = false;

export function generateStaticParams() {
  return courses.getCourses().flatMap((c) => c.course.levels.map((l) => ({ course: c.path, file: `${l.id}.json` })));
}

export async function GET(_request: Request, { params }: { params: Promise<{ course: string; file: string }> }) {
  const { course, file } = await params;
  return Response.json(levelFile(course, file.replace(/\.json$/, "")));
}
