"use client";

import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { BookOpen, Check, PenLine, RotateCcw, Sparkles, X } from "lucide-react";
import { checkText } from "@lumenary/core/exercises";
import { useI18n } from "@lumenary/core/i18n/client";
import { Say } from "@lumenary/core/lesson/client";
import { loadVocab, recordWord } from "@/lib/vocab-progress";
import { PACKS_MANIFEST, PackError, anonymousFetch, downloadPack, idbStore, inApp, packSize, packState, readPackFile, removePack, type Pack, type PackState, type PackStore } from "@/lib/word-packs";
import { meaningKey, pickRound, readChoices, readKey, requeue, vocabKey, writeAnswers, type LevelWord, type Mode, type VocabLevelFile } from "@/lib/vocab-round";

export interface VocabLevelInfo {
  id: string;
  short: string;
  title: string;
  count: number;
}
export interface VocabLessonInfo {
  slug: string;
  title: string;
  level: string;
  count: number;
}

/** A level of core words (src/lib/core-words.ts): its sets of 100, and how much of everyday text it covers. */
export interface CoreLevelInfo {
  id: string;
  short: string;
  title: string;
  count: number;
  /** "{n} words. With the levels before it: about {pct} of everyday text.", formatted on the server. */
  note: string;
  sets: { n: number; count: number; first: string; last: string }[];
}
/** Names and places (src/lib/names-places.ts): two lists, each in sets of 100. */
export interface NamesPlacesInfo {
  lists: { id: "places" | "names"; title: string; note: string; count: number; sets: { n: number; count: number; first: string; last: string }[] }[];
  /** How much of everyday text core words cover with and without these names and places, formatted on the server. */
  coverage?: string;
  tables: Record<string, React.ReactNode>;
}
export interface CoreInfo {
  levels: CoreLevelInfo[];
  /** What C2 means for this language, formatted on the server; none when C2 does not ship. */
  c2?: string;
  /** Levels not shipped (too few meanings in the teaching language), formatted on the server. */
  notShipped?: string;
  /** Each level's sets as a table, with a link to each set's word list: the core words without JavaScript. */
  tables: Record<string, React.ReactNode>;
}

interface Scope {
  level: string;
  /** A lesson's own round; otherwise the whole level. */
  lesson?: string;
  /** A set of core words: the file to load (its words are the round's, and Read's other meanings). */
  file?: string;
  /** The heading to focus when the round ends. */
  focus: string;
  /** Read only (people's names: there is nothing to write from "a woman's name"). */
  readOnly?: boolean;
  title: string;
}

/** The apps' downloaded word packs (src/lib/word-packs.ts), opened on first use. */
let packStore: PackStore | null = null;
const packs = () => (packStore ??= idbStore());

/**
 * Each level's words (or a set of core words), loaded once per visit, one file at a time. In the apps, a
 * set of core words comes from its downloaded pack, not from the app (which no longer carries them).
 */
const loaded = new Map<string, Promise<VocabLevelFile>>();
function loadLevel(course: string, level: string, file?: string): Promise<VocabLevelFile> {
  const url = file ?? `/vocabulary/${course}/${level}.json`;
  let p = loaded.get(url);
  if (!p) {
    p =
      file && inApp()
        ? readPackFile(file, packs()).then((text) => {
            if (text === undefined) throw new Error("not downloaded");
            return JSON.parse(text) as VocabLevelFile;
          })
        : fetch(url).then((r) => {
            if (!r.ok) throw new Error(String(r.status));
            return r.json() as Promise<VocabLevelFile>;
          });
    p.catch(() => loaded.delete(url));
    loaded.set(url, p);
  }
  return p;
}

/**
 * The vocabulary page's practice: a Read and a Write button for each level (and, with ?lesson=<slug>, for
 * one lesson), and the round they start. The level list and its word tables are rendered on the server,
 * so without JavaScript the page is a plain list of words; the buttons appear once the page runs.
 */
