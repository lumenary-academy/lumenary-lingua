import "server-only";
import { achievementCatalogue } from "@lumenary/core/achievements/catalogue";
import { courses } from "@/lib/site";
import { vocabTotals } from "@/lib/vocab";

/**
 * The catalogue achievements are read against: the courses (levels, lessons, how many exercises each
 * lesson has) and, as the site's own data, how many words each course and level teaches.
 */
export const linguaCatalogue = () => achievementCatalogue(courses, { site: vocabTotals() });
