"use client";

import { AchievementList, AchievementNotice, ProgressSettings, factsOf, type AchievementCatalogue } from "@lumenary/core/achievements";
import { useI18n } from "@lumenary/core/i18n/client";
import { useProgress } from "@lumenary/core/progress";
import { ACHIEVEMENTS, CATALOGUE_URL } from "@/lib/achievements";
import type { StoreWithVocab } from "@/lib/vocab-progress";
import { VOCAB_PREFIX } from "@/lib/vocab-round";

/** The unlock notice, once in the layout. */
export function LinguaAchievementNotice({ href }: { href: string }) {
  return <AchievementNotice defs={ACHIEVEMENTS} catalogue={CATALOGUE_URL} href={href} />;
}

/** The progress page: the switch, each course's lessons and exercises, and the achievements. */
export function LinguaProgress({ catalogue, courses }: { catalogue: AchievementCatalogue; courses: { key: string; title: string; lang: string; href: string }[] }) {
  const { t, n } = useI18n();
  const { enabled, store } = useProgress();
  const facts = factsOf(store, catalogue);
  // Words written correctly in each course's vocabulary practice (src/lib/vocab-progress.ts).
  const written = new Map<string, number>();
  for (const [key, rec] of Object.entries((store as StoreWithVocab).vocab ?? {})) {
    if (!key.startsWith(VOCAB_PREFIX) || !(rec?.right > 0)) continue;
    const course = key.slice(VOCAB_PREFIX.length).split("/")[0]!;
    written.set(course, (written.get(course) ?? 0) + 1);
  }
  return (
    <div className="space-y-10">
      <ProgressSettings />
      {enabled && (
        <section aria-labelledby="progress-courses" className="space-y-4">
          <h2 id="progress-courses" className="text-2xl font-semibold text-ink">
            {t("nav.courses")}
          </h2>
          <ul className="grid gap-4 sm:grid-cols-2">
            {courses.map((c) => {
              const f = facts.courses.find((x) => x.key === c.key);
              if (!f) return null;
              return (
                <li key={c.key} className="card p-5">
                  <a href={c.href} lang={c.lang} className="link font-display text-lg font-semibold">
                    {c.title}
                  </a>
                  <dl className="mt-3 grid grid-cols-2 gap-3">
                    {(
                      [
                        ["lessons", t("progress.lessonsVisited"), f.lessons],
                        ["exercises", t("progress.exercisesSolved"), f.exercises],
                      ] as const
                    ).map(([key, label, { have, need }]) => (
                      <div key={key}>
                        <dt className="text-sm text-muted">{label}</dt>
                        <dd className="mt-1 font-display text-2xl font-semibold text-ink">
                          {n(have)} / {n(need)}
                        </dd>
                      </div>
                    ))}
                    {(written.get(c.key) ?? 0) > 0 && (
                      <div>
                        <dt className="text-sm text-muted">{t("vocab.progressWords")}</dt>
                        <dd className="mt-1 font-display text-2xl font-semibold text-ink">{n(written.get(c.key)!)}</dd>
                      </div>
                    )}
                  </dl>
                </li>
              );
            })}
          </ul>
        </section>
      )}
      <AchievementList defs={ACHIEVEMENTS} catalogue={catalogue} />
    </div>
  );
}
