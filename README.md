# Lumenary Lingua

**Languages, each taught through a language you already know.**

Lumenary Lingua is the language division of [Lumenary Academy](https://lumenary.academy), a Christian-inspired education project in three divisions: Lumenary Scientia (the sciences), Lumenary Lingua (languages) and Lumenary Prep (exam preparation). Lingua is free and open source: no accounts, no third-party ads. This repository holds its website, [lingua.lumenary.academy](https://lingua.lumenary.academy), and its courses.

| Course | Taught in | Levels | Pages |
| --- | --- | --- | --- |
| Spanish, taught in English (`content/lingua/spanish/`) | English | A1 to C2, 36 lessons | `/en/spanish/` |
| Chinese, taught in English (`content/lingua/chinese/`) | English | A1 to C2, 36 lessons | `/en/chinese/` |
| Arabic, taught in English (`content/lingua/arabic/`) | English | A1 to C2, 36 lessons | `/en/arabic/` |
| Japanese, taught in English (`content/lingua/japanese/`) | English | A1 to C2, 36 lessons | `/en/japanese/` |
| अंग्रेज़ी (हिन्दी में), English taught in Hindi (`content/lingua/angrezi/`) | Hindi | A1 to C2, 36 lessons | `/hi/angrezi/` |
| Inglés, enseñado en español (`content/lingua/ingles/`) | Spanish | A1 to C2, 36 lessons | `/es/ingles/` |
| Portugués, enseñado en español (`content/lingua/portugues/`) | Spanish | A1 to C2, 36 lessons | `/es/portugues/` |
| English, taught in English (`content/lingua/english/`) | English | A1 to C2, 36 lessons | `/en/english/` |
| French, taught in English (`content/lingua/french/`) | English | A1 to C2, 36 lessons | `/en/french/` |
| German, taught in English (`content/lingua/german/`) | English | A1 to C2, 36 lessons | `/en/german/` |
| Hindi, taught in English (`content/lingua/hindi/`) | English | A1 to C2, 36 lessons | `/en/hindi/` |
| Russian, taught in English (`content/lingua/russian/`) | English | A1 to C2, 36 lessons | `/en/russian/` |
| Portuguese, taught in English (`content/lingua/portuguese/`) | English | A1 to C2, 36 lessons | `/en/portuguese/` |
| 英语（中文讲授） (`content/lingua/yingyu/`) | Chinese (Simplified) | A1 to C2, 36 lessons | `/zh-Hans/yingyu/` |
| الإنجليزية بالعربية (`content/lingua/injiliziya/`) | Arabic | A1 to C2, 36 lessons | `/ar/injiliziya/` |
| Kiingereza kwa Kiswahili, English taught in Swahili (`content/lingua/kiingereza/`) | Swahili | A1 to C2, 36 lessons | `/sw/kiingereza/` |
| Anglais, enseigné en français, English taught in French (`content/lingua/anglais/`) | French | A1 to C2, 36 lessons | `/fr/anglais/` |
| الفرنسية بالعربية (`content/lingua/faransiya/`) | Arabic | A1 to C2, 36 lessons | `/ar/faransiya/` |
| ইংরেজি (বাংলায় শেখানো), English taught in Bengali (`content/lingua/ingreji/`) | Bengali | A1 to C2, 36 lessons | `/bn/ingreji/` |
| Английский на русском, English taught in Russian (`content/lingua/angliyskiy/`) | Russian | A1 to C2, 36 lessons | `/ru/angliyskiy/` |
| Inglês, ensinado em português, English taught in Portuguese (`content/lingua/ingles-pt/`) | Portuguese | A1 to C2, 36 lessons | `/pt/ingles-pt/` |
| Arabe, enseigné en français, Arabic taught in French (`content/lingua/arabe/`) | French | A1 to C2, 36 lessons | `/fr/arabe/` |
| Espanhol, ensinado em português, Spanish taught in Portuguese (`content/lingua/espanhol/`) | Portuguese | A1 to C2, 36 lessons | `/pt/espanhol/` |
| Bahasa Inggris, diajarkan dalam bahasa Indonesia, English taught in Indonesian (`content/lingua/bahasa-inggris/`) | Indonesian | A1 to C2, 36 lessons | `/id/bahasa-inggris/` |

Each course follows the six levels of the Common European Framework of Reference for Languages, six lessons per level. English, taught in English, is the one course taught in the language it teaches: it is for people who already read a little English, or who want to learn English through English. Its A1 and A2 lessons explain everything in very plain English (short sentences, the most common words, many examples), and the explanations grow richer level by level. Every lesson was drafted with AI assistance and is awaiting review by a human teacher of the language, as the site says on every course page.

## Running it locally

Requirements: Node 22 or later (CI uses Node 24).

The site depends on a tagged release of [@lumenary/core](https://github.com/lumenary-academy/lumenary-core), installed from its release tarball (see `package.json`):

```bash
git clone https://github.com/lumenary-academy/lumenary-lingua.git
cd lumenary-lingua
npm install
npm run dev          # http://localhost:3000
npm run typecheck
npm test             # courses, lessons, exercises, links, safety, i18n, routes
npm run build        # static export to out/
npm start            # serve out/ at http://localhost:4173
```

Changes to the linked core show up in `npm run dev` straight away.

## Structure

```
content/lingua/<course>/          a course: course.json (its syllabus) and lessons/<slug>/{lesson.mdx,exercises.json,vocab.json}
src/app/(root)/                   / : picks a language (remembered choice, browser preferences, English)
src/app/[locale]/page.tsx         /<locale>/ : the front page, in every locale: what Lingua is, the course picker ("I want to learn … in …"), the academy, tutors and classes, the owner's other projects
src/app/[locale]/courses/         /<locale>/courses/ : every course, under the language it teaches, and the planned pairs, with filters by the language learned and the language it is taught in, and a matrix view
src/app/[locale]/[course]/        /<locale>/<course>/ and …/<slug>/ : a course and its lessons, only in the course's teaching locale
src/app/[locale]/[course]/vocabulary/  /<locale>/<course>/vocabulary/ : the course's vocabulary practice (?lesson=<slug>: one lesson's words)
src/app/vocabulary/               /vocabulary/<course>/words/<level>-<set>.json : one set of words, with the answers Write accepts;
                                  /vocabulary/<course>/words/<level>-<set>/ : the same words as a plain table;
                                  /vocabulary/<course>/lessons.json : the words the course's lessons teach
src/app/[locale]/about/           /<locale>/about/ : what Lingua is, the pairs matrix, and why languages are listed by number of speakers
src/app/[locale]/privacy/         /<locale>/privacy/ : the privacy page, content/pages/privacy/en.mdx in English in every locale (date and contact in src/lib/privacy.ts)
src/app/[locale]/progress/        /<locale>/progress/ : the learner's optional, private progress and achievements
src/app/achievements.json/        /achievements.json : the courses as achievements need them (levels, lessons, exercises, words; src/lib/catalogue.ts)
src/app/[locale]/not-found.tsx    the not-found message in the reader's language
src/app/global-not-found.tsx      404.html, for any address that matches no page
src/app/sitemap.ts                /sitemap.xml, on https://lingua.lumenary.academy
src/lib/locales.ts                the eleven interface languages the site is served in
src/lib/site.ts                   the site put together from @lumenary/core: strings, course loader, routing, course pages
src/lib/links.ts                  links to the rest of Lumenary Academy and to this repository
src/lib/pairs.ts                  the planned language pairs
src/lib/picker.ts                 the picker's choices, the courses page's groups and filters, and the pairs matrix, read from the courses and the pairs, all in one order of languages
src/lib/speakers.ts               the order of languages, by number of speakers, from src/lib/speakers.json (written by scripts/speakers.mjs from Unicode CLDR)
src/lib/languages.ts              the world's 100 most spoken languages for the courses page's "All languages" view, with their names and whether each can be learned here or is taught in
src/lib/achievements.ts           the achievements (docs/achievements.md)
src/lib/vocab.ts                  the vocabulary on the server: each course's one list of words, its sets, Write's answers and the word packs
src/lib/vocab-round.ts            the vocabulary practice in the browser: rounds, Read's choices, Write's answers, word records
src/components/VocabPractice.tsx  the vocabulary page: the choice of words at each level, and its Read and Write rounds
src/lib/core-words.ts             the core words as committed (content/core-words), a source of the list
scripts/core-words.py             builds content/core-words from wordfreq and Wiktionary (scripts/core-words-requirements.txt, core-words-overrides.json)
scripts/vocab-build.mjs           merges the lessons' words and the core words into one list per course (content/vocabulary)
scripts/vocab-extract.mjs         writes each lesson's vocab.json from its tables (scripts/vocab-answers.mjs: Write's accepted answers)
src/components/Achievements.tsx   the progress page's contents and the unlock notice
src/components/LearnPicker.tsx    the front page's picker, in the browser
src/components/CoursesBrowser.tsx the courses page's list, its filters and its List / Matrix switch, in the browser
src/components/PairsMatrix.tsx    every language pair as a table, on the about page and the courses page
src/components/AllLanguages.tsx   the "All languages" view: the 100 as a three-column table, statuses in words, no figures
src/components/OrderNote.tsx      the line under every list of languages: listed by number of speakers, and why
src/i18n/messages/<locale>.json   Lingua's own interface strings, in en, es, ar, hi, sw, zh-Hans, fr, pt, bn, ru, id
tests/                            vitest suites
```

A course's pages exist only in the locale it is taught in: Spanish (taught in English) at `/en/spanish/`, English (taught in English) at `/en/english/`, English (taught in Spanish) at `/es/ingles/`. Links from every other locale point there, and the language menu sends a reader whose course is not taught in the language they pick to that language's front page.

**Finding a course.** The front page does not list every course. It asks, in the reader's language, "I want to learn [language ▾] in [language ▾]" (`src/components/LearnPicker.tsx`): the first menu lists every language with a course or a planned pair, the second the languages it is taught in, starting on the page's own language where it can, else on the first with a course. A pair with a course links to it; a pair that is only planned says it is coming, with no link. The choices come from the courses and `src/lib/pairs.ts` (`src/lib/picker.ts`), so a new course appears there by itself. The link reads, in the course's own language, the course's entry in `START` (`src/app/[locale]/page.tsx`: "Aprende inglés"), or "Open the course" without one. Without JavaScript the menus give way to a plain table of the same choices, each course a link. `/<locale>/courses/` lists every course under the language it teaches, with the planned pairs, for anyone who wants to browse; the footer links it ("All courses") on every page, rather than listing every course. `tests/picker.test.ts` checks all of this.

**The list of every course.** `/<locale>/courses/` has two filters, "Language you learn" and "Taught in" (`src/components/CoursesBrowser.tsx`), each "All languages" or one language. Each option shows how many courses it would show with the other filter as it is; one with no course but a planned pair says it is coming, and one with neither cannot be chosen. The list follows them as they change, with a count read out to screen readers and a "Show all" button; `?learn=pt&via=es` sets them, and each choice is written back to the address, so a filtered list can be shared. A "List / Matrix" switch shows the pairs matrix instead (`?view=matrix`), with the rows and columns the filters choose. A third view, **"All languages"** (`?view=languages`, `src/components/AllLanguages.tsx`), lists the world's 100 most spoken languages, most of them not taught here yet, so a reader can see them: each by its name in the reader's language and its own name ("Bengali · বাংলা"), with "Learn it" and "Taught in it" each Available (a link to this page filtered `?learn=bn` or `?via=bn`), Coming (a planned pair) or Pending, always in words. It is a plain three-column table that wraps rather than scrolls; the filters do not apply to it and are hidden there; without JavaScript it comes after the list and the matrix. The 100 are those of Lumenary Scientia's registry with the most speakers (`scripts/registry-tags.json`, its tags and English names copied from it, so the same languages, exclusions and macrolanguages count; Lingua's Chinese is the registry's `zh-Hans`), by the same CLDR 49 figures, in `src/lib/speakers.json`'s `top`, which `scripts/speakers.mjs` writes, with each language's names, in `src/lib/language-names.json` (read only by the server; `speakers.json` also reaches the browser through the picker), from CLDR 49's locale data (`cldr-localenames-full`, pinned): its own name where CLDR has its locale, and its name in each of the eleven locales, in English where a locale has none. The figures order the table and are never shown. The about page links it under the matrix ("See all 100 languages"); the picker still offers only languages with a course or a planned pair. `tests/languages.test.ts` checks it. Without JavaScript the page shows the whole list and then the matrix, and no filters: the page is built with every course in it, and a `<noscript>` style hides the controls and shows the matrix. **The pairs matrix** (`src/components/PairsMatrix.tsx`), on the about page and the courses page, is a table with a row for each language to learn and a column for each language taught in: a course is a link marked "Available", a planned pair says "Coming", with no link, and any other cell is a dash read as "Not offered". On a phone it scrolls sideways inside its own region, with the first column fixed. The picker, the filters, the matrix and the list all read the courses and `src/lib/pairs.ts`, so a new course appears in them by itself. `tests/courses-page.test.ts` checks this.

**The order of languages: by number of speakers** (the owner's rule of 1 December 2026). Everywhere the site lists languages, the picker's two menus, the courses page's groups and filters, the matrix's rows and columns, it lists them by total speakers, most first, the same in every locale; ties go by tag. The one helper is `orderBySpeakers` (`src/lib/speakers.ts`); `learnGroups` and `pairLanguages` (`src/lib/picker.ts`) use it, and so the picker's first menu starts on the first language, in that order, taught in the reader's language (English for most readers; a reader of English starts on Spanish, `START_LEARN`, the owner's choice of 2 December 2026), and its second on the reader's own language where it can, else the first pair with a course in that order, no longer `src/lib/pairs.ts`'s hand order. The figures are Unicode CLDR 49's, the same computation as Lumenary Scientia's `scripts/language-priority.mjs`: the sum over territories of population × the language's `populationPercent` (`supplemental/territoryInfo.json`), matched by language and script through `likelySubtags` (Chinese is CLDR's `zh`, Simplified) and `languageAlias`, rounded to the nearest thousand. `scripts/speakers.mjs` writes them to `src/lib/speakers.json` from `cldr-core`, pinned in `package.json`; run it after adding a language (`--check` says whether the file is current). The site never shows the figures or calls the order a ranking: one line under the picker, the filters and list, and the matrix says "Languages are listed by number of speakers (Unicode CLDR). Why?" (`src/components/OrderNote.tsx`, `lingua.order.note`), "Why?" linking the about page's `#language-order` section, which says why in the owner's words. Since 1 December 2026 it also says that the same measure chooses which courses and translations are built next (below). `tests/speakers.test.ts` checks the order, that every language of a pair or a course has a figure, that the file is what the script writes, and the section and its links in every locale.

**What is built next: by population** (the owner's rule of 1 December 2026: "What we build should follow population"). Planned pairs are built in the order of `byBuildOrder` (`src/lib/pairs.ts`): first by the speakers of the language a pair is taught in, the people it serves, then by the speakers of the language it teaches, from the same CLDR figures (`src/lib/speakers.ts`). `buildQueue` gives the planned pairs that have no course yet, in that order. Today there is none: every planned pair has its course.

Candidates only, not plans: `candidatePairs` lists, in the same order, the pairs among Lingua's 13 languages that are neither planned nor published, leaving out a language taught in itself (133 today). The rule would add Bengali, Swahili and Indonesian taught in English first, then each other language taught in Chinese (Hindi, Spanish, Arabic, French, Bengali, Portuguese, Russian, Swahili, Indonesian, German, Japanese), then each taught in Hindi, and so on. Because it serves the teaching language's speakers first, English taught in German is candidate 110 of 133 and English taught in Japanese candidate 122. `PAIRS` does not change by itself: adding a pair is the owner's decision. Regional varieties (Indian English, Rioplatense Spanish, Egyptian Arabic, Cantonese and the rest) are planned in [docs/varieties.md](docs/varieties.md), ordered by population the same way; nothing there is built yet. `tests/build-order.test.ts` checks the rule and this list.

**Interface languages.** The site is served in eleven locales (`LINGUA_LOCALES` in `src/lib/locales.ts`): @lumenary/core's six (English, Spanish, Arabic, Hindi, Simplified Chinese, Swahili) and five more, French, Portuguese, Bengali, Russian and Indonesian, because planned courses are taught in them (`src/lib/pairs.ts`: English through each of the five, Arabic through French, Spanish through Portuguese) and a course's pages can only exist in a locale the site has. Every locale has the front, about and progress pages; until a course is taught in one of the five, its front page's picker offers the courses taught in other languages, linked to their own locale, and says that its own pairs are coming. The same list goes to `createI18n`, the routing (and so the language menu) and the root page, which picks among the eleven (`pt-BR` and `pt-PT` read Portuguese, `fr-CA` French, `bn-IN` and `bn-BD` Bengali). Links to lumenary.academy, which has only the six, use English for the five. To add a locale: add it to @lumenary/core first (its metadata and shared strings), then to `LINGUA_LOCALES`, with `src/i18n/messages/<locale>.json` and its loader in `src/lib/site.ts`.

The front page ends with one plain section, "Tutors & classes" (`lingua.tutors.*`): the lessons are free and complete on their own, and anyone who wants a person to teach them can find independent tutors and organisations' lessons and classes on Gideon Tasks, a separate marketplace run by Gideon Solutions, LLC, under the same ownership as Lumenary Academy. It is the site's only pointer to tutors and classes: one link (`TUTORING_URL` in `src/lib/links.ts`), with no prices, on the front page only, never in a lesson. `tests/tutors.test.ts` checks this.

**Promotion: the owner's rule of 22 November 2026.** On 19 November 2026 the owner ruled that the site carry no promotion beyond "Tutors & classes". On 22 November 2026 he reversed that: the site may link his other businesses, and must be blunt about it. So right after "Tutors & classes" the front page has one more plain section, "From the same owner" (`#same-owner`, `lingua.sameOwner.*`). Its disclosure says that Lumenary Academy's owner also runs these businesses, that some of them charge money, and that they are listed because they are his, not because anyone judged them the best of their kind. Then each project has one honest line and one link (`OWNER_PROJECTS` in `src/lib/links.ts`): Peace Cat Games (free browser games) and Gideon Tax (paid IRS e-filing software). Gideon Tasks is not repeated there. The footer's Lingua column links the section once on every page ("Our other projects"). That is all of it: no pop-ups, no "best", and never inside a lesson, an exercise or a course page, which neither link nor name any of these projects. `tests/same-owner.test.ts` checks this.

**No Prep, by the owner's rule of 1 December 2026.** Lingua is free, so it does not advertise Lumenary Prep, Lumenary Academy's paid division. No page in any locale links to Prep or names it: not "From the same owner", not the footer, and not the front page's academy section, which shows Scientia and Lingua only, without @lumenary/core's "Three divisions" eyebrow and lead (they name Prep). `tests/no-prep.test.ts` checks this.

## Progress and achievements

Progress tracking is optional and off by default. A learner who switches it on at "My progress" (`/<locale>/progress/`) has the lessons they open and the exercises they solve remembered in their own browser, and nowhere else: no account, nothing sent anywhere. The same page lets them download, import or delete it, and switching it off deletes it. With it come achievements: small milestones such as a first lesson, a hundred answers, every exercise of level A1, or fifty words written correctly in the vocabulary practice. They reward learning only: nothing commercial, no streaks, no rankings, no deadlines. When one is unlocked, a small notice says so politely and stays until dismissed. [docs/achievements.md](docs/achievements.md) lists them; the engine and the components are @lumenary/core's (`@lumenary/core/achievements`).

## Vocabulary practice

Every course has a vocabulary page, `/<locale>/<course>/vocabulary/`, linked from the course page and, for a lesson with at least four words, from the end of the lesson ("Practise this lesson's words", which opens the page with `?lesson=<slug>`). It has one list of words for each of the six levels, and two drills:

- **Read**: a word or phrase (with its reading, and its region when the lesson gives one), and four meanings to choose from. The other three come from the same set (in a lesson's round, from that level's lessons). They are never the right meaning nor any other meaning of that word, and one that shares a part with the answer is used only when there are too few others.
- **Write**: a meaning, and the word to type. Write accepts every word of the course with that same meaning (both regional forms of a row among them) and the regional synonyms Wiktionary gives, each typed as the course's exercises accept it: pinyin with tone marks or numbers for Chinese, kana for the kanji and the lesson's romaji for Japanese, Russian without stress marks (and at A1 in transliteration), Arabic with or without its harakat (and the lesson's transliteration), Hindi in its accepted spellings (and the lesson's romanisation); in every course an optional part in brackets may be typed or not. @lumenary/core's `checkText` compares the answers, as in the lessons, so a learner who misses only an accent is told so.

A round has ten words, chosen in the browser: words missed come back first, and a missed word comes back once more, a few words later, in the same round. The feedback is kind, in the course's teaching language ("Not yet. The answer is: …"), with no penalty. At each level the learner chooses the words: a set of 100, all the level's lesson words, or one lesson's. "Word list" shows what was chosen. Without JavaScript the page lists each level's sets, each linking to a plain table. The browser loads only what is being practised: one set (`/vocabulary/<course>/words/<level>-<set>.json`), or the course's lesson words (`/vocabulary/<course>/lessons.json`).

**One list per course.** The owner's rule: the lessons' words and the core words (below) are one vocabulary, "there is no reason they should be separate". `scripts/vocab-build.mjs` merges them, by rule, with no network and no AI:

- Two words are the same word when their progress key is (`vocab:<course>/<word>`). Each is listed once in a course.
- A word's level is the earlier of its lesson's level and its frequency band: adiós is A1 (a lesson teaches it there) though it is B2 by frequency.
- Its meaning is the lesson's, when a lesson teaches it; otherwise the core words'. Two lessons that teach two senses give both ("a coin; a room"), and each lesson's round shows its own.
- Regions and regional synonyms come from both. The core words' are kept only where their meaning and the lesson's share a part, since they belong to one sense: "la tía" (aunt) is not marked as Spain's.
- Each word records the lessons that teach it, so a lesson is a filter on the same list.
- A level lists the words of its own lessons first, in lesson order, then the others, the most frequent first.

It writes `content/vocabulary/<course>.json` (counts, sets, coverage, a hash of each level's words, and the words whose level moved), which `--check` compares in CI and `npm test`. The site makes the words themselves at build time, from the same function. After changing a lesson or the core words, run `node scripts/vocab-extract.mjs` and then `node scripts/vocab-build.mjs`; `node scripts/vocab-build.mjs --show <course> <level>` prints a level. Courses with no core words, and levels with none yet, have the lessons' words.

**Where the lessons' words come from.** `scripts/vocab-extract.mjs` reads every lesson's Markdown tables, by rule, with no network and no AI, and writes `vocab.json` beside the lesson. A word is a row's `<Say lang="…">` cell in the language learned; its meaning is the plain cell, in the teaching language, that the table pairs with it (columns headed as readings, such as Pinyin, Romaji or Latin letters, give the word's reading; columns of notes and examples are left out). Conjugation and declension tables, right-and-wrong tables, dialogues and example sentences, tables about sounds and letters, and rows without a short meaning are skipped. Where a row gives a form for each region (Brazil | Portugal, Mainland | Taiwan, or `<Say lang="en-GB">` / `<Say lang="en-US">` in one cell), each form keeps its region. `content/lingua/<course>/vocab-overrides.json` lists, for a course, the tables (by their header row) and words the rules get wrong, and meanings to correct. After changing a lesson, run `node scripts/vocab-extract.mjs`: it rewrites the files and prints each course's words per level and the rows it skipped, by reason; `node scripts/vocab-extract.mjs --show <course>` prints a course's words. `tests/vocab.test.ts` fails when a `vocab.json` is out of date.

**Progress.** With progress switched on at "My progress", each word answered is counted (right answers and tries, whether the last try missed, so a missed word comes back first next time, and `in`, the word's level), in this browser only, under `vocab` in the same store: a word written in Write keyed `vocab:<course>/<word>`, a word read in Read `vocab-read:<course>/<word>`. Neither is ever among the exercises, so it neither collides with an exercise id nor counts towards the exercise achievements, and Read never changes which words Write asks first. With progress off nothing is stored, and missed words come back sooner only during the visit. The progress page shows each course's words written correctly, and the "Words" achievements read these records (through @lumenary/core's `custom` measure, against each course's and level's word totals in `/achievements.json`); [docs/achievements.md](docs/achievements.md) says how each is counted.

## Core words

The second source of a course's list is its **core words**: the language's most frequent words, ranked by how often their forms occur in everyday text, from A1 to C2. The bands are cumulative, by frequency rank of lemmas (dictionary forms): A1 500, A2 1,000, B1 2,000, B2 5,000, C1 10,000, and C2 until the list covers 98% of the running words of general text, the threshold for reading without help (Hu & Nation 2000; Nation 2006), never fewer than 10,000 lemmas and at most 20,000. The course page says what its list amounts to, with the real figure ("A1–C2: about 14,146 words, enough to read about 98% of everyday text"; Chinese, at the 20,000 cap, "about 94%"). Spanish and Portuguese reach 98% (about 13,500 and 14,500 words); French and English reach 97.7% at the cap, German, Japanese, Russian and Chinese 94–96%, Arabic 91% (its list ends at 19,701 lemmas) and Hindi 92% (wordfreq has only a small Hindi list: 8,559 lemmas, so no C2 yet). Chinese and Arabic fall short mostly for want of lemmatisation (Arabic clitics, Chinese segmentation), which later work can improve.

- **The data** is in `content/core-words/<course>/` (`index.json`, and `<level>/<set>.json`), generated by `scripts/core-words.py` from [wordfreq](https://github.com/rspeer/wordfreq) and [Wiktionary](https://www.wiktionary.org) (through [kaikki.org](https://kaikki.org)'s wiktextract extracts), both **CC BY-SA 4.0**; [content/core-words/ATTRIBUTION.md](content/core-words/ATTRIBUTION.md) credits them and describes the method, and the vocabulary page carries a credit line. It is built by rule, never written by hand or by AI; the few hand-checked fixes are in `scripts/core-words-overrides.json`. To rebuild (Python 3.10+, about five minutes, under 5 GB of memory): `pip install -r scripts/core-words-requirements.txt`, then `python3 scripts/core-words.py --fetch` (downloads about 1.3 GB to `~/.cache/lumenary-core-words` and records the checksums in `content/core-words/sources.json`) and `python3 scripts/core-words.py`. `python3 scripts/core-words.py --check` (also run by `npm test` and CI) checks the committed files with no download.
- **Courses taught in another language than English** get only the levels at least 95% of whose words have a meaning in their teaching language (from that language's own Wiktionary, then English Wiktionary's translation tables); the page says which levels have only their lessons' words so far, and a course with no such level has the lessons' words alone. Today: English taught in Spanish (A1–A2) and in French (A1–A2) ship; English taught in Chinese, Arabic, Hindi, Swahili, Portuguese and Russian, Portuguese taught in Spanish and French taught in Arabic have no level at 95% yet (their A1 is 24–61% glossed: English Wiktionary's translation tables cover few of the commonest words, whose tables are on subpages wiktextract does not read, and Arabic, Hindi and Swahili have no Wiktionary extract of their own on kaikki.org); Spanish taught in Portuguese has its lessons' words only too (Portuguese Wiktionary has an entry for 59% of the Spanish A1 words).
- **The licence**: the data is CC BY-SA 4.0, like the lessons (LICENSE-CONTENT), and kept in its own directory with its attribution; the script that makes it is code, Apache-2.0 like the rest.

## Names and places

Below the words, the vocabulary page has **Names & places**, kept apart from the words: **Places** (countries, capitals and cities, regions, rivers and mountains; Read, and Write: "Germany" → Alemania) and **People's names** (men's names, women's names and surnames, at most 100 of each; Read only: is it a man's name, a woman's name or a surname?). Places come in sets of 100, practised like the words; names are asked from all three lists together, so that the answers differ. In the apps the places are one word pack and the names another. Their records are keyed `vocab:<course>/place:<name>` and `vocab-read:<course>/name:<name>` (Read), so they never collide with a word, and they count for **no achievement** (`NAME_PLACE` in `src/lib/vocab-round.ts`).

- **Places** follow the language's world: first the countries where it is official, each with its capital (Spanish: México, Ciudad de México, Colombia, Bogotá …), then the other countries by how often the language names them, then its own cities and the world's great cities (Londres, Moscú), then its regions and the best-known rivers and mountains: 300–560 per course. Country names are Unicode CLDR 49's default names, in every locale, so every course has them; the other places need Wikidata labels in both languages, and ship when 95% have one (all but English taught in Swahili's cities).
- **People's names** come from official sources only, by the owner's rule of 1 December 2026 ("Only use official sources and make sure copyrights are respected. For colonial languages use original European surnames"): a statistics office, a civil registry, a census or another government body, under terms that allow reuse. The lists are the first 100 of each, in the official order, with the official count. Where no such list was found, none is shipped, and the page says so in one line. Nothing is written from memory or by AI, and no name is left out for its origin or religion. On the page each list shows its source, country, year, licence and credit line in normal-size text.

  | Language | Men's and women's names | Surnames |
  | --- | --- | --- |
  | English | ONS, babies born in England and Wales 1996–2025 (OGL v3) | ONS, the same (OGL v3) |
  | Spanish | INE, everyone living in Spain, 1 January 2025 (CC BY 4.0) | INE, the same (CC BY 4.0) |
  | French | Insee, births in France 1946–2025 (Licence Ouverte 2.0) | Insee, births 1941–2000 (Licence Ouverte 2.0) |
  | Portuguese | IRN, babies registered in Portugal in 2017 (CC BY-SA) | none found |
  | German | City of Duisburg, all residents, end of 2025 (CC BY 3.0 DE) | Swiss Federal Statistical Office, German-speaking Switzerland, end of 2025 (open use, credit required) |
  | Russian | Kazakhstan's Bureau of National Statistics, Russians, census of 2021 (free use with credit) | the same |
  | Chinese | none found | Taiwan's Ministry of the Interior, everyone registered on 30 June 2023 (Open Government Data License 1.0), in simplified characters |
  | Arabic, Hindi, Japanese | none found | none found |

  English equivalents ("a man's name (≈ Joseph)") come from Wiktionary, for first names in courses taught in English. Spelling rules, the sources looked at and the credit lines are in [content/names-places/ATTRIBUTION.md](content/names-places/ATTRIBUTION.md); the source record and the committed extracts are in `content/names-places/official/`.
- **Coverage:** the core words' table counts every proper noun as known (Nation 2006). Without them, and with only the names and places on these lists, Spanish core words cover 94.9% of running text, 96.0% with these names and places, and 98.0% with every proper noun counted (`content/names-places/<course>/index.json`, `coverage`).
- Built by `scripts/names-places.py` (`--fetch` downloads CLDR and queries Wikidata into the cache, `--fetch-labels bn` or `id` adds one more language's labels, recording checksums in `content/names-places/sources.json`; `--names` rewrites people's names alone from the committed extracts, with no network; `--check` runs in CI) from CLDR (Unicode licence), Wikidata (CC0), wordfreq and Wiktionary (CC BY-SA 4.0), and `scripts/official-names.py` (`--fetch` downloads the official originals and compares their checksums, `--extract` writes the extracts, with `scripts/official-names-requirements.txt`), credited in [content/names-places/ATTRIBUTION.md](content/names-places/ATTRIBUTION.md) and on the page.

## How it uses @lumenary/core

Nearly all the code is shared with the other Lumenary sites through [@lumenary/core](https://github.com/lumenary-academy/lumenary-core):

- **Design and chrome**: `@lumenary/core/styles.css`, `/katex` and `/fonts` in the layout; `SiteHeader` (wordmark "Lumenary Lingua", Courses, About, language menu, theme switch) and `SiteFooter` from `/site`.
- **Languages**: the locales, their metadata and the shared interface strings from `/i18n`; Lingua is served in eleven of them (`src/lib/locales.ts`, passed to `createI18n({ served })` and to the routing), and `src/lib/site.ts` lays Lingua's own strings over the shared ones with `createI18n`.
- **Courses**: `createCourseLoader` reads `content/lingua`; `CourseOverview` and `CourseLessonPage` render a course and its lessons with the shared lesson components, `<Say>` and the exercise engine (`cats: false`: Lingua has no cat guides; `modes: false`: no human, formal or computational badges, which mean nothing in a language course).
- **Routing**: `createRouting` maps each course to its teaching locale; the layout passes the same description to the header's language menu.
- **Progress and achievements**: `ProgressSettings`, `AchievementList` and `AchievementNotice` from `/achievements`, with Lingua's own list (`src/lib/achievements.ts`) and catalogue (`achievementCatalogue` from `/achievements/catalogue`). The course pages record lessons opened and exercises solved.

`next.config.ts` lists the core in `transpilePackages` (it ships TypeScript) and, while it is linked from `../lumenary-core`, lets Turbopack read it (`turbopackAdditionalRoots`). `src/app/globals.css` imports Tailwind and the core's stylesheet and points Tailwind's `@source` at the core.

To update the core: set `"@lumenary/core": "https://github.com/lumenary-academy/lumenary-core/archive/refs/tags/vX.Y.Z.tar.gz"` and run `npm install`. (A release tarball installs over HTTPS with an integrity hash, so CI and Vercel need no Git access.) To work on the core and this site together, point it at a checkout instead (`"file:../lumenary-core"`, after `npm install` in the core): `next.config.ts` then lets Turbopack read the linked package (`turbopackAdditionalRoots`).

## Mobile apps

Lumenary Lingua is also an iOS app and an Android app ([Capacitor](https://capacitorjs.com) 8, app id `academy.lumenary.lingua`, in `ios/` and `android/`). Each carries the whole site and works fully offline: no account, no network, nothing sent anywhere.

```bash
npm run build          # the static export, out/
npm run mobile:sync    # out/ → mobile/www (with the app shell) → ios/ and android/
npx cap open ios       # Xcode (macOS); or: npx cap open android (Android Studio, JDK 21)
```

- **The website is unchanged.** `scripts/mobile-web.mjs` copies `out/` to `mobile/www` and adds two files from `mobile/shell/` to every page: `app.css` pads the pages for the notch, the status bar and the home indicator (the pages ask for `viewport-fit=cover`), and `app.js` opens other sites (Lumenary Scientia, the source code) in the system browser, sets the status bar to the page's theme, and reads `<Say>` phrases aloud with the device's own text-to-speech, since Android's WebView has no speech synthesis. Outside the apps `app.js` does nothing.
- **Addresses work as on the web.** Capacitor's own server answers every address without a file extension with the root `index.html` (a single-page app's routing). The apps instead serve `/en/spanish/` from `en/spanish/index.html` and an unknown page from `404.html`: `ios/App/App/AppViewController.swift` and `android/app/src/main/java/academy/lumenary/lingua/StaticExportWebViewClient.java`. The root still picks a language.
- **Word packs:** the apps carry everything but the set files of the words (`/vocabulary/<course>/words/`) and of names and places. On the vocabulary page, each level is a word pack, with its size and Download, Downloaded ✓, Update and Remove (`src/lib/word-packs.ts`). A download fetches the level's set files from lingua.lumenary.academy, anonymously (through Capacitor's native HTTP, or `fetch` without credentials; `vercel.json` lets `/vocabulary/` be read from the apps), checks them against the SHA-256 in `/vocabulary/packs.json` (which the apps carry, written by `src/app/vocabulary/packs.json/route.ts`), and only then keeps them in the app's IndexedDB, for offline use. A pack is whole or absent; when an app update brings a newer pack, it shows as an update. Without a download, a level has a short note, the Download button and its lessons' words; offline, a failed download says so. Packs are data, never code. The apps carry each course's lesson words (`/vocabulary/<course>/lessons.json`, 1.25 MB in all), so lessons and their rounds work before any download; a level with no other words (a course taught in Chinese, say) needs no pack, and its sets come from that file. `scripts/mobile-web.mjs` leaves the set files out, and CI checks that none reach the apps.
- **Speech:** `LinguaSpeechPlugin` (Swift and Java) reads a phrase with the system voices; the button appears only when the device has a voice for the language, as on the web.
- **Icons and splash screens:** `mobile/assets/`, drawn from `public/favicon.svg` (the star on navy, without the rounded corners, which iOS and Android add themselves; the sources are in `mobile/assets/svg/`), made into every size by `npm run mobile:icons` ([@capacitor/assets](https://github.com/ionic-team/capacitor-assets)).
- **CI** (`.github/workflows/mobile.yml`): every pull request builds the static export, a debug APK and an unsigned iOS simulator app, and uploads them. The release jobs (TestFlight, and a signed Android App Bundle) run on pushes to `main` and manual runs once their secrets are set: `APPLE_TEAM_ID`, `ASC_KEY_ID`, `ASC_ISSUER_ID`, `ASC_KEY_P8_BASE64`; `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`.

## Translations needing native review

Every non-English interface string is an unreviewed machine draft. Most come from the main Lumenary repository's catalogues. These were written for this site and have had no review at all; please check them in `src/i18n/messages/{es,ar,hi,sw,zh-Hans}.json`:

- `nav.courses`, `nav.short.courses`
- `lingua.eyebrow`, `lingua.coursesTitle`, `lingua.taughtIn`
- `lingua.howTitle`, `lingua.howLevels`, `lingua.howLessons`, `lingua.howListen`, `lingua.howFree` (reworded on 22 November 2026: it now says "no third-party ads", not "no advertising")
- `lingua.pairsLead`, `lingua.pairLearn`, `lingua.pairVia` (`lingua.pairsLead` and `lingua.about.what` were reworded on 1 December 2026 to name no count and no list of courses, so a new course never needs them changed)
- `lingua.order.note`, `lingua.order.why`, `lingua.order.title`, `lingua.order.text` (added on 1 December 2026: the line under every list of languages and the about page's "Why languages are listed in this order", `#language-order`); `lingua.order.text` was reworded the same day, in all eleven locales, to say that the same measure also chooses which courses and translations are built next, and the ten translations of that clause are machine drafts awaiting the same review). **A native Christian reader should review `lingua.order.text` in particular**: it quotes Genesis 1:27 in the words of the Bible the courses already use where there is one (Reina-Valera 1909 "imagen de Dios", Louis Segond 1910 "à l’image de Dieu", Van Dyck "على صورة الله", the Chinese Union Version "神的形像", the Synodal "по образу Божию", Almeida "à imagem de Deus"), and elsewhere the usual Christian wording ("परमेश्वर के स्वरूप", "kwa mfano wa Mungu", "ঈশ্বরের প্রতিমূর্তি", "menurut gambar Allah"), with each language's name for the book (Génesis, Genèse, Gênesis, سفر التكوين, 创世记, Бытие, उत्पत्ति, Mwanzo, আদিপুস্তক, Kejadian). "Common Locale Data Repository" stays in English, as the dataset's name, except in Arabic, which names it in Arabic with "CLDR" to keep the right-to-left sentence readable; "Unicode CLDR" is kept on one line with a no-break space.
- `lingua.languages.*` (added on 1 December 2026, in all eleven locales, with the courses page's "All languages" view and the about page's "See all 100 languages"): machine drafts awaiting review by native speakers. `lingua.languages.title` and `lingua.languages.seeAll` take the number as `{n}`.
- `lingua.allCourses`, `lingua.filter.*` and `lingua.matrix.*` (added on 1 December 2026, in all eleven locales, with the footer's one link to the list of every course, its filters and the pairs matrix). `lingua.filter.count` and `lingua.filter.planned` are built to read correctly for any number ("Showing {n} of {total} courses"; "Показано курсов: {n} из {total}"); `lingua.filter.option` is "{language} ({n})", with full-width brackets in Chinese. The matrix's headers reuse `lingua.pairLearn` and `lingua.pairVia`, and `lingua.matrix.matrix` ("Matrix") is "Tabla", "Tableau", "Таблица" and so on, the everyday word for a table.
- `lingua.picker.sentence`, `lingua.picker.coming`, `lingua.picker.comingOption`, `lingua.picker.all` (added on 1 December 2026, with the front page's picker, in all eleven locales). `lingua.picker.sentence` is one sentence with a placeholder for each menu, `{learn}` (the language learned) and `{via}` (the language it is taught in), which a translation may put in any order: Chinese, Hindi and Bengali name the teaching language first (我想用{via}学习{learn}). The menus show CLDR names as they are, so each sentence is built to read with them: Arabic "باللغة {via}" (the names carry the article), Indonesian "bahasa {learn} dalam bahasa {via}" (the names have no "bahasa"), Bengali "{via} ভাষায়". The picker's menus are labelled for screen readers with `lingua.pairLearn` and `lingua.pairVia`.
- `lingua.academyTitle`, `lingua.here`, `lingua.visitAcademy`, `lingua.footerMission`
- `lingua.scientiaText` (added on 22 November 2026: the Lumenary Scientia card on the front page, copied from @lumenary/core's `divisions.scientiaText` drafts with "no advertising" changed to "no third-party ads"; the core string itself still says "no advertising")
- `lingua.about.title`, `lingua.about.lead`, `lingua.about.what`, `lingua.about.free`, `lingua.about.review`, `lingua.about.reflection`, `lingua.about.source` (`lingua.about.free` was reworded on 22 November 2026: it now says "no third-party ads", not "no advertising"; `lingua.about.what` on 1 December 2026, to name English taught in English)
- `lingua.notFound.title`, `lingua.notFound.text`, `lingua.notFound.home`
- `lingua.tutors.title`, `lingua.tutors.text`, `lingua.tutors.owner`, `lingua.tutors.link` ("Gideon Tasks", "Gideon Solutions, LLC" and "Lumenary Academy" stay untranslated)
- `lingua.sameOwner.title`, `lingua.sameOwner.disclosure`, `lingua.sameOwner.games`, `lingua.sameOwner.tax`, `lingua.sameOwner.footer` ("Lumenary Academy" stays untranslated, and so do the project names, which are not in the catalogues: "Peace Cat Games", "Gideon Tax")
- `nav.progress`, `nav.short.progress`, `achievements.titles.*`, `achievements.descriptions.*` (added on 1 December 2026, with the achievements; the vocabulary achievements' `first-word`, `words-50`, `words-250`, `words-1000`, `words-read-100`, `vocab-level`, `vocab-course`, `vocab-courses-2` and their group heading `achievements.groups.words`, later the same day, in all eleven locales). The Read achievement names the drill as `vocab.read` does in each locale; `vocab.progressNote` was reworded at the same time to say that Read is counted too.
- `lingua.privacy`, the footer's link to the privacy page (added on 1 December 2026; the page itself is in English only)
- `vocab.*`, the vocabulary practice (added on 1 December 2026, in all eleven locales). `vocab.writePrompt` names the language with the CLDR name, so each is built to read with it: Arabic "اكتبها باللغة {language}", Russian "Напишите это, язык: {language}", Indonesian "Tulis dalam bahasa {language}", Bengali "{language} ভাষায় লিখুন". `vocab.wrong` puts the answer where `{answer}` stands. Russian `vocab.words` "Слов: {n}" reads correctly for any number; the others assume a few words or more, as every level and lesson round has. Each locale puts a count's number where its language does (`tests/i18n.test.ts` pins `lingua.lessons` and `vocab.words` in all eleven): Swahili after the noun, "masomo {n}" and "Maneno {n}" (until 1 December 2026 "Masomo {n}", capitalised in the middle of the picker's "Viwango A1 hadi C2 · …", and "Maneno: {n}"); Hindi, Bengali and Indonesian before it, "{n} शब्द", "{n}টি শব্দ", "{n} kata" (they were "शब्द: {n}", "শব্দ: {n}", "Kata: {n}"); French, Portuguese, Russian and Arabic keep "noun: {n}" for words, where the noun's form would change with the number.
- `vocab.np.*`, Names & places, and `vocab.core.pack.*`, the apps' word packs (added on 1 December 2026, in all eleven locales); and the frames of the names-and-places glosses ("{name}: capital of {country}", "a woman's name") in `FRAMES` in `scripts/names-places.py`, in English, Spanish, French, Arabic, Hindi, Chinese, Bengali, Portuguese, Russian, Swahili and Indonesian.
- `vocab.np.men`, `vocab.np.women`, `vocab.np.surnames`, `vocab.np.namesCount`, `vocab.np.source`, `vocab.np.licence`, `vocab.np.people`, `vocab.np.equivalents`, `vocab.np.none.*`, `vocab.np.about.*` (each official list's sentence), and `vocab.np.lead`, `vocab.np.namesNote` and `vocab.np.credit` as reworded (2 December 2026, in all eleven locales, with the official lists of people's names). Dates and place names in `vocab.np.about.*` are drafts too: check "German-speaking Switzerland", "Russians living in Kazakhstan" and "in the men's form" in each language.
- `vocab.wordsTitle`, `vocab.choose`, `vocab.lessonWords`, `vocab.allLessons`, and `vocab.courseText`, `vocab.core.lead`, `vocab.core.courseText`, `vocab.core.notShipped`, `vocab.core.credit` and `vocab.np.coverage` as reworded (2 December 2026, in all eleven locales, when the lesson words and the core words became one list).
- `vocab.core.*` (added on 1 December 2026, in all eleven locales): the set chooser, the credit line, and the line on each course page that says what C2 means. "Set" was drafted as Grupo, série, المجموعة, समूह, 组, Kundi, দল, Группа, Kelompok; Russian `vocab.core.lead` quotes the CLDR name («испанский») so it stays undeclined.
- in @lumenary/core: `footer.openSource`, `footer.sourceCode`, `footer.codeLicence`, `footer.contentLicence`; `achievements.*` (added in 0.2.0); `progress.*` (copied in 0.2.0 from Lumenary Scientia's own unreviewed drafts); `blocks.reflectionNoteLesson` (added in 0.3.1: the note inside an optional reflection, "not part of the lesson" where Lumenary Math's said "not part of the mathematics")

**French, Portuguese, Bengali, Russian and Indonesian** (added on 1 December 2026, with @lumenary/core 0.3.0): every string in `src/i18n/messages/{fr,pt,bn,ru,id}.json`, and every shared string in @lumenary/core's catalogues for the same five, is a new machine draft that no one has reviewed. So is @lumenary/core's `language.draftNote` (the language menu's note) in every locale. The catalogues have no plural syntax, so each string with a number is built to read correctly for any number. Please check these first:

- **French** (`fr`):
  - `lingua.picker.sentence` "Je veux apprendre : {learn}, enseigné en {via}" and `lingua.taughtIn` "Enseigné en {language}": built to need no article before the CLDR language names (anglais, chinois…).
  - `language.fallbackNotice` with the capitalised native names ("en Français").
  - Achievements as "Succès"; Wonder Trails as "Sentiers d’émerveillement".
  - `modes.C` "Calculatoire" and `modes.lens` "Loupe"; "division" as "branche".
  - "$50" kept as written, where French would write "50 $".
- **Portuguese** (`pt`): written to read in Brazil and in Portugal.
  - Where a choice could not be avoided it follows Brazil: "Carregando…", "Baixar", "compartilhar", "dica", "Tutores". Portugal would say "A carregar…", "Transferir", "partilhar", "pista", "explicadores".
  - Possessives take an article ("O meu progresso"), which suits Portugal.
  - Wonder Trails as "Caminhos da Maravilha"; the narrators' roles ("A matemática" can also mean mathematics).
- **Bengali** (`bn`):
  - The reasoning modes: `modes.F` "আকারগত" (Formal), and `modes.H` "মানবিক" (Human), which in Bangladesh also names the humanities stream.
  - The mathematical terms (ক্যাটাগরি তত্ত্ব, সমাবেশবিদ্যা); "Paid" as "সশুল্ক"; "অনুশীলনী" for a single exercise; "খ্রিস্টীয় ভাবনা" for the reflection.
  - Bangladesh and West Bengal spellings (একশ/একশো, লিংক/লিঙ্ক); hyphenated suffixes on Latin-script names ("Lumenary Academy-র").
- **Russian** (`ru`):
  - The counting forms, correct for 1, 2, 5 and 21: "Уроков: {n}", "Получено достижений: {n}", "Получено: {unlocked} из {total}".
  - `language.fallbackNotice`, which quotes the native names so they stay undeclined.
  - `lingua.picker.sentence` "Я хочу изучать {learn}, язык обучения — {via}" and `lingua.taughtIn` "Язык обучения: {language}" (CLDR names are nominative).
  - `modes.H` "Человеческий" and `modes.lens` "Фокус"; Wonder Trails as "Тропы удивления"; the official CEFR title; "отделения" for the divisions.
- **Indonesian** (`id`):
  - `modes.H` "Manusiawi"; Wonder Trails as "Jalur Keajaiban"; `divisions.pending` "Belum tersedia"; `language.status.canonical` "Sumber kanonis".
  - "lokapasar" for marketplace; the level achievements "Tingkat A1 sudah dilatih"; "laporan pajak" for a tax return.
  - "(CEFR)" added after the framework's name, which the English does not have (the Bengali adds it too).

Language names (Spanish, inglés, 西班牙语…) are not translated by hand: they come from the Unicode CLDR data built into Node.js (`Intl.DisplayNames`) when the site is built. The 404 page and the language-picking root page are in English, because they cannot know the reader's language; they link every locale's front page by its own name.

## Contributing

Teachers of Spanish and English are the most needed reviewers right now: see [CONTRIBUTING.md](CONTRIBUTING.md).

## Licences

- Code (the website, scripts, tests): [Apache-2.0](LICENSE).
- Educational content (lesson text, dialogues, exercises, solutions, diagrams): [CC BY-SA 4.0](LICENSE-CONTENT).
- Core words (`content/core-words/`) and the lists made from them and the lessons (`content/vocabulary/`): CC BY-SA 4.0, derived from wordfreq and Wiktionary; see [its attribution](content/core-words/ATTRIBUTION.md).
- Names and places (`content/names-places/`): CC BY-SA 4.0, with Unicode CLDR's country names (Unicode licence), Wikidata's facts (CC0) and, for people's names, each official source's licence and credit; see [its attribution](content/names-places/ATTRIBUTION.md).

Lumenary Academy is an independent project. No institutional endorsement is implied.
