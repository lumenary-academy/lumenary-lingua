"use client";

import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { BookOpen, Check, PenLine, RotateCcw, Sparkles, X } from "lucide-react";
import { checkText } from "@lumenary/core/exercises";
import { useI18n } from "@lumenary/core/i18n/client";
import { Say } from "@lumenary/core/lesson/client";
import { loadVocab, recordWord } from "@/lib/vocab-progress";
import { PACKS_MANIFEST, PackError, anonymousFetch, downloadPack, idbStore, inApp, packSize, packState, readPackFile, removePack, type Pack, type PackState, type PackStore } from "@/lib/word-packs";
import { meaningKey, pickRound, readChoices, readKey, requeue, vocabKey, wordsOfLesson, writeAnswers, type LessonWordsFile, type LevelWord, type Mode, type VocabSetFile } from "@/lib/vocab-round";

export interface SetInfo {
  n: number;
  count: number;
  first: string;
  last: string;
}
/** One level of the course's words (src/lib/vocab.ts). */
export interface VocabLevelInfo {
  id: string;
  short: string;
  title: string;
  /** "{n} words. With the levels before it: about {pct} of everyday text.", formatted on the server. */
  note: string;
  sets: SetInfo[];
  /** In the apps, its sets come in a word pack (it has words that no lesson teaches). */
  pack: boolean;
  /** How many words the lessons of this level teach. */
  fromLessons: number;
}
export interface VocabLessonInfo {
  slug: string;
  title: string;
  level: string;
  count: number;
}

/** Names and places (src/lib/names-places.ts): the places, in sets of 100, and people's names, from official lists. */
export interface NamesPlacesInfo {
  places?: { count: number; sets: SetInfo[]; table: React.ReactNode };
  names: {
    /** Men's names, women's names and surnames, each with its source, all formatted on the server. */
    lists: { id: "men" | "women" | "surnames"; title: string; about: string; source: string; url: string; licence: string; licenceUrl: string; credit: string; href: string }[];
    count: number;
    /** The lists' files: Read asks names from all of them, so its answers differ. */
    files: string[];
    practice: boolean;
    /** The lists this language has none of. */
    none?: string;
    /** Where the English equivalents (≈) come from. */
    equivalents?: string;
  };
  /** How much of everyday text the words cover with and without these names and places, formatted on the server. */
  coverage?: string;
}
/** What the words amount to, formatted on the server. */
export interface WordNotes {
  /** What C2 means for this language; none when C2 has the lessons' words alone. */
  c2?: string;
  /** Levels with the lessons' words alone so far. */
  notShipped?: string;
  credit?: string;
}

