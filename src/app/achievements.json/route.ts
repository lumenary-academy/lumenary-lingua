import { linguaCatalogue } from "@/lib/catalogue";

// The static export writes this to /achievements.json: the courses as achievements need them (levels,
// lessons, how many exercises each has, and how many words each course and level teaches). The unlock
// notice reads it in the browser, and only while the learner has switched progress on.
export const dynamic = "force-static";

export function GET() {
  return Response.json(linguaCatalogue());
}
