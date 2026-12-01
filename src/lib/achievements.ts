import {
  courseCompleted,
  courseExplored,
  coursesStarted,
  exercisesSolved,
  lessonCompleted,
  lessonsVisited,
  levelCompleted,
  type Achievement,
} from "@lumenary/core/achievements/engine";

/**
 * Lumenary Lingua's achievements: small milestones read from the learner's own progress, which is
 * optional and stays in their browser (`@lumenary/core/progress`). They count only learning: lessons
 * opened, exercises solved, levels and courses worked through. Nothing commercial, no streaks, no
 * rankings, no deadlines. "A course" is any one course. docs/achievements.md lists them.
 *
 * Ids are frozen: never rename or reuse one (they are stored in learners' browsers). Titles and
 * descriptions are `achievements.titles.<id>` and `achievements.descriptions.<id>` in
 * src/i18n/messages; group headings come from @lumenary/core.
 */
export const LEVELS = ["a1", "a2", "b1", "b2", "c1", "c2"] as const;

export const ACHIEVEMENTS: readonly Achievement[] = [
  { id: "first-lesson", group: "lessons", measure: lessonsVisited(1) },
  { id: "lessons-10", group: "lessons", measure: lessonsVisited(10) },
  { id: "lessons-25", group: "lessons", measure: lessonsVisited(25) },
  { id: "first-exercise", group: "exercises", measure: exercisesSolved(1) },
  { id: "exercises-10", group: "exercises", measure: exercisesSolved(10) },
  { id: "exercises-100", group: "exercises", measure: exercisesSolved(100) },
  { id: "exercises-250", group: "exercises", measure: exercisesSolved(250) },
  { id: "lesson-complete", group: "exercises", measure: lessonCompleted() },
  ...LEVELS.map((level): Achievement => ({ id: `level-${level}`, group: "levels", measure: levelCompleted(level) })),
  { id: "course-explored", group: "courses", measure: courseExplored() },
  { id: "course-complete", group: "courses", measure: courseCompleted() },
  { id: "courses-2", group: "courses", measure: coursesStarted(2) },
];

/** Where the catalogue is served (src/app/achievements.json/route.ts). */
export const CATALOGUE_URL = "/achievements.json";
