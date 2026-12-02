import { courses } from "@/lib/site";
import { lessonWordsFile } from "@/lib/vocab";

// The static export writes one file per course, /vocabulary/<course>/lessons.json: the words its lessons teach,
// for the lessons' own rounds on the vocabulary page (src/components/VocabPractice.tsx). The apps carry it, so
// those rounds work before any word pack is downloaded.
export const dynamic = "force-static";
export const dynamicParams = false;

export function generateStaticParams() {
  return courses.getCourses().map((c) => ({ course: c.path, file: "lessons.json" }));
}

export async function GET(_request: Request, { params }: { params: Promise<{ course: string; file: string }> }) {
  const { course } = await params;
  return Response.json(lessonWordsFile(course));
}
