import { achievementCatalogue } from "@lumenary/core/achievements/catalogue";
import { courses } from "@/lib/site";

// The static export writes this to /achievements.json: the courses as achievements need them (levels,
// lessons, how many exercises each has). The unlock notice reads it in the browser, and only while
// the learner has switched progress on.
export const dynamic = "force-static";

export function GET() {
  return Response.json(achievementCatalogue(courses));
}
