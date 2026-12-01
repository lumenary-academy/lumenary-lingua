import type { MetadataRoute } from "next";
import { courses, href, i18n } from "@/lib/site";
import { SITE_URL } from "@/lib/links";

export const dynamic = "force-static";

/** Every page (static export writes this to /sitemap.xml): the front, courses, about and privacy pages in every locale the site is served in, each course (with its vocabulary page) in its own. */
export default function sitemap(): MetadataRoute.Sitemap {
  const paths = ["", "courses/", "about/", "privacy/", ...courses.getCourses().flatMap((c) => [`${c.path}/`, `${c.path}/vocabulary/`, ...c.slugs.map((s) => `${c.path}/${s}/`)])];
  // href() maps a course's pages to the one locale they exist in; list each page once.
  const urls = new Set(i18n.locales.flatMap((locale) => paths.map((p) => `${SITE_URL}${href(locale, p)}`)));
  return [...urls].map((url) => ({ url }));
}