export function VocabPractice({
  course,
  learn,
  learnName,
  levels,
  lessons,
  tables,
  core,
  np,
}: {
  course: string;
  learn: string;
  /** The language learned, named in the page's language ("Spanish", "inglés"). */
  learnName: string;
  levels: VocabLevelInfo[];
  lessons: VocabLessonInfo[];
  /** Each level's word list, a table rendered on the server. */
  tables: Record<string, React.ReactNode>;
  /** The course's core words, when it has some. */
  core?: CoreInfo;
  /** The course's names and places, when it has some. */
  np?: NamesPlacesInfo;
}) {
  const { t, n } = useI18n();
  const n2 = n;
  const [ready, setReady] = useState(false);
  const [lesson, setLesson] = useState<VocabLessonInfo | null>(null);
  const [round, setRound] = useState<{ scope: Scope; mode: Mode; key: number } | null>(null);
  // the set chosen at each level of core words
  const [sets, setSets] = useState<Record<string, number>>({});
  // in the apps: the word packs the app knows (its bundled /vocabulary/packs.json), by "<course>/<level>"
  const [app, setApp] = useState(false);
  const [packList, setPackList] = useState<Record<string, Pack>>({});
  const [packStates, setPackStates] = useState<Record<string, PackState>>({});
  // Words missed during this visit come back sooner, in this round and the next.
  const missed = useRef(new Set<string>());
  const panel = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!inApp() || (!core?.levels.length && !np?.lists.length)) return;
    setApp(true);
    fetch(PACKS_MANIFEST)
      .then((r) => r.json() as Promise<{ packs: Pack[] }>)
      .then((m) => setPackList(Object.fromEntries(m.packs.filter((p) => p.course === course).map((p) => [p.level, p]))))
      .catch(() => {});
  }, [course, core, np]);

  useEffect(() => {
    setReady(true);
    const slug = new URLSearchParams(window.location.search).get("lesson");
    const found = lessons.find((l) => l.slug === slug && l.count >= 4);
    if (found) setLesson(found);
  }, [lessons]);

  const start = (scope: Scope, mode: Mode) => {
    setRound({ scope, mode, key: Date.now() });
    requestAnimationFrame(() => panel.current?.scrollIntoView({ block: "start" }));
  };

  const buttons = (scope: Scope, count: number) =>
    ready &&
    (count >= 4 ? (
      <div className="mt-4 flex flex-wrap gap-2">
        <button type="button" className="btn btn-primary btn-sm" onClick={() => start(scope, "read")} aria-describedby={`${scope.focus}-read-help`}>
          <BookOpen size={14} aria-hidden="true" /> {t("vocab.read")}
        </button>
        {!scope.readOnly && (
          <button type="button" className="btn btn-primary btn-sm" onClick={() => start(scope, "write")} aria-describedby={`${scope.focus}-write-help`}>
            <PenLine size={14} aria-hidden="true" /> {t("vocab.write")}
          </button>
        )}
        <span id={`${scope.focus}-read-help`} className="sr-only">
          {t("vocab.readHelp")}
        </span>
        <span id={`${scope.focus}-write-help`} className="sr-only">
          {t("vocab.writeHelp")}
        </span>
      </div>
    ) : (
      <p className="mt-4 text-sm text-muted">{t("vocab.tooFew")}</p>
    ));

  return (
    <div className="space-y-8">
      {ready && (
        <ul className="grid gap-2 text-sm text-ink-2 sm:grid-cols-2">
          <li className="flex gap-2">
            <BookOpen size={16} className="mt-0.5 shrink-0 text-muted" aria-hidden="true" />
            <span>
              <strong className="text-ink">{t("vocab.read")}</strong>: {t("vocab.readHelp")}
            </span>
          </li>
          <li className="flex gap-2">
            <PenLine size={16} className="mt-0.5 shrink-0 text-muted" aria-hidden="true" />
            <span>
              <strong className="text-ink">{t("vocab.write")}</strong>: {t("vocab.writeHelp")}
            </span>
          </li>
        </ul>
      )}
      <div ref={panel} className="scroll-mt-24">
        {round && (
          <Round
            key={round.key}
            course={course}
            learn={learn}
            learnName={learnName}
            scope={round.scope}
            mode={round.mode}
            missed={missed.current}
            onAgain={() => start(round.scope, round.mode)}
            onExit={() => {
              const id = round.scope.focus;
              setRound(null);
              requestAnimationFrame(() => document.getElementById(id)?.focus());
            }}
          />
        )}
      </div>
      {lesson && (
        <section className="card p-5" aria-labelledby="vocab-lesson">
          <h2 id="vocab-lesson" tabIndex={-1} className="text-xl font-semibold text-ink outline-none">
            {t("vocab.lessonRound", { title: lesson.title })}
          </h2>
          <p className="mt-1 text-sm text-muted">{t("vocab.words", { n: n(lesson.count) })}</p>
          {buttons({ level: lesson.level, lesson: lesson.slug, focus: "vocab-lesson", title: t("vocab.lessonRound", { title: lesson.title }) }, lesson.count)}
        </section>
      )}
      <ol className="space-y-6">
        {levels.map((l) => (
          <li key={l.id}>
            <section id={l.id} className="card scroll-mt-24 p-5" aria-labelledby={`vocab-${l.id}`}>
              <p className="eyebrow">{l.short}</p>
              <h2 id={`vocab-${l.id}`} tabIndex={-1} className="mt-1 text-2xl font-semibold text-ink outline-none">
                {l.title}
              </h2>
              <p className="mt-1 text-sm text-muted">{t("vocab.words", { n: n(l.count) })}</p>
              {buttons({ level: l.id, focus: `vocab-${l.id}`, title: t("vocab.levelRound", { level: l.short }) }, l.count)}
              {tables[l.id]}
            </section>
          </li>
        ))}
      </ol>
      {core && core.levels.length > 0 && (
        <section aria-labelledby="core-words" className="space-y-6 border-t border-line pt-10">
          <div>
            <h2 id="core-words" className="text-3xl font-semibold text-ink">
              {t("vocab.core.title")}
            </h2>
            <p className="mt-2 max-w-2xl text-ink-2">{t("vocab.core.lead", { language: learnName })}</p>
            {core.c2 && <p className="mt-2 max-w-2xl font-semibold text-ink">{core.c2}</p>}
            {core.notShipped && <p className="mt-2 max-w-2xl text-ink-2">{core.notShipped}</p>}
            <p className="mt-2 max-w-2xl text-sm text-ink-2">{t("vocab.core.credit")}</p>
          </div>
          <ol className="space-y-6">
            {core.levels.map((l) => {
              const n = sets[l.id] ?? 1;
              const set = l.sets.find((x) => x.n === n) ?? l.sets[0]!;
              const file = `/vocabulary/${course}/core/${l.id}-${String(set.n).padStart(3, "0")}.json`;
              return (
                <li key={l.id}>
                  <section id={`core-${l.id}`} className="card scroll-mt-24 p-5" aria-labelledby={`core-${l.id}-title`}>
                    <p className="eyebrow">{l.short}</p>
                    <h3 id={`core-${l.id}-title`} tabIndex={-1} className="mt-1 text-2xl font-semibold text-ink outline-none">
                      {t("vocab.core.title")} · {l.title}
                    </h3>
                    <p className="mt-1 text-sm text-muted">{l.note}</p>
                    {ready && app && packList[l.id] && <PackControls pack={packList[l.id]!} onChange={(state) => setPackStates((prev) => ({ ...prev, [l.id]: state }))} />}
                    {ready && (!app || packStates[l.id] === "ready") && (
                      <div className="mt-4">
                        <label className="block text-sm font-semibold text-ink-2" htmlFor={`core-${l.id}-set`}>
                          {t("vocab.core.set")}
                        </label>
                        <select id={`core-${l.id}-set`} className="input mt-1 w-full max-w-md" value={set.n} onChange={(e) => setSets({ ...sets, [l.id]: Number(e.target.value) })}>
                          {l.sets.map((x) => (
                            <option key={x.n} value={x.n}>
                              {t("vocab.core.setOption", { n: String(x.n), first: x.first, last: x.last })}
                            </option>
                          ))}
                        </select>
                        {buttons({ level: l.id, file, focus: `core-${l.id}-title`, title: t("vocab.core.round", { level: l.short, n: String(set.n) }) }, set.count)}
                      </div>
                    )}
                    {!app && core.tables[l.id]}
                  </section>
                </li>
              );
            })}
          </ol>
        </section>
      )}
      {np && np.lists.length > 0 && (
        <section aria-labelledby="names-places" className="space-y-6 border-t border-line pt-10">
          <div>
            <h2 id="names-places" className="text-3xl font-semibold text-ink">
              {t("vocab.np.title")}
            </h2>
            <p className="mt-2 max-w-2xl text-ink-2">{t("vocab.np.lead", { language: learnName })}</p>
            {np.coverage && <p className="mt-2 max-w-2xl text-ink-2">{np.coverage}</p>}
            <p className="mt-2 max-w-2xl text-sm text-ink-2">{t("vocab.np.credit")}</p>
          </div>
          <ol className="space-y-6">
            {np.lists.map((l) => {
              const n = sets[l.id] ?? 1;
              const set = l.sets.find((x) => x.n === n) ?? l.sets[0]!;
              const file = `/vocabulary/${course}/names-places/${l.id}-${String(set.n).padStart(3, "0")}.json`;
              return (
                <li key={l.id}>
                  <section id={`np-${l.id}`} className="card scroll-mt-24 p-5" aria-labelledby={`np-${l.id}-title`}>
                    <h3 id={`np-${l.id}-title`} tabIndex={-1} className="text-2xl font-semibold text-ink outline-none">
                      {l.title}
                    </h3>
                    <p className="mt-1 text-sm text-muted">
                      {t("vocab.words", { n: n2(l.count) })}. {l.note}
                    </p>
                    {ready && app && packList[l.id] && <PackControls pack={packList[l.id]!} onChange={(state) => setPackStates((prev) => ({ ...prev, [l.id]: state }))} />}
                    {ready && (!app || packStates[l.id] === "ready") && (
                      <div className="mt-4">
                        <label className="block text-sm font-semibold text-ink-2" htmlFor={`np-${l.id}-set`}>
                          {t("vocab.core.set")}
                        </label>
                        <select id={`np-${l.id}-set`} className="input mt-1 w-full max-w-md" value={set.n} onChange={(e) => setSets({ ...sets, [l.id]: Number(e.target.value) })}>
                          {l.sets.map((x) => (
                            <option key={x.n} value={x.n}>
                              {t("vocab.core.setOption", { n: String(x.n), first: x.first, last: x.last })}
                            </option>
                          ))}
                        </select>
                        {buttons({ level: l.id, file, focus: `np-${l.id}-title`, readOnly: l.id === "names", title: `${l.title} · ${t("vocab.np.set", { n: String(set.n) })}` }, set.count)}
                      </div>
                    )}
                    {!app && np.tables[l.id]}
                  </section>
                </li>
              );
            })}
          </ol>
        </section>
      )}
    </div>
  );
}

