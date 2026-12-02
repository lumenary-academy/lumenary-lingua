#!/usr/bin/env node
/**
 * Builds the apps' web content, mobile/www, from the static export in out/ (run `npm run build`
 * first). The site itself is unchanged: the apps get a copy of every page with two additions in its
 * <head>, both served from /_app/ (mobile/shell/):
 *
 * - app.css pads the pages for the safe areas (the notch, the status bar, the home indicator), and
 *   the viewport meta tag gains viewport-fit=cover so those insets reach the page;
 * - app.js opens other sites in the system browser and reads <Say> phrases aloud with the device's
 *   own voices (Android's WebView has no speech synthesis). It does nothing outside the apps.
 *
 * The apps carry every page and file of the site except the set files of the words and of the names and places
 * (/vocabulary/<course>/words/ and …/names-places/): those are word packs, downloaded level by level from the
 * website when a learner asks for them (src/lib/word-packs.ts). Their list, /vocabulary/packs.json, is carried, and
 * so are each course's lesson words, /vocabulary/<course>/lessons.json.
 *
 * `npx cap sync` then copies mobile/www into ios/ and android/.
 */
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const out = path.join(root, "out");
const www = path.join(root, "mobile/www");
const shell = path.join(root, "mobile/shell");

const TAGS = '<link rel="stylesheet" href="/_app/app.css"/><script src="/_app/app.js"></script>';
const VIEWPORT = /<meta name="viewport" content="([^"]*)"\s*\/?>/;

/** One exported page, ready for the apps. */
export function forApp(html) {
  if (html.includes(TAGS)) return html;
  let page = VIEWPORT.test(html)
    ? html.replace(VIEWPORT, (tag, content) => (content.includes("viewport-fit=") ? tag : tag.replace(content, `${content}, viewport-fit=cover`)))
    : html.replace("<head>", '<head><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"/>');
  page = page.replace("</head>", `${TAGS}</head>`);
  if (!page.includes(TAGS)) throw new Error("No </head> in an exported page");
  return page;
}

/** Whether a file of the export (its path relative to out/, with /) goes into the apps: not the word packs. */
export const forApps = (rel) => !/^vocabulary\/[^/]+\/(words|names-places)(\/|$)/.test(rel);

function* files(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, entry.name);
    if (entry.isDirectory()) yield* files(p);
    else yield p;
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  if (!fs.existsSync(path.join(out, "index.html")) || !fs.existsSync(path.join(out, "404.html"))) {
    console.error("mobile-web: no static export in out/. Run `npm run build` first.");
    process.exit(1);
  }
  fs.rmSync(www, { recursive: true, force: true });
  fs.cpSync(out, www, { recursive: true, filter: (src) => forApps(path.relative(out, src).split(path.sep).join("/")) });
  fs.cpSync(shell, path.join(www, "_app"), { recursive: true });
  let pages = 0;
  for (const file of files(www)) {
    if (!file.endsWith(".html")) continue;
    fs.writeFileSync(file, forApp(fs.readFileSync(file, "utf8")));
    pages++;
  }
  console.log(`mobile-web: ${pages} pages from out/ in mobile/www, with the app shell`);
}
