<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## This repository

Lumenary Lingua (lingua.lumenary.academy), a static Next.js site. Shared code (design system, header and footer, i18n, lesson components, course pages, exercises) lives in `@lumenary/core` (github.com/lumenary-academy/lumenary-core); change it there, not by copying it here. The README describes the layout; CONTRIBUTING.md and `npm test` the rules for lessons.

- The brand is "Lumenary Academy", never "The Lumenary"; this division is "Lumenary Lingua".
- Lingua has no cat guides: no `<Narrator>` in lessons.
- Promotion, by the owner's rule of 22 November 2026 (it replaces his rule of 19 November 2026: no promotion beyond "Tutors & classes"): the front page has one plain, bluntly disclosed section of the owner's other projects, "From the same owner", right after "Tutors & classes", and the footer links it once. That and "Tutors & classes" are the only promotion (Lumenary Prep, the paid division, is not advertised at all: see the owner's rule of 1 December 2026 below), and never inside a lesson, an exercise or a course page. See the README; `tests/same-owner.test.ts` and `tests/tutors.test.ts` check it.
- Interface strings go in all eleven `src/i18n/messages/*.json` (the site's locales are `LINGUA_LOCALES` in `src/lib/locales.ts`); never redefine a key `@lumenary/core` already has.
- Achievements (`src/lib/achievements.ts`, docs/achievements.md) reward learning only: never anything commercial (tutors, classes, paid courses, purchases, sign-ups, sharing), and no streaks, rankings or deadlines. They are part of the opt-in, browser-only progress. Their ids are frozen; `tests/achievements.test.ts` pins them.
- Each lesson's `vocab.json` (vocabulary practice) is generated: after changing a lesson, run `node scripts/vocab-extract.mjs` and then `node scripts/vocab-build.mjs`; never write word lists by hand or with AI (overrides go in `content/lingua/<course>/vocab-overrides.json`).
- **One vocabulary per course**, by the owner's rule of 1 December 2026 ("There is no reason they should be separate"): the lessons' words and the core words are one list per level, each word once, at its earliest level. Lesson words are a filter on it, never a list of their own. Names and places stay apart.
- **Build order follows population**, by the owner's rule of 1 December 2026 ("What we build should follow population"). Whatever is built next (courses, language pairs, translations, regional-variety units) goes in order of total speakers, from Unicode CLDR 49 (`src/lib/speakers.ts`). A planned pair ranks by the speakers of its teaching language, then of the language learned. Every list of languages a reader sees uses the same order, the same in every locale. The reason is on the About page (`#language-order`): every person is made in the image of God, so every speaker counts once. The order is never a ranking: no language or variety is ever called better or worse, and the speaker figures are not shown.
- Regional varieties (Indian or Nigerian English, Egyptian or Levantine Arabic, Rioplatense Spanish and so on) are planned in `docs/varieties.md` and built in population order. Lessons present varieties side by side and never rank them.
- **No ads for Lumenary Prep**, by the owner's rule of 1 December 2026 ("it makes no sense to add it as ad in Lumenary Lingua or Scientia"). Lingua is free and never advertises Lumenary Prep, the paid exam-prep division: no division card, footer link, navigation item or "From the same owner" entry, and nothing in a lesson, an exercise or an achievement. Lumenary Academy's own site, Prep's own site and Peace Cat Games may link it.
- **Every course includes three things**, by the owner's rule of 2 December 2026: the language's spelling alphabet, if it has one; a section on historical and currently common Bible translations into it; and everyday Christian words. They are denomination-neutral and gentle: the Catholic Church, the Orthodox Church, the many Protestant churches and the Oriental Orthodox Churches are all ordinary parts of life, none is called better or truer, and no reader is assumed to be Christian. Only public-domain translations are quoted, briefly. Every fact is checked on a page that was opened.
- **People's names** come only from official sources, by the owner's rule of 2 December 2026: the 100 most common men's first names, women's first names and surnames, with licences that allow reuse; languages spread by colonisation use the original European country's names.
- Before a pull request: `npm run typecheck`, `npm test`, `npm run build`.