/**
 * In the apps: one level's word pack, with its size, and Download, Downloaded ✓, Update and Remove. The
 * level's practice appears once the pack is on the device.
 */
function PackControls({ pack, onChange }: { pack: Pack; onChange: (state: PackState) => void }) {
  const { t, locale } = useI18n();
  const [state, setState] = useState<PackState | null>(null);
  const [busy, setBusy] = useState<{ done: number; total: number } | null>(null);
  const [error, setError] = useState<"failed" | "changed" | null>(null);
  const report = useRef(onChange);
  report.current = onChange;
  const show = useCallback((s: PackState) => {
    setState(s);
    report.current(s);
  }, []);
  useEffect(() => {
    packState(pack, packs())
      .then(show)
      .catch(() => show("none"));
  }, [pack, show]);
  const size = packSize(pack.bytes, locale);
  const download = async () => {
    setError(null);
    setBusy({ done: 0, total: pack.files.length });
    try {
      await downloadPack(pack, { fetchText: anonymousFetch, store: packs(), onProgress: (done, total) => setBusy({ done, total }) });
      show("ready");
    } catch (e) {
      setError(e instanceof PackError && e.reason === "changed" ? "changed" : "failed");
    } finally {
      setBusy(null);
    }
  };
  const remove = async () => {
    await removePack(pack, packs()).catch(() => {});
    show("none");
  };
  if (state === null) return null;
  return (
    <div className="mt-4 space-y-2" aria-live="polite">
      {state !== "ready" && <p className="text-sm text-ink-2">{t(state === "outdated" ? "vocab.core.pack.outdated" : "vocab.core.pack.note")}</p>}
      <div className="flex flex-wrap items-center gap-2">
        {busy ? (
          <p className="text-sm text-muted" role="status">
            {t("vocab.core.pack.downloading", { done: String(busy.done), total: String(busy.total) })}
          </p>
        ) : state === "ready" ? (
          <>
            <span className="text-sm font-semibold text-good">{t("vocab.core.pack.downloaded")}</span>
            <span className="text-sm text-muted">{size}</span>
            <button type="button" className="btn btn-ghost btn-sm" onClick={remove}>
              {t("vocab.core.pack.remove")}
            </button>
          </>
        ) : (
          <button type="button" className="btn btn-primary btn-sm" onClick={download}>
            {t(state === "outdated" ? "vocab.core.pack.update" : "vocab.core.pack.download", { size })}
          </button>
        )}
      </div>
      {error && (
        <p className="text-sm text-warn" role="alert">
          {t(`vocab.core.pack.${error}`)}
        </p>
      )}
    </div>
  );
}

