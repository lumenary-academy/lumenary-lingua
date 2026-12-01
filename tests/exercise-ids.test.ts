/**
 * Exercise ids are unique across the whole site. A learner's progress is stored by the bare exercise id
 * (@lumenary/core's progress store keeps `exercises[id]`), so two exercises sharing an id share one
 * record: solving one marks the other solved, in another lesson or another course. Each course after
 * the first three prefixes its ids (yy-, ij-, ag-, …) to keep it so.
 */
import { describe, expect, it } from "vitest";
import { dirs, exists, json } from "./helpers";

const ROOT = "content/lingua";

/**
 * The collisions already published, each with exactly the lessons that share it. Renaming either exercise
 * would lose the progress learners have stored under the id, so they stay; nothing may join them, and no
 * new collision may be added here.
 */
const KNOWN_COLLISIONS: Record<string, string[]> = {
  // Spanish, taught in English (2026-11-19): a text exercise in sounds-and-greetings and a choice
  // exercise in reported-speech, two different exercises.
  "see-you-tomorrow": ["spanish/reported-speech", "spanish/sounds-and-greetings"],
};

/** Every exercise id in Lingua, with the "<course>/<lesson>" of each exercise that has it. */
const places = new Map<string, string[]>();
for (const course of dirs(ROOT).filter((d) => exists(`${ROOT}/${d}/course.json`))) {
  for (const lesson of dirs(`${ROOT}/${course}/lessons`)) {
    const file = `${ROOT}/${course}/lessons/${lesson}/exercises.json`;
    if (!exists(file)) continue; // the course's own test reports it
    for (const { id } of json<{ exercises: { id: string }[] }>(file).exercises) places.set(id, [...(places.get(id) ?? []), `${course}/${lesson}`]);
  }
}
const shared = [...places].filter(([, at]) => at.length > 1).map(([id, at]) => [id, [...at].sort()] as const);
const courseOf = (place: string) => place.split("/")[0]!;

describe("exercise ids", () => {
  it("are read from every course", () => {
    expect(places.size).toBeGreaterThan(1000);
  });

  it("are never shared by two courses", () => {
    const across = shared.filter(([, at]) => new Set(at.map(courseOf)).size > 1);
    expect(Object.fromEntries(across), "an exercise id used in more than one course").toEqual({});
  });

  it("are never shared by two exercises at all, but for the known collisions, which nothing may join", () => {
    const unknown = shared.filter(([id, at]) => JSON.stringify(at) !== JSON.stringify(KNOWN_COLLISIONS[id] ? [...KNOWN_COLLISIONS[id]].sort() : null));
    expect(Object.fromEntries(unknown), "give the new exercise an id of its own").toEqual({});
  });

  it("lists only collisions that still exist", () => {
    for (const [id, at] of Object.entries(KNOWN_COLLISIONS)) expect(places.get(id)?.sort(), id).toEqual([...at].sort());
  });
});
