"use client";

import { isEnabled, load, replaceAll, type ProgressStore } from "@lumenary/core/progress";
import { withVocabAttempt, type VocabRecords } from "@/lib/vocab-round";

/**
 * Vocabulary practice in the learner's optional progress (@lumenary/core/progress): nothing is kept
 * unless they switched progress on at "My progress", and then only in this browser. Each word answered
 * is kept under `vocab`, beside the core's `lessons` and `exercises`, so it never counts as an exercise:
 * in Write under `vocab:<course>/<word>` (`vocabKey`), in Read under `vocab-read:<course>/<word>`
 * (`readKey`). Downloading, importing and deleting progress include it; the vocabulary achievements
 * (src/lib/achievements.ts) read it.
 */
export type StoreWithVocab = ProgressStore & { vocab?: VocabRecords };

/** The learner's word records, or none while progress is off. */
export function loadVocab(): VocabRecords {
  if (!isEnabled()) return {};
  return (load() as StoreWithVocab).vocab ?? {};
}

/** Records one checked answer (Write's key or Read's), with the level practised; does nothing while progress is off. */
export function recordWord(key: string, right: boolean, level?: string) {
  if (!isEnabled()) return;
  const store = load() as StoreWithVocab;
  const next: StoreWithVocab = { ...store, vocab: withVocabAttempt(store.vocab, key, right, new Date().toISOString(), level) };
  replaceAll(next);
}
