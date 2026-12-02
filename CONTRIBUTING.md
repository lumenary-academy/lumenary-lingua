# Contributing to Lumenary Lingua

Thank you. The most valuable contribution right now is a **teacher's review**. Every lesson was drafted with AI assistance and no human teacher has checked it yet. If you teach Spanish or English (or are a careful native speaker), you can help even without touching any code.

## Reviewing a lesson

1. Pick a lesson on the site: [Spanish, taught in English](https://lingua.lumenary.academy/en/spanish/), [Inglés, enseñado en español](https://lingua.lumenary.academy/es/ingles/) or [English, taught in English](https://lingua.lumenary.academy/en/english/).
2. Read it as you would a textbook chapter for your students. Look for:
   - mistakes in the target language: grammar, spelling, accents, register, unnatural phrasing;
   - explanations that are wrong, misleading or too hard for the level (A1 to C2);
   - exercises whose accepted answers are too strict (a correct variant is rejected) or too loose;
   - regional usage stated as if it were universal, or one variety ranked above another (Spain and Latin America; British, American and other Englishes).
3. Report what you find, in English or Spanish:
   - **Without GitHub tools**: open an issue on this repository and name the lesson and the passage.
   - **With GitHub**: edit the files below and open a pull request. Say in it what you checked and which lessons you reviewed; please do not mark anything as reviewed in the files themselves.

## Where things are

Each lesson is a folder `content/lingua/<course>/lessons/<slug>/` with two files:

- `lesson.mdx`: the lesson. Text is Markdown; sections and blocks are written as tags (`<Section …>`, `<Note>`, `<Misconception>`, `<Example>`). A word the browser can read aloud is wrapped as `<Say lang="es">hola</Say>`; keep the `lang` (`es`, `en`, `es-MX`, `en-GB` …) and put plain text inside.
- `exercises.json`: the exercises. A `choice` exercise lists its `options`, each with `correct` and `feedback` saying why it is right or wrong. A `text` exercise lists every accepted answer in `answers` (with and without contractions, for example) and the answer's language in `lang`. Case, spacing and the punctuation around a sentence (¿ ¡ . ?, and the 。 ？ ！ ؟ । that Chinese, Arabic and Hindi keyboards type) are ignored, and so are full-width letters and a Chinese or Arabic keyboard's commas (， ،), with a space after them or without (1，000), in an answer in English or Spanish, so a learner never needs to switch input method; accents are not, and a learner who misses only an accent is told so.

The syllabus, with each level's lessons in order, is `content/lingua/<course>/course.json`.

Each lesson also has a `vocab.json`: its words and their meanings for the vocabulary practice, written by `node scripts/vocab-extract.mjs` from the lesson's tables (see the README's "Vocabulary practice"). Don't edit it by hand: after changing a lesson's tables, run the script, and then `node scripts/vocab-build.mjs`, which merges the lessons' words with the language's commonest words into the course's one list. If it reads a table wrongly, add the table's header row, or the word, to `content/lingua/<course>/vocab-overrides.json`; a teacher's review of these word lists is welcome too.

## Rules for lesson content

- **Original text only.** Dialogues, texts, examples and exercises are written for Lumenary Lingua. Literary quotations come only from works in the public domain (Cervantes, Bécquer, Austen, Dickens, Shakespeare …), short and credited. No song lyrics, film scripts or modern literature.
- **Each language through one the learner knows**: explanations in the course's teaching language; at A1 and A2 target-language passages are short and fully glossed; at C1 and C2 most of a lesson may be in the target language.
- **English, taught in English** is all in English, explanations included: at A1 and A2 in very plain English (short sentences, the most common words, many examples, each new word shown in use rather than defined with harder words), richer level by level, and at C1 and C2 a native-level discussion of style, register, idiom, rhetoric and literature. It never assumes the learner's first language: a common mistake is named generally ("Many learners say …; English says …").
- **Point out regional differences without ranking them.**
- **Kind feedback**: "Not yet: …" rather than "Wrong".
- Exercises: at least six per lesson, mixing `choice` and `text`, and every hint and solution explains rather than just giving the answer.
- Optional Christian reflections (`<Reflection>`) are at most one per lesson, collapsed, never required to follow the lesson.
- Lingua has no cat guides: no `<Narrator>`.
- **No promotion.** A lesson, its exercises and its course page never link or name the owner's other projects (Lumenary Prep, Gideon Tasks, Gideon Tax, Peace Cat Games). They belong on the front page only: in "Tutors & classes" and, since 22 November 2026, in "From the same owner", which the footer links. Lumenary Prep, the academy's paid division, is not advertised anywhere on the site, since 1 December 2026: no page links to it or names it.

## Checking your changes

```bash
npm test          # every syllabus, lesson and exercise file, links, <Say> languages, safety, interface strings
npm run dev       # then open the lesson at http://localhost:3000/en/spanish/<slug>/, /en/english/<slug>/ or /es/ingles/<slug>/
```

See the README for setting up the two repositories. Interface strings (buttons, menus) are in `src/i18n/messages/<locale>.json`; corrections to the Arabic, Hindi, Swahili, Chinese, French, Portuguese, Bengali, Russian and Indonesian ones are very welcome too.

Code is licensed under Apache-2.0 and lesson content under CC BY-SA 4.0; by contributing you agree to publish your contribution under those licences. Be kind and precise: everyone is welcome, whatever their country, culture or belief.
