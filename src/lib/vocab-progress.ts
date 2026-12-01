"use client";

import { isEnabled, load, replaceAll, type ProgressStore } from "@lumenary/core/progress";
import { withVocabAttempt, type VocabRecords } from "@/lib/vocab-round";

/**
 * Vocabulary practice in the learner's optional progress (@lumenary/core/progress): nothing is kept
 * unless they switched progress on at "My progress", and then only in this browser. Each word written
 * in Write is kept under `vocab` (its key `vocab:<course>/<word>`, see `vocabKey`), beside the core's
 * `lessons` and `exercises`, so it never counts as an exercise. Downloading, importing and deleting
 * progress include it.
 */
export type StoreWithVocab = ProgressStore & { vocab?: VocabRecords };

/** The learner's word records, or none while progress is off. */
export function loadVocab(): VocabRecords {
  if (!isEnabled()) return {};
  return (load() as StoreWithVocab).vocab ?? {};
}

/** Records one checked Write answer; does nothing while progress is off. */
export function recordWrite(key: string, right: boolean) {
  if (!isEnabled()) return;
  const store = load() as StoreWithVocab;
  const next: StoreWithVocab = { ...store, vocab: withVocabAttempt(store.vocab, key, right, new Date().toISOString()) };
  replaceAll(next);
}
