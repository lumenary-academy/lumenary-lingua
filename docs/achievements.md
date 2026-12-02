# Achievements

Lumenary Lingua's achievements are small milestones read from the learner's own progress. They count only learning: lessons opened, exercises solved, words practised, levels and courses worked through. There is nothing commercial in them (no tutors, classes, paid courses, purchases, sign-ups, sharing or inviting), and nothing that pressures: no streaks, no rankings, no deadlines, nothing to lose.

They are part of progress tracking, which is off by default. A learner switches it on at `/<locale>/progress/` ("My progress" in the header); everything then stays in their browser (`localStorage`), and nothing is sent anywhere. Switching it off, or deleting saved progress, deletes the achievements too. The apps for iOS and Android carry the same pages, so they work there too, offline.

The engine, the list, the unlock notice and the switch come from [@lumenary/core](https://github.com/lumenary-academy/lumenary-core) (`@lumenary/core/achievements`; its `docs/achievements.md` describes how they work). This site adds:

- `src/lib/achievements.ts`: the list below. Ids are frozen: never rename or reuse one, because learners' browsers store them. `tests/achievements.test.ts` pins the list, checks every title and description exists in every locale, and checks the wording against a list of commercial and competitive words.
- `src/app/achievements.json/route.ts` (`src/lib/catalogue.ts`): the catalogue (each course's levels and lessons, and how many exercises each lesson has; and, as the site's own data, how many words each course and each level has), written to `/achievements.json` by the static export.
- `src/app/[locale]/progress/page.tsx` and `src/components/Achievements.tsx`: the progress page (the switch, lessons opened and exercises solved in each course, the achievements) and the notice in the layout.

## What is recorded

- **Lessons opened**: a course's lesson page records `"<course>/<slug>"` (`spanish/sounds-and-greetings`) when it opens.
- **Exercises solved**: each exercise, by id, with the lessons it was solved in. An exercise counts towards a lesson, level or course only where it was solved there.
- **Words practised**: in the vocabulary practice, each word answered, under `vocab` in the same store (see the README's "Vocabulary practice"): in Write keyed `vocab:<course>/<word>`, in Read `vocab-read:<course>/<word>`, with right answers, tries, and `in`, the word's level. Names and places are kept in the same map under `place:` and `name:` (`vocab:<course>/place:Alemania`) and count for no achievement.

### How the words are counted

The "Words" achievements read those records through @lumenary/core's `custom` measure (`src/lib/achievements.ts`):

- **A word is a course's word**: its key is the course and the word. The same word in two courses (English taught in English and English taught in French both teach "hello") counts once in each, so twice in the totals.
- **Written correctly** means right at least once in Write, whatever came before or after: a word missed and then written right counts; a word only ever missed does not.
- **`words-read-100`** counts Read's records alone, words whose meaning was chosen right at least once. Read and Write never count for each other.
- **A level** (`vocab-level`) counts the words of that level written right, in a set or in a lesson's round, against all the level's words. **A course** (`vocab-course`) counts every word of the course written right, against all its words, from A1 to C2: 460 to 20,576, depending on the course. A word is in one level only (see the README's "One list per course"). Both totals come from the committed counts in `content/vocabulary/` (`vocabTotals` in `src/lib/vocab.ts`), served in `/achievements.json`, so they are right before a learner opens a level. Names and places are not in them.
- **Records from before the lesson words and the core words became one list** (2 December 2026) still count, unchanged. Each key is the same. Their `in` names a lesson's level, or `core-<band>`; `core-a1` counts for A1, and a word whose level moved counts for the level it has now (`moved` in the catalogue; `levelOfRecord`). Achievements already unlocked stay unlocked. Words written on 1 December 2026 before levels were recorded count towards the word totals and the whole course, but not towards a level.
- **`vocab-courses-2`** counts courses with any word answered, in Read or Write, right or not.

"A course" below is any one course: the progress shown for "Level A1 practised" is the course nearest to it.

## The list

| Group | Id | Title | To unlock |
| --- | --- | --- | --- |
| Lessons | `first-lesson` | First lesson | Open your first lesson. |
| Lessons | `lessons-10` | Ten lessons | Open ten lessons. |
| Lessons | `lessons-25` | Twenty-five lessons | Open twenty-five lessons. |
| Exercises | `first-exercise` | First answer | Solve your first exercise. |
| Exercises | `exercises-10` | Ten answers | Solve ten exercises. |
| Exercises | `exercises-100` | A hundred answers | Solve a hundred exercises. |
| Exercises | `exercises-250` | Two hundred and fifty answers | Solve two hundred and fifty exercises. |
| Exercises | `lesson-complete` | A whole lesson | Solve every exercise in one lesson. |
| Levels | `level-a1` | Level A1 practised | Solve every exercise in level A1 of a course. |
| Levels | `level-a2` | Level A2 practised | Solve every exercise in level A2 of a course. |
| Levels | `level-b1` | Level B1 practised | Solve every exercise in level B1 of a course. |
| Levels | `level-b2` | Level B2 practised | Solve every exercise in level B2 of a course. |
| Levels | `level-c1` | Level C1 practised | Solve every exercise in level C1 of a course. |
| Levels | `level-c2` | Level C2 practised | Solve every exercise in level C2 of a course. |
| Courses | `course-explored` | The whole course | Open every lesson of a course. |
| Courses | `course-complete` | A course from start to finish | Solve every exercise in a course, from A1 to C2. |
| Courses | `courses-2` | A second course | Open a lesson in two different courses. |
| Words | `first-word` | First word | Write your first word correctly. |
| Words | `words-50` | Fifty words | Write fifty different words correctly. |
| Words | `words-250` | Two hundred and fifty words | Write two hundred and fifty different words correctly. |
| Words | `words-1000` | A thousand words | Write a thousand different words correctly. |
| Words | `words-read-100` | A hundred meanings | In Read, choose the right meaning for a hundred different words. |
| Words | `vocab-level` | Every word of a level | Write every word of one level of a course correctly. |
| Words | `vocab-course` | Every word of a course | Write every word of a course correctly, from A1 to C2. |
| Words | `vocab-courses-2` | Words in two courses | Practise words in two different courses. |

The titles and descriptions are `achievements.titles.<id>` and `achievements.descriptions.<id>` in `src/i18n/messages/<locale>.json`, and the heading "Words" is Lingua's own `achievements.groups.words` (the other headings are @lumenary/core's). Their non-English versions are unreviewed machine drafts, like the rest of the interface (see the README).
