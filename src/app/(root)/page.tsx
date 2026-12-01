import { RootLocalePage } from "@lumenary/core/site";
import { LINGUA_LOCALES } from "@/lib/locales";

/** `/` picks one of the site's languages: a remembered choice, else the browser's preferences, else English. */
export default function RootPage() {
  return <RootLocalePage title="Lumenary Lingua" tagline="Languages, each taught through one you already know." locales={LINGUA_LOCALES} />;
}