type Verdict = { ok: true } | { ok: false; accents?: boolean };

/** One round: up to ten words, read or written, a missed word coming back once a few words later. */
function Round({
  course,
  learn,
  learnName,
  scope,
  mode,
  missed,
  onAgain,
  onExit,
}: {
  course: string;
  learn: string;
  learnName: string;
  scope: Scope;
  mode: Mode;
  missed: Set<string>;
  onAgain: () => void;
  onExit: () => void;
}) {
  const { t, n, locale } = useI18n();
  const id = useId();
  const [pool, setPool] = useState<LevelWord[] | null>(null);
  // the whole level, which Read's other meanings come from even in a lesson's round
  const [level, setLevel] = useState<LevelWord[]>([]);
  const [failed, setFailed] = useState(false);
  const [queue, setQueue] = useState<LevelWord[]>([]);
  const [at, setAt] = useState(0);
  const [verdict, setVerdict] = useState<Verdict | null>(null);
  const [answered, setAnswered] = useState(false);
  const [picked, setPicked] = useState<string | null>(null);
  const [typed, setTyped] = useState("");
  // first tries, by word, for the score; the words that came back already
  const [first, setFirst] = useState<Map<LevelWord, boolean>>(new Map());
  const [again, setAgain] = useState<Set<LevelWord>>(new Set());
  const heading = useRef<HTMLHeadingElement>(null);
  const prompt = useRef<HTMLParagraphElement>(null);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    loadLevel(course, scope.level, scope.file)
      .then((file) => {
        const words = scope.lesson ? file.words.filter((w) => w.s.includes(scope.lesson!)) : file.words;
        setPool(words);
        setLevel(file.words);
        setQueue(pickRound(words, { mode, course, missed, records: loadVocab() }));
      })
      .catch(() => setFailed(true));
  }, [course, scope, mode, missed]);

  const word = queue[at];
  const done = pool !== null && at >= queue.length;
  const choices = useMemo(() => (word && mode === "read" ? readChoices(word, level) : []), [word, level, mode]);

  // Each new word, and the summary, take the focus, so a screen reader reads them: in Write, the answer
  // box, which the meaning describes.
  useEffect(() => {
    if (done) heading.current?.focus();
    else if (word) (mode === "write" ? input.current : prompt.current)?.focus();
  }, [word, at, done, mode]);

  const regionName = useCallback(
    (code: string) => {
      try {
        return new Intl.DisplayNames([locale], { type: "region" }).of(code) ?? code;
      } catch {
        return code;
      }
    },
    [locale],
  );

  if (failed)
    return (
      <div className="card space-y-3 p-5" role="alert">
        <p>{t("vocab.error")}</p>
        <button type="button" className="btn btn-ghost btn-sm" onClick={onExit}>
          {t("vocab.back")}
        </button>
      </div>
    );
  if (!pool)
    return (
      <p className="card p-5 text-muted" role="status">
        {t("common.loading")}
      </p>
    );

  const title = `${mode === "read" ? t("vocab.read") : t("vocab.write")} · ${scope.title}`;

  if (done) {
    const total = first.size;
    const right = [...first.values()].filter(Boolean).length;
    const toReview = [...first].filter(([, ok]) => !ok).map(([w]) => w);
    return (
      <section className="card space-y-4 p-5" aria-labelledby={`${id}-done`}>
        <p className="eyebrow">{title}</p>
        <h2 id={`${id}-done`} ref={heading} tabIndex={-1} className="text-2xl font-semibold text-ink outline-none">
          {t("vocab.done", { right: n(right), total: n(total) })}
        </h2>
        {toReview.length > 0 && (
          <div>
            <h3 className="font-semibold text-ink">{t("vocab.missed")}</h3>
            <ul className="mt-2 space-y-1">
              {toReview.map((w) => (
                <li key={`${w.w}|${w.m}`}>
                  <WordText word={w} regionName={regionName} /> — {w.m}
                </li>
              ))}
            </ul>
          </div>
        )}
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn btn-primary btn-sm" onClick={onAgain}>
            <RotateCcw size={14} aria-hidden="true" /> {t("vocab.again")}
          </button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onExit}>
            {t("vocab.back")}
          </button>
        </div>
      </section>
    );
  }
  if (!word) return null;

  const key = vocabKey(course, word.k ?? word.w);
  const finish = (ok: boolean) => {
    setVerdict(ok ? { ok: true } : { ok: false });
    setAnswered(true);
    if (!first.has(word)) setFirst(new Map(first).set(word, ok));
    if (ok) missed.delete(key);
    else {
      missed.add(key);
      setQueue(requeue(queue, at, word, again));
      setAgain(new Set(again).add(word));
    }
    // A core word is the course's word (one key with the lessons'), but its practice counts for no lesson level.
    recordWord(mode === "write" ? key : readKey(course, word.k ?? word.w), ok, scope.file ? `core-${scope.level}` : scope.level);
  };
  const next = () => {
    setAt(at + 1);
    setVerdict(null);
    setAnswered(false);
    setPicked(null);
    setTyped("");
  };
  const check = () => {
    if (answered) return next();
    if (mode === "read") {
      if (picked === null) return;
      finish(meaningKey(picked) === meaningKey(word.m));
    } else {
      if (!typed.trim()) return;
      const v = checkText(typed, writeAnswers(word));
      if (v === "accents") setVerdict({ ok: false, accents: true });
      else finish(v === "right");
    }
  };
  // The kind "not yet" line, with the answer where the translation puts it.
  const [wrongBefore, wrongAfter = ""] = t("vocab.wrong", { answer: "\u0000" }).split("\u0000");
  // The answer as shown after a miss: the word, and in Write every other word with the same meaning (a region's form).
  const alike = mode === "write" ? level.filter((x) => x !== word && meaningKey(x.m) === meaningKey(word.m) && x.w !== word.w) : [];

  return (
    <section className="card space-y-5 p-5" aria-labelledby={`${id}-title`}>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id={`${id}-title`} className="text-lg font-semibold text-ink">
          {title}
        </h2>
        <p className="text-sm text-muted">{t("vocab.counter", { n: n(at + 1), total: n(queue.length) })}</p>
      </div>
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          check();
        }}
      >
        {mode === "read" ? (
          <>
            <p ref={prompt} tabIndex={-1} className="outline-none">
              <span className="block text-sm text-muted">{t("vocab.readPrompt")}</span>
              <span className="mt-1 block text-3xl font-semibold text-ink" dir="auto">
                <Say lang={word.l}>{word.w}</Say>
              </span>
              {(word.r || word.ro) && (
                <span className="mt-1 block text-ink-2" dir="auto">
                  {word.r && <span lang={learn}>{word.r}</span>} {word.ro && <span className="italic">{word.ro}</span>}
                </span>
              )}
              {word.g && <span className="chip mt-2">{regionName(word.g)}</span>}
            </p>
            <fieldset>
              <legend className="sr-only">{t("vocab.readPrompt")}</legend>
              <div className="grid gap-2">
                {choices.map((c) => {
                  const right = answered && meaningKey(c) === meaningKey(word.m);
                  const wrong = answered && picked === c && !right;
                  return (
                    <label
                      key={c}
                      className={`flex cursor-pointer items-start gap-3 rounded-xl border-[1.5px] px-4 py-3 ${right ? "border-good bg-good-soft" : wrong ? "border-warn bg-warn-soft" : picked === c ? "border-sky" : "border-line-2"}`}
                    >
                      <input type="radio" name={`${id}-choice`} className="mt-1 accent-[var(--sky)]" checked={picked === c} disabled={answered} onChange={() => setPicked(c)} />
                      <span className="flex-1">{c}</span>
                      {right && <Check size={18} className="shrink-0 text-good" aria-label={t("exercise.correct")} />}
                      {wrong && <X size={18} className="shrink-0 text-warn" aria-hidden="true" />}
                    </label>
                  );
                })}
              </div>
            </fieldset>
          </>
        ) : (
          <>
            <p ref={prompt} tabIndex={-1} className="outline-none">
              <span className="block text-sm text-muted">{t("vocab.meaning")}</span>
              <span id={`${id}-meaning`} className="mt-1 block text-2xl font-semibold text-ink">
                {word.m}
              </span>
            </p>
            <div className="flex flex-wrap items-end gap-2">
              <div className="min-w-0 flex-1">
                <label htmlFor={`${id}-answer`} className="block text-sm font-semibold text-ink-2">
                  {t("vocab.writePrompt", { language: learnName })}
                </label>
                <input
                  ref={input}
                  id={`${id}-answer`}
                  aria-describedby={`${id}-meaning`}
                  className="input mt-1 w-full max-w-md"
                  lang={learn}
                  dir="auto"
                  autoCapitalize="off"
                  autoCorrect="off"
                  autoComplete="off"
                  spellCheck={false}
                  readOnly={answered}
                  value={typed}
                  onChange={(e) => {
                    setTyped(e.target.value);
                    if (verdict && !verdict.ok) setVerdict(null);
                  }}
                />
              </div>
            </div>
          </>
        )}
        <div aria-live="polite" role="status">
          {verdict && (
            <div className={`flex gap-3 rounded-xl px-4 py-3 text-sm ${verdict.ok ? "bg-good-soft text-good" : "bg-warn-soft text-warn"}`}>
              {verdict.ok ? <Check size={18} className="mt-0.5 shrink-0" aria-hidden="true" /> : <Sparkles size={18} className="mt-0.5 shrink-0" aria-hidden="true" />}
              <div className="space-y-1">
                {verdict.ok ? (
                  <p className="font-semibold">{t("exercise.correct")}</p>
                ) : verdict.accents ? (
                  <p className="font-semibold">{t("exercise.accents")}</p>
                ) : (
                  <p className="font-semibold">
                    {wrongBefore}
                    <span className="text-ink">
                      {mode === "read" ? (
                        word.m
                      ) : (
                        <>
                          <WordText word={word} regionName={regionName} />
                          {alike.map((x) => (
                            <span key={x.w}>
                              {" · "}
                              <WordText word={x} regionName={regionName} />
                            </span>
                          ))}
                        </>
                      )}
                    </span>
                    {wrongAfter}
                  </p>
                )}
                {verdict.ok && (
                  <p className="text-ink-2">
                    <WordText word={word} regionName={regionName} /> — {word.m}
                  </p>
                )}
              </div>
            </div>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="submit" className="btn btn-primary btn-sm" disabled={!answered && (mode === "read" ? picked === null : !typed.trim())}>
            {answered ? t("vocab.next") : t("exercise.check")}
          </button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onExit}>
            {t("vocab.stop")}
          </button>
        </div>
      </form>
    </section>
  );
}

/** A word as an answer: the word, its reading and romanisation, and its region. */
function WordText({ word, regionName }: { word: LevelWord; regionName: (code: string) => string }) {
  return (
    <>
      <span lang={word.l} dir="auto" className="font-semibold">
        {word.w}
      </span>
      {(word.r || word.ro) && (
        <span dir="auto">
          {" "}
          ({[word.r, word.ro].filter(Boolean).join(", ")})
        </span>
      )}
      {word.g && <span> [{regionName(word.g)}]</span>}
    </>
  );
}
