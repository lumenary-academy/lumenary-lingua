# Achievements

Lumenary Lingua's achievements are small milestones read from the learner's own progress. They count only learning: lessons opened, exercises solved, levels and courses worked through. There is nothing commercial in them (no tutors, classes, paid courses, purchases, sign-ups, sharing or inviting), and nothing that pressures: no streaks, no rankings, no deadlines, nothing to lose.

They are part of progress tracking, which is off by default. A learner switches it on at `/<locale>/progress/` ("My progress" in the header); everything then stays in their browser (`localStorage`), and nothing is sent anywhere. Switching it off, or deleting saved progress, deletes the achievements too. The apps for iOS and Android carry the same pages, so they work there too, offline.

The engine, the list, the unlock notice and the switch come from [@lumenary/core](https://github.com/lumenary-academy/lumenary-core) (`@lumenary/core/achievements`; its `docs/achievements.md` describes how they work). This site adds:

- `src/lib/achievements.ts`: the list below. Ids are frozen: never rename or reuse one, because learners' browsers store them. `tests/achievements.test.ts` pins the list, checks every title and description exists in every locale, and checks the wording against a list of commercial and competitive words.
- `src/app/achievements.json/route.ts`: the catalogue (each course's levels and lessons, and how many exercises each lesson has), written to `/achievements.json` by the static export.
- `src/app/[locale]/progress/page.tsx` and `src/components/Achievements.tsx`: the progress page (the switch, lessons opened and exercises solved in each course, the achievements) and the notice in the layout.

## What is recorded

- **Lessons opened**: a course's lesson page records `"<course>/<slug>"` (`spanish/sounds-and-greetings`) when it opens.
- **Exercises solved**: each exercise, by id, with the lessons it was solved in. An exercise counts towards a lesson, level or course only where it was solved there.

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

The titles and descriptions are `achievements.titles.<id>` and `achievements.descriptions.<id>` in `src/i18n/messages/<locale>.json`. Their non-English versions are unreviewed machine drafts, like the rest of the interface (see the README).