interface Scope {
  level: string;
  /** One set: the file to load (its words are the round's, and Read's other meanings). */
  file?: string;
  /** Several files, as one set (people's names). */
  files?: string[];
  /** In the apps, a set of a level without a word pack: its place among the level's words, which the apps carry. */
  slice?: { from: number; count: number };
  /** The words these lessons teach: one lesson, or all of the level's. Read's other meanings come from all of the level's. */
  lessons?: { of: string[]; level: string[] };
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
 * Each file of words, loaded once per visit. In the apps, a set comes from its downloaded word pack; the course's
 * lesson words are in the app.
 */
const loaded = new Map<string, Promise<unknown>>();
function loadFile<T>(url: string, pack: boolean): Promise<T> {
  let p = loaded.get(url);
  if (!p) {
    p = pack
      ? readPackFile(url, packs()).then((text) => {
          if (text === undefined) throw new Error("not downloaded");
          return JSON.parse(text) as unknown;
        })
      : fetch(url).then((r) => {
          if (!r.ok) throw new Error(String(r.status));
          return r.json() as Promise<unknown>;
        });
    p.catch(() => loaded.delete(url));
    loaded.set(url, p);
  }
  return p as Promise<T>;
}

/** The words of a round, and the words Read's other meanings come from. */
async function loadScope(course: string, scope: Scope): Promise<{ words: LevelWord[]; pool: LevelWord[] }> {
  if (scope.file || scope.files) {
    const sets = await Promise.all((scope.files ?? [scope.file!]).map((f) => loadFile<VocabSetFile>(f, inApp())));
    const words = sets.flatMap((s) => s.words);
    return { words, pool: words };
  }
  const all = (await loadFile<LessonWordsFile>(`/vocabulary/${course}/lessons.json`, false)).words;
  if (scope.slice) {
    const words = all.filter((w) => w.v === scope.level).slice(scope.slice.from, scope.slice.from + scope.slice.count);
    return { words, pool: words };
  }
  const { of = [], level = [] } = scope.lessons ?? {};
  const taught = (slugs: string[]) => all.filter((w) => w.s.some((x) => slugs.includes(x)));
  return { words: of.length === 1 ? wordsOfLesson(all, of[0]!) : taught(of), pool: taught(level) };
}

/**
 * The vocabulary page's practice: for each level, a choice of words (a set of 100, or a lesson's), with a Read and a Write
 * button and the word list (and, with ?lesson=<slug>, the same for one lesson), and the round they start. The
 * levels and their tables of sets are rendered on the server, so without JavaScript the page links every
 * word list; the buttons appear once the page runs.
 */
export function VocabPractice({
  course,
  learn,
  learnName,
  levels,
  lessons,
  notes,
  tables,
  np,
}: {
  course: string;
  learn: string;
  /** The language learned, named in the page's language ("Spanish", "inglés"). */
  learnName: string;
  levels: VocabLevelInfo[];
  lessons: VocabLessonInfo[];
  notes: WordNotes;
  /** Each level's sets as a table, with a link to each set's word list: the words without JavaScript. */
  tables: Record<string, React.ReactNode>;
  /** The course's names and places, when it has some. */
  np?: NamesPlacesInfo;
}) {
  const { t, n } = useI18n();
  const n2 = n;
  const [ready, setReady] = useState(false);
  const [lesson, setLesson] = useState<VocabLessonInfo | null>(null);
  const [round, setRound] = useState<{ scope: Scope; mode: Mode; key: number } | null>(null);
  // the words chosen at each level ("set:1", "lessons", "lesson:<slug>"), and the set of places
  const [chosen, setChosen] = useState<Record<string, string>>({});
  const [sets, setSets] = useState<Record<string, number>>({});
  // in the apps: the word packs the app knows (its bundled /vocabulary/packs.json), by "<course>/<level>"
  const [app, setApp] = useState(false);
  const [packList, setPackList] = useState<Record<string, Pack>>({});
  const [packStates, setPackStates] = useState<Record<string, PackState>>({});
  // Words missed during this visit come back sooner, in this round and the next.
  const missed = useRef(new Set<string>());
  const panel = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!inApp()) return;
    setApp(true);
    fetch(PACKS_MANIFEST)
      .then((r) => r.json() as Promise<{ packs: Pack[] }>)
      .then((m) => setPackList(Object.fromEntries(m.packs.filter((p) => p.course === course).map((p) => [p.level, p]))))
      .catch(() => {});
  }, [course]);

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

  const placeSet = np?.places && (np.places.sets.find((x) => x.n === (sets.places ?? 1)) ?? np.places.sets[0]);

  const lessonScope = (l: VocabLessonInfo, focus: string): Scope => ({
    level: l.level,
    lessons: { of: [l.slug], level: lessons.filter((x) => x.level === l.level).map((x) => x.slug) },
    focus,
    title: t("vocab.lessonRound", { title: l.title }),
  });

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
          {buttons(lessonScope(lesson, "vocab-lesson"), lesson.count)}
          <WordList key={lesson.slug} course={course} scope={lessonScope(lesson, "vocab-lesson")} count={lesson.count} />
        </section>
      )}
      <section aria-labelledby="words" className="space-y-6">
        <div>
          <h2 id="words" className="text-3xl font-semibold text-ink">
            {t("vocab.wordsTitle")}
          </h2>
          {notes.c2 && <p className="mt-2 max-w-2xl font-semibold text-ink">{notes.c2}</p>}
          {notes.notShipped && <p className="mt-2 max-w-2xl text-ink-2">{notes.notShipped}</p>}
          {notes.credit && <p className="mt-2 max-w-2xl text-sm text-ink-2">{notes.credit}</p>}
        </div>
        <ol className="space-y-6">
          {levels.map((l) => {
            const own = lessons.filter((x) => x.level === l.id);
            const slugs = own.map((x) => x.slug);
            const focus = `vocab-${l.id}`;
            // in the apps a level's sets come with its word pack; what the lessons teach is always there
            const withSets = !app || !l.pack || packStates[l.id] === "ready";
            const choice = chosen[l.id] && (withSets || !chosen[l.id]!.startsWith("set:")) ? chosen[l.id]! : withSets ? "set:1" : "lessons";
            const set = l.sets.find((x) => `set:${x.n}` === choice);
            const one = own.find((x) => `lesson:${x.slug}` === choice);
            const from = set ? l.sets.slice(0, set.n - 1).reduce((sum, x) => sum + x.count, 0) : 0;
            const scope: Scope = set
              ? {
                  level: l.id,
                  ...(app && !l.pack ? { slice: { from, count: set.count } } : { file: `/vocabulary/${course}/words/${l.id}-${String(set.n).padStart(3, "0")}.json` }),
                  focus,
                  title: t("vocab.core.setTitle", { level: l.short, n: String(set.n) }),
                }
              : one
                ? lessonScope(one, focus)
                : { level: l.id, lessons: { of: slugs, level: slugs }, focus, title: `${l.short} · ${t("vocab.allLessons")}` };
            const count = set?.count ?? one?.count ?? l.fromLessons;
            return (
              <li key={l.id}>
                <section id={l.id} className="card scroll-mt-24 p-5" aria-labelledby={focus}>
                  <p className="eyebrow">{l.short}</p>
                  <h3 id={focus} tabIndex={-1} className="mt-1 text-2xl font-semibold text-ink outline-none">
                    {l.title}
                  </h3>
                  <p className="mt-1 text-sm text-muted">{l.note}</p>
                  {ready && app && l.pack && packList[l.id] && <PackControls pack={packList[l.id]!} onChange={(state) => setPackStates((prev) => ({ ...prev, [l.id]: state }))} />}
                  {ready && (
                    <div className="mt-4">
                      <label className="block text-sm font-semibold text-ink-2" htmlFor={`${l.id}-words`}>
                        {t("vocab.choose")}
                      </label>
                      <select id={`${l.id}-words`} className="input mt-1 w-full max-w-md" value={choice} onChange={(e) => setChosen({ ...chosen, [l.id]: e.target.value })}>
                        {withSets && (
                          <optgroup label={t("vocab.core.sets")}>
                            {l.sets.map((x) => (
                              <option key={x.n} value={`set:${x.n}`}>
                                {t("vocab.core.setOption", { n: String(x.n), first: x.first, last: x.last })}
                              </option>
                            ))}
                          </optgroup>
                        )}
                        <optgroup label={t("vocab.lessonWords")}>
                          <option value="lessons">
                            {t("vocab.allLessons")} ({n(l.fromLessons)})
                          </option>
                          {own
                            .filter((x) => x.count >= 4)
                            .map((x) => (
                              <option key={x.slug} value={`lesson:${x.slug}`}>
                                {x.title} ({n(x.count)})
                              </option>
                            ))}
                        </optgroup>
                      </select>
                      {buttons(scope, count)}
                      <WordList key={choice} course={course} scope={scope} count={count} />
                    </div>
                  )}
                  {!app && tables[l.id]}
                </section>
              </li>
            );
          })}
        </ol>
      </section>
      {np && (np.places || np.names.lists.length > 0) && (
        <section aria-labelledby="names-places" className="space-y-6 border-t border-line pt-10">
          <div>
            <h2 id="names-places" className="text-3xl font-semibold text-ink">
              {t("vocab.np.title")}
            </h2>
            <p className="mt-2 max-w-2xl text-ink-2">{t("vocab.np.lead", { language: learnName })}</p>
            {np.coverage && <p className="mt-2 max-w-2xl text-ink-2">{np.coverage}</p>}
            <p className="mt-2 max-w-2xl text-ink-2">{t("vocab.np.credit")}</p>
          </div>
          <ol className="space-y-6">
            {np.places && (
              <li>
                <section id="np-places" className="card scroll-mt-24 p-5" aria-labelledby="np-places-title">
                  <h3 id="np-places-title" tabIndex={-1} className="text-2xl font-semibold text-ink outline-none">
                    {t("vocab.np.places")}
                  </h3>
                  <p className="mt-1 text-sm text-muted">
                    {t("vocab.words", { n: n2(np.places.count) })}. {t("vocab.np.placesNote", { language: learnName })}
                  </p>
                  {ready && app && packList.places && <PackControls pack={packList.places} onChange={(state) => setPackStates((prev) => ({ ...prev, places: state }))} />}
                  {ready && (!app || packStates.places === "ready") && (
                    <div className="mt-4">
                      <label className="block text-sm font-semibold text-ink-2" htmlFor="np-places-set">
                        {t("vocab.core.set")}
                      </label>
                      <select id="np-places-set" className="input mt-1 w-full max-w-md" value={placeSet!.n} onChange={(e) => setSets({ ...sets, places: Number(e.target.value) })}>
                        {np.places.sets.map((x) => (
                          <option key={x.n} value={x.n}>
                            {t("vocab.core.setOption", { n: String(x.n), first: x.first, last: x.last })}
                          </option>
                        ))}
                      </select>
                      {buttons({ level: "places", file: `/vocabulary/${course}/names-places/places-${String(placeSet!.n).padStart(3, "0")}.json`, focus: "np-places-title", title: `${t("vocab.np.places")} · ${t("vocab.np.set", { n: String(placeSet!.n) })}` }, placeSet!.count)}
                    </div>
                  )}
                  {!app && np.places.table}
                </section>
              </li>
            )}
            <li>
              <section id="np-names" className="card scroll-mt-24 p-5" aria-labelledby="np-names-title">
                <h3 id="np-names-title" tabIndex={-1} className="text-2xl font-semibold text-ink outline-none">
                  {t("vocab.np.names")}
                </h3>
                {np.names.lists.length > 0 && <p className="mt-1 text-ink-2">{t("vocab.np.namesNote")}</p>}
                {np.names.none && <p className="mt-2 text-ink-2">{np.names.none}</p>}
                {ready && app && np.names.practice && packList.names && <PackControls pack={packList.names} onChange={(state) => setPackStates((prev) => ({ ...prev, names: state }))} />}
                {ready && np.names.practice && (!app || packStates.names === "ready") && buttons({ level: "names", files: np.names.files, focus: "np-names-title", readOnly: true, title: t("vocab.np.names") }, np.names.count)}
                {np.names.lists.map((l) => (
                  <div key={l.id} className="mt-5 border-t border-line pt-4" data-names={l.id}>
                    <h4 className="text-lg font-semibold text-ink">
                      {!app ? (
                        <a className="link" href={l.href}>
                          {l.title}
                        </a>
                      ) : (
                        l.title
                      )}
                    </h4>
                    <p className="mt-1 text-ink-2">{l.about}</p>
                    <p className="mt-1 break-words text-ink-2">
                      <a className="link" href={l.url} rel="noopener">
                        {l.source}
                      </a>
                      <br />
                      <a className="link" href={l.licenceUrl} rel="noopener">
                        {l.licence}
                      </a>
                      <br />
                      <span dir="auto">{l.credit}</span>
                    </p>
                  </div>
                ))}
                {np.names.equivalents && <p className="mt-5 border-t border-line pt-4 text-ink-2">{np.names.equivalents}</p>}
              </section>
            </li>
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
  const { t, n } = useI18n();
  const id = useId();
  const [pool, setPool] = useState<LevelWord[] | null>(null);
  // what Read's other meanings come from: the set, or in a lesson's round all the level's lessons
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
    loadScope(course, scope)
      .then(({ words, pool: others }) => {
        setPool(words);
        setLevel(others);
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

  const regionName = useRegionName();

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
    // a lesson's word counts for its own level, which can be earlier than the lesson's
    recordWord(mode === "write" ? key : readKey(course, word.k ?? word.w), ok, word.v ?? scope.level);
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

/** A region's name in the page's language (BR → Brazil, Brasil, البرازيل). */
function useRegionName() {
  const { locale } = useI18n();
  return useCallback(
    (code: string) => {
      try {
        return new Intl.DisplayNames([locale], { type: "region" }).of(code) ?? code;
      } catch {
        return code;
      }
    },
    [locale],
  );
}

/** The words chosen, as a list to read: loaded when it is opened. */
function WordList({ course, scope, count }: { course: string; scope: Scope; count: number }) {
  const { t, n, locale } = useI18n();
  const regionName = useRegionName();
  const [words, setWords] = useState<LevelWord[] | null>(null);
  const [failed, setFailed] = useState(false);
  const open = () => {
    if (words) return;
    setFailed(false);
    loadScope(course, scope)
      .then((r) => setWords(r.words))
      .catch(() => setFailed(true));
  };
  return (
    <details className="mt-5" onToggle={(e) => e.currentTarget.open && open()}>
      <summary className="cursor-pointer text-sm font-semibold text-ink-2 hover:text-ink">
        {t("vocab.list")} ({n(count)})
      </summary>
      {failed ? (
        <p className="mt-3 text-sm text-warn" role="alert">
          {t("vocab.error")}
        </p>
      ) : !words ? (
        <p className="mt-3 text-sm text-muted" role="status">
          {t("common.loading")}
        </p>
      ) : (
        <div className="mt-3 overflow-x-auto">
          <table className="vocab-table">
            <thead>
              <tr>
                <th scope="col">{t("vocab.word")}</th>
                <th scope="col">{t("vocab.meaning")}</th>
              </tr>
            </thead>
            <tbody>
              {words.map((w) => (
                <tr key={w.w}>
                  <td lang={w.l} dir="auto">
                    {w.w}
                    {(w.r || w.ro) && <small dir="auto">{[w.r, w.ro].filter(Boolean).join(" · ")}</small>}
                    {w.g && <small lang={locale}>{regionName(w.g)}</small>}
                  </td>
                  <td>{w.m}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </details>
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
