import { packManifest } from "@/lib/core-words";

// /vocabulary/packs.json: every course's core words as packs, one per level, with their files, size and
// SHA-256 (src/lib/word-packs.ts). The apps carry this file and download the packs from the website.
export const dynamic = "force-static";

export function GET() {
  return Response.json(packManifest());
}
