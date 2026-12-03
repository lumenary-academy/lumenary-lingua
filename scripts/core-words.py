#!/usr/bin/env python3
"""
Core words: each course's frequency-ranked vocabulary, banded by CEFR level, built by rule from open data
(no AI, no hand-written lists). See content/core-words/README.md for the method and the licence.

  Frequency  wordfreq 3.1.1 (CC BY-SA 4.0): its "large" lists (Hindi: "best", the only one it has).
  Lemmas     English Wiktionary, as extracted by wiktextract (kaikki.org, CC BY-SA 4.0): each lemma's
             inflected forms, and the "form of" entries, map the word forms wordfreq counts to lemmas.
  Glosses    English Wiktionary's senses for courses taught in English; for English taught in another
             language, English Wiktionary's translation tables, then that language's own Wiktionary
             (es, fr, zh) where kaikki.org has an extract.

The bands are cumulative, by frequency rank of lemmas: A1 500, A2 1,000, B1 2,000, B2 5,000, C1 10,000,
and C2 until the list covers 98% of the running words of general text (Hu & Nation 2000; Nation 2006),
never fewer than 10,000 lemmas and at most 20,000. Each level is cut into sets of 100 words.

  python3 scripts/core-words.py --fetch        download the sources to the cache, record their checksums
  python3 scripts/core-words.py                build every course (needs the cache and wordfreq)
  python3 scripts/core-words.py spanish …      build these courses only
  python3 scripts/core-words.py --show spanish a1   print a level's words
  python3 scripts/core-words.py --check        check the committed files (no network, no wordfreq)

Build requirements: Python 3.10+, `pip install -r scripts/core-words-requirements.txt`. The cache is
~/.cache/lumenary-core-words (or $LUMENARY_CORE_WORDS_CACHE). Everything is streamed: the build stays
well under 5 GB of memory.
"""
from __future__ import annotations

import argparse
import gzip
import hashlib
import json
import os
import re
import sys
import unicodedata
import urllib.request
from collections import defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "content" / "core-words"
LESSONS = ROOT / "content" / "lingua"
CACHE = Path(os.environ.get("LUMENARY_CORE_WORDS_CACHE", Path.home() / ".cache" / "lumenary-core-words"))
WORDFREQ_VERSION = "3.1.1"

LEVELS = [("a1", 500), ("a2", 1000), ("b1", 2000), ("b2", 5000), ("c1", 10000), ("c2", None)]
SET_SIZE = 100
C2_TARGET = 0.98
C2_MIN = 10000
C2_MAX = 20000
GLOSS_SHIP = 0.95  # a band of a course taught in another language ships when this share of its words is glossed
ABBREV_MAX_RANK = 2000  # abbreviations are kept only when this common
PPB = 1_000_000_000  # frequencies are stored as parts per billion of running words
PARSE_VERSION = 9  # bump when parse_learned or parse_edition change what they keep (the parsed cache is keyed by it)

KAIKKI = "https://kaikki.org"
SOURCES = {
    **{f"enwiktionary-{name}": f"{KAIKKI}/dictionary/{name}/kaikki.org-dictionary-{name}.jsonl.gz" for name in ["English", "Spanish", "French", "German", "Portuguese", "Russian", "Arabic", "Hindi", "Chinese", "Japanese"]},
    "eswiktionary-English": f"{KAIKKI}/eswiktionary/Ingl%C3%A9s/kaikki.org-dictionary-Ingl%C3%A9s.jsonl.gz",
    "eswiktionary-Portuguese": f"{KAIKKI}/eswiktionary/Portugu%C3%A9s/kaikki.org-dictionary-Portugu%C3%A9s.jsonl.gz",
    "frwiktionary-English": f"{KAIKKI}/frwiktionary/Anglais/kaikki.org-dictionary-Anglais.jsonl.gz",
    "zhwiktionary-English": f"{KAIKKI}/zhwiktionary/%E8%8B%B1%E8%AF%AD/kaikki.org-dictionary-%E8%8B%B1%E8%AF%AD.jsonl.gz",
}
LANG_NAME = {"en": "English", "es": "Spanish", "fr": "French", "de": "German", "pt": "Portuguese", "ru": "Russian", "ar": "Arabic", "hi": "Hindi", "zh": "Chinese", "ja": "Japanese"}
# Courses taught in another language than English: where their glosses come from. "tr" is the code in
# English Wiktionary's translation tables; "edition" the same Wiktionary's own extract, by kaikki.org.
GLOSS_SOURCES = {
    ("en", "es"): {"tr": ["es"], "edition": "eswiktionary-English"},
    ("en", "fr"): {"tr": ["fr"], "edition": "frwiktionary-English"},
    ("en", "zh"): {"tr": ["cmn"], "edition": "zhwiktionary-English"},
    ("en", "ar"): {"tr": ["ar"]},
    ("en", "hi"): {"tr": ["hi"]},
    ("en", "sw"): {"tr": ["sw"]},
    ("en", "pt"): {"tr": ["pt"]},
    ("en", "ru"): {"tr": ["ru"]},
    ("pt", "es"): {"edition": "eswiktionary-Portuguese"},
    ("fr", "ar"): {},
}

# The codes of the learned languages in English Wiktionary's translation tables.
TR_CODE = {"es": "es", "fr": "fr", "de": "de", "pt": "pt", "ru": "ru", "ar": "ar", "hi": "hi", "zh": "cmn", "ja": "ja"}

# Senses left out of the drills (Lumenary is a Christian academy): a lemma whose first sense, or at least
# half of whose senses, carry one of these tags is left out entirely.
EXCLUDE_TAGS = {"vulgar", "offensive", "derogatory", "slur", "ethnic", "pejorative"}
# Senses used for a gloss only when a lemma has no other.
MINOR_TAGS = {"obsolete", "archaic", "historical", "dated", "rare", "dialectal", "nonstandard", "misspelling", "Classical-Chinese", "literary", "poetic", "uncommon", "Internet"}
# Chinese senses of a topolect other than Mandarin.
TOPOLECTS = {"Cantonese", "Hokkien", "Hakka", "Wu", "Min", "Teochew", "Taiwanese-Hokkien", "Xiang", "Jin", "Gan", "Min-Nan", "Min-Bei", "Min-Dong", "Puxian-Min", "Shanghainese", "Taishanese", "Southern-Min"}
SKIP_POS = {"name", "syllable", "letter", "symbol", "punct", "romanization", "soft-redirect", "prefix", "infix", "interfix", "circumfix", "affix", "root", "combining_form", "proverb", "hanzi", "kanji", "hanja", "character", "suffix", "abbrev"}
KEEP_POS = {"zh": {"character"}, "ja": {"suffix"}}
FORM_SKIP_TAGS = {"table-tags", "inflection-template", "class", "romanization", "alternative", "abbreviation", "diminutive", "augmentative", "pejorative", "endearing", "relational", "adjective", "noun-from-verb", "Urdu", "transliteration", "error-unknown-tag", "Second-Round-Simplified-Chinese", "Traditional-Chinese", "kanji", "agent", "collective", "multiword-construction", "obsolete", "misspelling", "dialectal", "archaic"}
CASE_OR_NUMBER = {"singular", "plural", "dual", "nominative", "genitive", "dative", "accusative", "instrumental", "prepositional", "locative", "vocative", "ablative", "direct", "oblique", "definite", "indefinite", "construct", "informal"}
REGIONS = {
    "Spain": "ES", "Latin-America": "419", "Mexico": "MX", "Argentina": "AR", "Rioplatense": "AR", "Brazil": "BR", "Portugal": "PT",
    "UK": "GB", "British": "GB", "US": "US", "American": "US", "Canada": "CA", "Australia": "AU", "Ireland": "IE", "India": "IN",
    "France": "FR", "Quebec": "CA", "Belgium": "BE", "Switzerland": "CH", "Austria": "AT", "Germany": "DE",
    "Taiwan": "TW", "Mainland-China": "CN", "Egypt": "EG",
}
# The regions a word of each language may be marked with (a "UK" tag on a Spanish word is about its English gloss).
LANG_REGIONS = {"es": {"ES", "419", "MX", "AR"}, "pt": {"BR", "PT"}, "fr": {"FR", "CA", "BE", "CH"}, "de": {"DE", "AT", "CH"}, "en": {"GB", "US", "CA", "AU", "IE", "IN"}, "zh": {"TW", "CN"}, "ar": {"EG"}}
# Spanish feminine nouns with a stressed first a- take "el" (el agua): a short, hand-checked list.
ES_EL_FEMININE = set("agua águila alma arma área aula ala ave hacha hada habla hambre asma ancla alba arca haba ama arpa acta asa alza aura ánima ansia hampa haya álgebra águila".split())

AR_FOLD = str.maketrans({"أ": "ا", "إ": "ا", "آ": "ا", "ٱ": "ا", "ى": "ي", "ة": "ه"})
HARAKAT = re.compile("[ؐ-ًؚ-ٰٟۖ-ۭـ]")
STRESS = re.compile("[̀́]")
LETTER_NAME = re.compile(r"(name of the [\w-]+ (script )?letter|the [\w-]+ letter [^ ]|\bletter of the [\w-]+ alphabet|numeral symbol|\(musical note\)|note of the (musical |diatonic )?scale|tonic of a major scale|^the (sound|letter) expressed by|sound expressed by the letter|(hiragana|katakana) syllable)", re.I)
ZH_NOT_A_MEANING = re.compile(r"^(only used in|a surname|used in transcription|phonetic|\(historical\) )", re.I)
KATAKANA_ONLY = re.compile(r"^[\u30a0-\u30ff]+$")
# Senses never shown as a meaning (and a word whose main sense is one of them is left out): sexual ones that
# Wiktionary does not always tag as vulgar ("amigo: friend; penis").
SENSITIVE = re.compile(r"\b(penis|vagina|vulva|clitoris|testicles?|scrotum|anus|semen|sperm|ejaculat\w*|masturbat\w*|sexual intercourse|have sex|having sex|copulat\w*|fuck\w*|prostitut\w*|whore|brothel|erection|orgasm|genitals?|genitalia|buttocks)\b", re.I)
ROMAN = re.compile(r"^[ivxlcdm]+$")
AR_SUFFIXES = ("", "ه", "ها", "هم", "هما", "هن", "ك", "كم", "كما", "كن", "ي", "ني", "نا")
LETTER = re.compile(r"[^\W\d_]", re.U)
KANA = re.compile(r"^[぀-ヿー]+$")
HAN = re.compile(r"[㐀-鿿\U00020000-\U0002ffff]")

# ---------------------------------------------------------------- shared helpers (no wordfreq needed)


def read_json(p: Path):
    return json.loads(p.read_text(encoding="utf-8"))


def dump(obj) -> str:
    return json.dumps(obj, ensure_ascii=False, separators=(",", ":")) + "\n"


def word_hash(w: str) -> str:
    return hashlib.sha256(unicodedata.normalize("NFC", w).encode()).hexdigest()[:12]


def strip_accents(s: str) -> str:
    return unicodedata.normalize("NFC", "".join(ch for ch in unicodedata.normalize("NFD", s) if unicodedata.category(ch) != "Mn"))


def loose(s: str, lang: str) -> str:
    """A word as compared with a lesson's word: Russian without its stress marks, Arabic without its harakat."""
    s = unicodedata.normalize("NFC", s).strip()
    if lang == "ru":
        s = unicodedata.normalize("NFC", STRESS.sub("", unicodedata.normalize("NFD", s)))
    elif lang == "ar":
        s = HARAKAT.sub("", s)
    return s


def courses():
    out = {}
    for d in sorted(LESSONS.iterdir()):
        f = d / "course.json"
        if f.exists():
            c = read_json(f)
            out[c["id"]] = {"learn": c["learn"].split("-")[0], "teach": c["locale"].split("-")[0], "locale": c["locale"], "levels": c["levels"]}
    return out


def lesson_words(course: str):
    """Every word of a course's lessons (their vocab.json), for sharing keys with core words."""
    out = []
    base = LESSONS / course / "lessons"
    for d in sorted(base.iterdir()):
        f = d / "vocab.json"
        if f.exists():
            out.extend(w["word"] for w in read_json(f)["words"])
    return out


# ---------------------------------------------------------------- fetching


def sha256(p: Path) -> str:
    h = hashlib.sha256()
    with open(p, "rb") as f:
        for chunk in iter(lambda: f.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def fetch():
    (CACHE / "kaikki").mkdir(parents=True, exist_ok=True)
    record = {"wordfreq": {"version": WORDFREQ_VERSION, "licence": "CC BY-SA 4.0 (data); Apache-2.0 (code)", "url": "https://github.com/rspeer/wordfreq"}, "wiktionary": {}}
    for name, url in SOURCES.items():
        p = CACHE / "kaikki" / f"{name}.jsonl.gz"
        if not p.exists():
            print(f"downloading {url}", file=sys.stderr)
            tmp = p.with_suffix(".part")
            with urllib.request.urlopen(url) as r, open(tmp, "wb") as f:
                while chunk := r.read(1 << 20):
                    f.write(chunk)
            tmp.rename(p)
        record["wiktionary"][name] = {"url": url, "bytes": p.stat().st_size, "sha256": sha256(p)}
    try:
        import wordfreq  # noqa: F401

        data = Path(wordfreq.__file__).parent / "data"
        record["wordfreq"]["files"] = {f.name: sha256(f) for f in sorted(data.glob("*.msgpack.gz")) if f.name.split("_")[1].split(".")[0] in LANG_NAME}
    except ImportError:
        pass
    OUT.mkdir(parents=True, exist_ok=True)
    (OUT / "sources.json").write_text(json.dumps(record, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    return record


def source_path(name: str) -> Path:
    p = CACHE / "kaikki" / f"{name}.jsonl.gz"
    if not p.exists():
        sys.exit(f"{p} is missing: run python3 scripts/core-words.py --fetch")
    want = read_json(OUT / "sources.json")["wiktionary"][name]["sha256"] if (OUT / "sources.json").exists() else None
    return p if want is None else p  # the checksum is verified once per run, in check_sources()


def check_sources():
    rec = read_json(OUT / "sources.json")
    for name, info in rec["wiktionary"].items():
        p = CACHE / "kaikki" / f"{name}.jsonl.gz"
        if not p.exists() or p.stat().st_size != info["bytes"] or sha256(p) != info["sha256"]:
            sys.exit(f"{p} is not the recorded source (sources.json): delete it and run --fetch, or --fetch to record the new one")


# ---------------------------------------------------------------- frequency (wordfreq)


def wf_key_fn(lang: str):
    from wordfreq.preprocess import preprocess_text

    memo: dict[str, str] = {}

    def key(s: str) -> str:
        k = memo.get(s)
        if k is None:
            k = preprocess_text(s, lang)
            if lang == "ru":
                k = STRESS.sub("", unicodedata.normalize("NFD", k))
                k = unicodedata.normalize("NFC", k).replace("ё", "е")
            elif lang == "ar":  # as informal text writes it: no harakat, bare alef, ى as ي, ة as ه
                k = HARAKAT.sub("", k).translate(AR_FOLD)
            elif lang == "ja":  # katakana as hiragana: バカ and ばか are one word
                k = "".join(chr(ord(ch) - 0x60) if "\u30a1" <= ch <= "\u30f6" else ch for ch in k)
            memo[s] = k
        return k

    return key


def vocab(lang: str, key) -> dict[str, float]:
    import wordfreq

    d = wordfreq.get_frequency_dict(lang, "best" if lang == "hi" else "large")
    out: dict[str, float] = defaultdict(float)
    for w, f in d.items():
        out[key(w)] += f
    return dict(out)


# ---------------------------------------------------------------- Wiktionary (wiktextract JSONL)


def stream(name: str):
    with gzip.open(source_path(name), "rt", encoding="utf-8") as f:
        for line in f:
            yield json.loads(line)


def clean_gloss(g: str, lang: str) -> str:
    g = re.sub(r"\s*\(Classifier:[^)]*\)", "", g)
    g = re.sub(r"\s+", " ", g).strip()
    g = re.sub(r"[.。]+$", "", g).strip()
    return g


def shorten(g: str, limit: int = 60) -> str:
    if len(g) <= limit:
        return g
    for sep in ["; ", ": ", " (", ", "]:
        i = g.find(sep)
        if 3 <= i <= limit:
            return g[:i].strip()
    cut = g.rfind(" ", 0, limit)
    return (g[: cut if cut > 20 else limit]).rstrip(",;: ") + "…"


def sense_is_form(s) -> bool:
    t = set(s.get("tags") or [])
    return bool(s.get("form_of") or s.get("alt_of") or "form-of" in t or "alt-of" in t)


def apocopic(s, word: str) -> bool:
    """A shortened form that a learner meets as a word of its own (muy, gran, tu, primer, buen); not an elision (l', d')."""
    return "apocopic" in (s.get("tags") or []) and not word.endswith(("'", "’"))


def case_form(s, pos: str) -> bool:
    """A pronoun's case form, which a learner meets as a word of its own: "accusative of yo: me"."""
    return pos == "pron" and bool(s.get("form_of")) and ": " in (s.get("glosses") or [""])[-1]


def form_targets(s) -> list[str]:
    """What a "form of" sense points to: its form_of/alt_of words, or the word its gloss names ("inflection of लेना:")."""
    targets = [t.get("word") or "" for t in (s.get("form_of") or []) + (s.get("alt_of") or [])]
    if not any(targets):
        m = re.search(r"\b(?:of|form)\s+([^\s:;,()]+)", " ".join(s.get("glosses") or []))
        targets = [m.group(1)] if m else []
    return [t for t in targets if t]


def own_sense(s, word: str, pos: str) -> bool:
    """A "form of" sense that is a word of its own: an apocopic form or a pronoun's case form (both above), a
    contraction (do = de + o), or a derived word whose gloss is a meaning, not a pointer ("cost, value, worth",
    of стоимость from стоить)."""
    if apocopic(s, word) or case_form(s, pos) or "contraction" in (s.get("tags") or []):
        return True
    g = " ".join(s.get("glosses") or [])
    targets = form_targets(s)
    if not targets:
        return not re.search(r"\b(of|form|participle|singular|plural|inflection)\b", g)
    if not s.get("form_of") or s.get("alt_of"):
        return False
    bare = lambda x: unicodedata.normalize("NFC", STRESS.sub("", unicodedata.normalize("NFD", x)))
    return not any(t in g or bare(t) in bare(g) for t in targets) and not re.search(r"\b(of|form)\b", g)


def zh_simplified(e) -> str | None:
    for f in e.get("forms") or []:
        tags = f.get("tags") or []
        if "Simplified-Chinese" in tags and not set(tags) & {"Second-Round-Simplified-Chinese", "alternative"}:
            return f["form"]
    return None


def apocopic_gloss(s) -> str:
    """The meaning of an apocopic form: "apocopic form of mucho; very" → "very"."""
    g = s["glosses"][-1]
    for t in (s.get("alt_of") or []) + (s.get("form_of") or []):
        if t.get("extra"):
            return t["extra"]
    m = re.match(r"^apocopic form of [^;,(]+(?:;\s*|,\s*|\s*\()(.+?)\)?$", g)
    return m.group(1) if m else g


def parse_learned(lang: str, key, voc: dict[str, float], tr_codes: set[str]):
    """One language's lemmas from English Wiktionary: what the ranking and the glosses need, nothing more."""
    name = f"enwiktionary-{LANG_NAME[lang]}"
    lemmas = []  # compact records, in file order
    formof: dict[str, set[str]] = defaultdict(set)  # token key -> lemma words it is a form of
    names: set[str] = set()
    marginal: set[str] = set()
    entries: set[str] = set()
    t2s: dict[str, str] = {}  # Chinese: traditional -> simplified characters, from the entries' own forms
    if lang == "zh":
        # Each traditional character's simplified form, by vote over every entry that gives a simplified
        # spelling (電腦 → 电脑 votes 電 → 电) and every entry that gives none (its characters stay as they are):
        # a stray form in one entry (手 listed beside 脚) is outvoted.
        votes: dict[str, dict[str, int]] = defaultdict(lambda: defaultdict(int))
        for e in stream(name):
            word = e.get("word") or ""
            if (e.get("pos") or "") == "soft-redirect" or not HAN.search(word):
                continue
            simp = zh_simplified(e) or word
            if len(simp) == len(word):
                for a, b in zip(word, simp):
                    votes[a][b] += 1
        for a, v in votes.items():
            b = max(sorted(v), key=lambda x: v[x])
            if b != a:
                t2s[a] = b
    keep_pos = KEEP_POS.get(lang, set())
    for e in stream(name):
        pos = e.get("pos") or ""
        word = e.get("word") or ""
        if not word:
            continue
        forms = e.get("forms") or []
        simp = None
        if lang == "zh":
            simp = "".join(t2s.get(ch, ch) for ch in word) if pos != "soft-redirect" else None
            if simp == word:
                simp = None
        k = key(simp or word)
        if pos == "name":
            for x in [word] + [f.get("form") or "" for f in forms if not set(f.get("tags") or []) & FORM_SKIP_TAGS]:
                if x and " " not in x and key(x) in voc:
                    names.add(key(x))  # the name and its inflected forms (Киеве, Италии)
            continue
        if pos in ("abbrev", "letter", "symbol") or (e.get("senses") and all(set(x.get("tags") or []) & {"abbreviation", "acronym", "initialism"} and not apocopic(x, word) and "contraction" not in (x.get("tags") or []) for x in e["senses"])):
            for x in (k, k.rstrip(".")):
                if x in voc:
                    marginal.add(x)  # abbreviations and letters: Nation's supplementary lists, counted as known
            continue
        if pos in SKIP_POS and pos not in keep_pos:
            continue
        senses = e.get("senses") or []
        real = [s for s in senses if (not sense_is_form(s) or own_sense(s, word, pos)) and s.get("glosses") and "no-gloss" not in (s.get("tags") or []) and not (lang == "zh" and ZH_NOT_A_MEANING.search(s["glosses"][-1])) and not LETTER_NAME.search(s["glosses"][-1])]
        if k in voc:
            entries.add(k)  # a word Wiktionary has an entry for (no accent-less guess for it)
        for s in senses:
            if sense_is_form(s) and not own_sense(s, word, pos):
                for t in form_targets(s):
                    if k in voc:
                        formof[k].add(t)
        if not real:
            continue
        canonical = None
        fkeys = set()
        for f in forms:
            tags = set(f.get("tags") or [])
            form = f.get("form") or ""
            if "canonical" in tags:
                canonical = form
            if not form or " " in form or form.startswith("-") or "+" in form or tags & FORM_SKIP_TAGS:
                continue
            if lang == "zh" or (lang == "ja" and "romanization" in tags):
                continue
            if lang == "ru" and not f.get("source") and tags & {"perfective", "imperfective"} and "canonical" not in tags:
                continue
            if pos == "noun" and tags & {"masculine", "feminine", "neuter"} and not tags & CASE_OR_NUMBER and "canonical" not in tags:
                continue
            fk = key(form)
            if fk in voc and fk != k:
                fkeys.add(fk)
        if k not in voc and not fkeys:
            continue
        rec = {"w": word, "k": k, "pos": pos, "f": sorted(fkeys)}
        if lang in ("ru", "ar") and canonical:
            rec["d"] = canonical
        elif simp:
            rec["d"] = simp
        all_tags = [set(s.get("tags") or []) for s in real]
        rec["s"] = [[apocopic_gloss(s) if apocopic(s, word) else s["glosses"][-1].split(": ", 1)[1] if case_form(s, pos) else s["glosses"][-1], sorted(set(s.get("tags") or []) & (EXCLUDE_TAGS | MINOR_TAGS | TOPOLECTS | {"Mandarin", "abbreviation", "acronym", "initialism", "masculine", "feminine", "neuter", "plural-only"} | set(REGIONS)))] for s in real[:12]]
        rec["n"] = len(real)
        rec["x"] = sum(1 for t in all_tags if t & EXCLUDE_TAGS)
        syn = []
        for i, s in enumerate(real[:12]):
            for y in s.get("synonyms") or []:
                yt = set(y.get("tags") or [])
                rt = [t for t in yt if t in REGIONS]
                if rt and y.get("word") and " " not in y["word"].strip() and not yt & (EXCLUDE_TAGS | {"slang", "euphemistic"}):
                    syn.append([y["word"], REGIONS[rt[0]], i])  # the sense it is a synonym of
        if syn:
            rec["y"] = syn
        if lang == "zh":
            for snd in e.get("sounds") or []:
                tags = snd.get("tags") or []
                if "Mandarin" in tags and "Pinyin" in tags and "Standard" in tags and snd.get("zh_pron"):
                    rec["py"] = re.sub(r"\s*\(.*?\)", "", snd["zh_pron"]).strip()
                    break
        if lang == "ja":
            for h in e.get("head_templates") or []:
                for a in ("1", "kana", "2"):
                    v = (h.get("args") or {}).get(a)
                    if v and KANA.match(v.replace(" ", "")) and v != word:
                        rec["r"] = v.replace(" ", "")
                        break
                if "r" in rec:
                    break
            if rec.get("r") and key(rec["r"]) in voc and key(rec["r"]) != k:
                rec["f"] = sorted(set(rec["f"]) | {key(rec["r"])})  # written in kana: まだ for 未だ
        if lang in ("ar", "hi"):
            for f in forms:
                if "romanization" in (f.get("tags") or []) and f.get("form"):
                    rec["ro"] = f["form"]
                    break
        if pos == "noun":
            g = set()
            for h in e.get("head_templates") or []:
                a1 = str((h.get("args") or {}).get("1") or "").split(",")[0]
                if a1 in ("m", "f", "n", "p", "mf", "mfbysense"):
                    g.add(a1)
            gt = set().union(*all_tags[:1]) if all_tags else set()
            if "masculine" in gt:
                g.add("m")
            if "feminine" in gt:
                g.add("f")
            if "neuter" in gt:
                g.add("n")
            if "plural-only" in gt or "p" in g:
                g = {"p"} | (g & {"m", "f"})
            rec["g"] = "".join(sorted(g))
        if tr_codes and e.get("translations"):
            tr = defaultdict(list)
            first_sense: dict[str, str] = {}
            for t in e["translations"]:
                c = t.get("code")
                w = (t.get("word") or "").strip()
                if c not in tr_codes or not w or set(t.get("tags") or []) & {"obsolete", "archaic", "Traditional-Chinese", "dated", "rare", "dialectal", "regional", "slang"}:
                    continue
                if re.search(r"[()\[\]]|\bimplied\b|\bcolloquial\b|\busage\b|\.$", w) or len(w.split()) > 3:
                    continue
                sense = t.get("sense") or ""
                if c not in first_sense:
                    first_sense[c] = sense
                if sense == first_sense[c] and w not in tr[c] and len(tr[c]) < 2:
                    tr[c].append(w)
            rec["tc"] = sum(1 for _ in e["translations"])
            if tr:
                rec["tr"] = dict(tr)
        lemmas.append(rec)
    return {"lemmas": lemmas, "formof": {k: sorted(v) for k, v in formof.items()}, "names": sorted(names), "marginal": sorted(marginal), "entries": sorted(entries), "t2s": t2s}


def parse_english_names():
    """Proper nouns of English Wiktionary's English section (John, Twitter, York): names met in any text."""
    out = set()
    for e in stream("enwiktionary-English"):
        if e.get("pos") == "name" and e.get("word"):
            out.add(e["word"])
    return sorted(out)


def parse_edition(name: str, wanted: set[str]):
    """Another Wiktionary's entries for the words wanted: their first senses, in that Wiktionary's language."""
    out: dict[str, list[str]] = {}
    for e in stream(name):
        w = e.get("word")
        if w not in wanted or (e.get("pos") or "") in ("name", "abbrev", "symbol", "letter", "character", "phrase", "proverb"):
            continue
        gl = []
        for s in e.get("senses") or []:
            tags = set(s.get("tags") or [])
            if sense_is_form(s) or tags & EXCLUDE_TAGS or not s.get("glosses"):
                continue
            g = s["glosses"][-1]
            if g and g not in gl:
                gl.append(g)
        if gl:
            out.setdefault(w, []).extend(x for x in gl if x not in out.get(w, []))
    return out


def cached(name: str, build):
    """A parsed source, cached beside the downloads (keyed by the script and the source checksums)."""
    src = read_json(OUT / "sources.json")
    key = hashlib.sha256((str(PARSE_VERSION) + json.dumps(src, sort_keys=True) + name).encode()).hexdigest()[:16]
    p = CACHE / "parsed" / f"{name}.{key}.json.gz"
    if p.exists():
        with gzip.open(p, "rt", encoding="utf-8") as f:
            return json.load(f)
    data = build()
    p.parent.mkdir(parents=True, exist_ok=True)
    with gzip.open(p, "wt", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False)
    return data


# ---------------------------------------------------------------- ranking


def rank_language(lang: str):
    """The language's lemmas, ranked by the frequency of all their forms, with what each needs for a gloss."""
    key = wf_key_fn(lang)
    voc = vocab(lang, key)
    tr_codes = set()
    if lang == "en":
        for (learn, _), src in GLOSS_SOURCES.items():
            if learn == "en":
                tr_codes |= set(src.get("tr", []))
        tr_codes |= set(TR_CODE.values())
    data = cached(f"enwiktionary-{LANG_NAME[lang]}", lambda: parse_learned(lang, key, voc, tr_codes))
    overrides = read_json(Path(__file__).with_name("core-words-overrides.json")).get(lang, {})

    # A lemma is its display form (Russian with stress, Arabic with harakat, Chinese simplified).
    by_word: dict[str, list[dict]] = defaultdict(list)  # Wiktionary page title -> records
    lem: dict[str, dict] = {}
    for r in data["lemmas"]:
        d = r.get("d") or r["w"]
        r["d"] = d
        by_word[r["w"]].append(r)
        if r.get("d") != r["w"]:
            by_word[r["d"]].append(r)
        L = lem.setdefault(d, {"d": d, "k": r["k"], "recs": []})
        L["recs"].append(r)
    for d, o in overrides.items():
        if "drop" in o and d in lem:
            del lem[d]

    # candidates: token -> lemmas (as headword, or by inflection)
    head: dict[str, set[str]] = defaultdict(set)
    infl: dict[str, set[str]] = defaultdict(set)
    for d, L in lem.items():
        head[L["k"]].add(d)
        for r in L["recs"]:
            for fk in r["f"]:
                infl[fk].add(d)
    for tok, targets in data["formof"].items():
        for t in targets:
            found = {r["d"] for r in by_word.get(t, []) or by_word.get(unicodedata.normalize("NFC", STRESS.sub("", unicodedata.normalize("NFD", t))), []) if r["d"] in lem}
            infl[tok] |= found or head.get(key(t), set())
    names = set(data["names"])
    own_names = set(names)
    entries = set(data.get("entries", []))
    if lang != "en":
        names |= {key(w) for w in cached("enwiktionary-English-names", parse_english_names)}
    marginal = set(data.get("marginal", []))

    def candidates(tok):
        h = head.get(tok, set())
        o = infl.get(tok, set()) - h
        if len(h) > 1 and any(d == d.lower() for d in h):
            caps = {d for d in h if d != d.lower()}
            # German: a noun (Essen) shares a lower-case token with a verb (essen) by its own forms' evidence only;
            # elsewhere a capitalised headword (A, the chess bishop) never takes a lower-case token
            h = h - caps
            if lang == "de":
                o = o | caps
        if lang == "ja" and len(h) > 1:  # コト beside こと, ニ (a note) beside に: the word in its usual script
            plain = {d for d in h if not KATAKANA_ONLY.match(d)}
            h = plain or h
        return h, o

    def known(t):
        return t in head or t in infl

    def fallback(tok):
        if lang == "fr" and known(tok + "'"):
            return candidates(tok + "'")
        if lang == "ar":  # clitics: و/ف, then ب/ل/ك/س, then ال; a pronoun suffix
            stems = []
            for p1 in ("", "و", "ف"):
                for p2 in ("", "ب", "ل", "ك", "س"):
                    for p3 in ("", "ال"):
                        pre = p1 + p2 + p3
                        if not tok.startswith(pre):
                            continue
                        for suf in AR_SUFFIXES:
                            if suf and not tok.endswith(suf):
                                continue
                            stem = tok[len(pre) : len(tok) - len(suf)]
                            if len(stem) >= 2 and (pre or suf):
                                stems.append((len(pre) + len(suf), stem))
                                if stem.endswith("ت") and suf:
                                    stems.append((len(pre) + len(suf), stem[:-1] + "ه"))
            if tok.startswith("لل") and len(tok) > 3:
                stems.append((2, "ال" + tok[2:]))
            for _, stem in sorted(stems):
                if known(stem):
                    return candidates(stem)
        if lang == "ja":  # a stem MeCab cut before た/て (思っ, 聞い, 読ん, でし, ましょ)
            for tail in ("た", "て", "だ", "で", "う"):
                if known(tok + tail):
                    return candidates(tok + tail)
        if lang in ("es", "fr", "pt") and tok not in entries:  # written without its accents (tambien): the accented word
            for k2 in sorted(unaccented.get(tok, ())):
                if k2 != tok:
                    return candidates(k2)
        return set(), set()

    unaccented: dict[str, set[str]] = defaultdict(set)
    if lang in ("es", "fr", "pt"):
        for k2 in list(head) + list(infl):
            unaccented[strip_accents(k2)].add(k2)

    def segment(tok):
        """A Chinese or Japanese token that is no word of its own (两个, 这是, 找到), as known words, longest first."""
        parts, i = [], 0
        while i < len(tok):
            for j in range(min(len(tok), i + 4), i, -1):
                if known(tok[i:j]):
                    parts.append(tok[i:j])
                    i = j
                    break
            else:
                return None
        return parts if len(parts) > 1 else None

    total = sum(voc.values())
    unique: dict[str, float] = defaultdict(float)
    items: list[tuple[str, float, set[str], set[str]]] = []  # token, its frequency, headword and other candidates
    credited = 0.0
    credited_names = 0.0  # the part of `credited` that is proper nouns
    uncovered: list[tuple[float, str]] = []
    for tok, f in voc.items():
        h, o = candidates(tok)
        if not h and not o and tok not in names and tok not in marginal:
            h, o = fallback(tok)
        if not h and not o and lang in ("zh", "ja") and (parts := segment(tok)):
            for part in parts:  # its frequency shared among its words
                ph, po = candidates(part)
                items.append((part, f / len(parts), ph, po))
            continue
        if not h and not o:
            if not LETTER.search(tok) or tok in names or tok in marginal or tok + "." in marginal or ROMAN.match(tok) or (len(tok) == 1 and lang not in ("zh", "ja")):
                credited += f  # numbers, proper nouns, abbreviations, letters: counted as known (Nation 2006)
                if tok in names:
                    credited_names += f
            else:
                uncovered.append((f, tok))
            continue
        items.append((tok, f, h, o))
    for tok, f, h, o in items:
        if len(h | o) == 1:
            unique[next(iter(h | o))] += f
    # Each lemma's evidence: the forms that are only its own, and its headword (a word is mostly itself:
    # "como" is mostly the conjunction, not a form of comer). Shared forms are split in proportion to it.
    # A token that is also one of the language's proper nouns, and no common word's headword, is shared with the
    # name, which is counted as known.
    evidence = dict(unique)
    for tok, f, h, o in items:
        for d in h:
            evidence[d] = evidence.get(d, 0.0) + f / len(h)
    mass: dict[str, float] = defaultdict(float)
    for tok, f, h, o in items:
        ws = {d: evidence.get(d, 0.0) for d in h | o}
        if tok in own_names:
            # a common word that is also a name (to, will, rosa) keeps its token; the name takes it only from
            # inflected forms and from words known only in archaic or literary senses (中国 the royal court)
            live = {d: w for d, w in ws.items() if not all(set(t) & MINOR_TAGS for r in lem[d]["recs"] for _, t in r["s"])}
            if not (h & live.keys()):
                ws = live
                ws["\0name"] = f
        s = sum(ws.values())
        for d, w in ws.items():
            if d == "\0name":
                credited += f * w / s
                credited_names += f * w / s
            else:
                mass[d] += f * (w / s if s else 1 / len(ws))

    uncovered.sort(key=lambda x: (-x[0], x[1]))
    return {"lem": lem, "mass": mass, "infl": infl, "total": total, "credited": credited, "names": credited_names, "uncovered": uncovered, "t2s": data.get("t2s", {}), "overrides": overrides}


def reverse_translations(english, lang: str) -> dict[str, list[str]]:
    """For each word of `lang` (by its matching key), the English lemmas whose main translation it is, most frequent first."""
    code = TR_CODE.get(lang)
    if not code or not english:
        return {}
    key = wf_key_fn(lang)
    out: dict[str, list[str]] = defaultdict(list)
    for d, L in sorted(english["lem"].items(), key=lambda x: (-english["mass"].get(x[0], 0), x[0])):
        if english["mass"].get(d, 0) <= 0:
            break
        for r in ordered_recs(L, "en")[:1]:
            for w in (r.get("tr") or {}).get(code, []):
                k = key(w)
                if d not in out[k]:
                    out[k].append(d)
    return out


def ordered_recs(L, lang):
    recs = L["recs"]
    if lang == "en":  # Wiktionary's order, but an etymology with a tenth of the largest translation table goes after
        top = max((r.get("tc", 0) for r in recs), default=0)
        return sorted(recs, key=lambda r: r.get("tc", 0) * 10 < top)
    return recs  # elsewhere, Wiktionary's own order


def excluded(L, lang) -> bool:
    """Left out of the drills: the word's main sense is vulgar, offensive, derogatory or a slur, or many of its
    main entry's senses are, or every sense is. In English, also a homograph of the same part of speech whose
    main sense is (ass, the vulgar noun, beside ass, the donkey)."""
    recs = ordered_recs(L, lang)
    if not recs or not recs[0]["s"]:
        return False
    main = recs[0]
    if set(main["s"][0][1]) & EXCLUDE_TAGS or SENSITIVE.search(main["s"][0][0]) or (main["x"] >= 2 and main["x"] * 3 >= main["n"]):
        return True
    if all(r["x"] == r["n"] for r in recs):
        return True
    if lang == "en":
        return any(r["pos"] == main["pos"] and r["s"] and set(r["s"][0][1]) & EXCLUDE_TAGS for r in recs[1:])
    return False


def english_gloss(L, lang, back: list[str] | None = None):
    """Up to three short senses, the major ones first; with the part of speech of the first.

    `back` lists the English words (most frequent first) whose translation table gives this word for their main
    sense. The first of them that a sense of the word names marks its main entry and sense (和: "and", not
    "peaceful"; у: "by, at", not "Wu"), which then leads the gloss."""
    picked: list[tuple[str, dict]] = []
    recs = ordered_recs(L, lang)
    if back:
        def names(g: str, e: str) -> bool:  # a sense names e when one of its parts is e: "to know how; can" names "can"
            parts = re.split(r"[;,]\s*", re.sub(r"\([^)]*\)", "", g))
            return any(re.sub(r"^(to|a|an|the)\s+", "", x.strip(), flags=re.I).casefold() == e.casefold() for x in parts)

        for e in back[:6]:
            if e.casefold() == L["d"].casefold():
                continue  # the same spelling in English (mi, the note): says nothing about the main sense
            hit = next(((r, i) for r in recs for i, (g, tags) in enumerate(r["s"]) if names(g, e) and not set(tags) & (EXCLUDE_TAGS | MINOR_TAGS) and not LETTER_NAME.search(g)), None)
            if hit:
                r, i = hit
                r = dict(r, s=[r["s"][i]] + r["s"][:i] + r["s"][i + 1 :])
                recs = [r] + [x for x in recs if x is not hit[0]]
                break
    pool = []
    for r in recs:
        for g, tags in r["s"]:
            t = set(tags)
            if t & EXCLUDE_TAGS or LETTER_NAME.search(g) or not re.search("[A-Za-z]", shorten(clean_gloss(g, lang))):
                continue  # (a gloss with no English in it is a pointer to other spellings: 幹／干)
            if pool and r["pos"] != pool[0][2]["pos"]:
                continue
            if lang == "zh" and t & TOPOLECTS and "Mandarin" not in t:
                continue
            pool.append((g, t, r))
    pool = [p for p in pool if not SENSITIVE.search(p[0])] or pool
    major = [p for p in pool if not p[1] & MINOR_TAGS] or pool
    out = []
    for g, t, r in major:
        g = shorten(clean_gloss(g, lang))
        if not g or g.casefold() in (x.casefold() for x in out):
            continue
        if out and len("; ".join(out + [g])) > 60:
            break
        out.append(g)
        picked.append((g, r))
        if len(out) == 3:
            break
    if not out:
        return None
    first_tags = major[0][1]
    first_sense = next((x for x in picked[0][1]["s"] if shorten(clean_gloss(x[0], lang)) == picked[0][0]), None)
    return {"m": "; ".join(out), "rec": picked[0][1], "tags": first_tags, "sense": first_sense}


def display(L, lang, rec, course_learn_words):
    w = L["d"]
    if lang in ("es", "fr", "de", "pt") and rec["pos"] == "noun":
        g = rec.get("g", "")
        art = None
        if g == "p" or g.startswith("p") or g == "fmp" or "p" in g:
            art = {"es": "los" if "f" not in g else "las", "fr": "les", "de": "die", "pt": "os" if "f" not in g else "as"}[lang] if len(g) <= 2 else None
        elif g in ("m", "f", "n"):
            if lang == "es":
                art = "el" if g == "m" or (g == "f" and w.lower() in ES_EL_FEMININE) else "la" if g == "f" else None
            elif lang == "fr":
                art = ("un" if g == "m" else "une" if g == "f" else None) if re.match(r"^[aeiouyhàâéèêëîïôûœæ]", w, re.I) else ("le" if g == "m" else "la" if g == "f" else None)
            elif lang == "de":
                art = {"m": "der", "f": "die", "n": "das"}[g]
            elif lang == "pt":
                art = "o" if g == "m" else "a" if g == "f" else None
        if art:
            w = f"{art} {w}"
    # one key with the lessons: a lesson's word that differs only in marks or case is the same word
    same = course_learn_words.get(loose(w, lang))
    if same and len(same) == 1:
        w = next(iter(same))
    return w


# ---------------------------------------------------------------- building the courses


def to_simplified(s: str, t2s: dict[str, str]) -> str:
    return "".join(t2s.get(ch, ch) for ch in s)


def build(selected: list[str]):
    check_sources()
    all_courses = courses()
    targets = [c for c in all_courses if not selected or c in selected]
    by_lang: dict[str, list[str]] = defaultdict(list)
    for c in targets:
        by_lang[all_courses[c]["learn"]].append(c)
    summary = {}
    zh_t2s = None
    english = None
    for lang in sorted(set(by_lang) | {"en"}, key=lambda l: (l != "en", l != "zh", l)):
        print(f"ranking {lang}…", file=sys.stderr)
        R = english if lang == "en" and english else rank_language(lang)
        if lang == "en":
            english = R
            if "en" not in by_lang:
                continue
        back = reverse_translations(english, lang) if lang != "en" else {}
        if lang == "zh":
            zh_t2s = R["t2s"]
        lem, mass = R["lem"], R["mass"]
        # eligible lemmas with an English gloss, in order of frequency (ties by the word)
        ranked = []
        marginal = 0.0  # swear words and abbreviations left out: Nation's marginal words, counted as known
        for d, L in lem.items():
            if mass.get(d, 0) <= 0 or not LETTER.search(d):
                continue
            if excluded(L, lang):
                marginal += mass[d]
                continue
            if lang in ("zh", "ja") and not re.search(r"[\u3040-\u30ff\u3400-\u9fff]", d):
                continue  # a Latin-letter "word" of Chinese or Japanese Wiktionary (A, OK)
            g = english_gloss(L, lang, back.get(L["k"]))
            if not g:
                continue
            o = R["overrides"].get(d, {})
            if "m" in o:
                g["m"] = o["m"]
            abbrev = g["rec"]["pos"] == "abbrev" or bool(g["tags"] & {"abbreviation", "acronym", "initialism"})
            ranked.append((-mass[d], d, L, g, abbrev))
        ranked.sort(key=lambda x: (x[0], x[1]))
        kept = []
        for item in ranked:
            if item[4] and len(kept) >= ABBREV_MAX_RANK:
                marginal -= item[0]
                continue
            kept.append(item)
            if len(kept) >= C2_MAX + 500:  # a margin for words that turn out to be shown alike (cut to C2_MAX below)
                break
        R["credited"] += marginal
        excl_hashes = sorted({word_hash(d) for d, L in lem.items() if excluded(L, lang) and mass.get(d, 0) >= (-kept[-1][0] if kept else 0)})
        for course in by_lang[lang]:
            summary[course] = write_course(course, all_courses[course], lang, R, kept, excl_hashes, zh_t2s)
    return summary


def course_glosses(course_info, lang, kept):
    """Each lemma's meaning in the teaching language. English: Wiktionary's senses. Otherwise that language's own
    Wiktionary first (its definitions of the word), then English Wiktionary's translation table for the word's
    main sense."""
    teach = course_info["teach"]
    if teach == "en":
        return {d: g["m"] for _, d, _, g, _ in kept}
    src = GLOSS_SOURCES.get((lang, teach), {})
    out = {}
    if src.get("edition"):
        ed = cached(src["edition"], lambda: parse_edition(src["edition"], {r["w"] for _, d, L, _, _ in kept for r in L["recs"]}))
        for _, d, L, _, _ in kept:
            gl = ed.get(L["recs"][0]["w"])
            if gl:
                parts = []
                for x in gl:
                    x = shorten(clean_gloss(x, teach))
                    if not x or x in parts:
                        continue
                    if parts and len("; ".join(parts + [x])) > 60:
                        break
                    parts.append(x)
                    if len(parts) == 2:
                        break
                if parts:
                    out[d] = "; ".join(parts)
    for _, d, L, g, _ in kept:
        if d in out:
            continue
        for r in ordered_recs(L, lang):
            for c in src.get("tr", []):
                ws = (r.get("tr") or {}).get(c)
                if ws:
                    out[d] = ", ".join(ws)
                    break
            if d in out:
                break
    return out


def write_course(course, info, lang, R, kept, excl_hashes, zh_t2s):
    teach = info["teach"]
    glosses = course_glosses(info, lang, kept)
    if teach == "zh" and zh_t2s:
        glosses = {d: to_simplified(m, zh_t2s) for d, m in glosses.items()}
    learn_words: dict[str, set[str]] = defaultdict(set)
    for w in lesson_words(course):
        learn_words[loose(w, lang)].add(w)
    total = R["total"]
    credited = R["credited"]
    words = []
    seen = set()
    segs = lambda m: {x.strip().casefold() for x in re.split(r"[;,]", re.sub(r"\([^)]*\)", "", m)) if x.strip()}
    core_words = {d: segs(g["m"]) for _, d, _, g, _ in kept}
    for rank, (negm, d, L, g, _) in enumerate(kept, 1):
        rec = g["rec"]
        w = display(L, lang, rec, learn_words)
        if w in seen:
            continue
        seen.add(w)
        o = R["overrides"].get(d, {})
        if "w" in o:
            w = o["w"]
        entry = {"rank": rank, "w": w, "m": glosses.get(d), "p": o.get("p", rec["pos"]), "n": max(1, round(-negm * PPB))}
        if lang == "ja" and rec.get("r"):
            entry["r"] = rec["r"]
        if lang == "zh" and rec.get("py"):
            entry["ro"] = rec["py"]
        if lang in ("ar", "hi") and rec.get("ro"):
            entry["ro"] = rec["ro"]
        region = [REGIONS[t] for t in sorted(g["tags"]) if t in REGIONS and REGIONS[t] in LANG_REGIONS.get(lang, ())]
        if region:
            entry["g"] = region[0]
        main = g["rec"]
        first = main["s"].index(g["sense"]) if g.get("sense") in main["s"] else 0
        # a regional synonym of the main sense, that is a core word too and shares a meaning with it (camiseta, playera: T-shirt)
        ys = sorted({y for y, _, i in main.get("y", []) if i == first and y != L["d"] and core_words.get(y, set()) & core_words[d]}) if lang != "zh" else []
        if ys:
            entry["y"] = ys
        words.append(entry)
    total_ppb = round(total * PPB)
    credited_ppb = round(credited * PPB)

    # bands: by rank in the language's list; C2 runs to 98% coverage (computed on every ranked word)
    cum = credited_ppb
    cover_at = []
    for e in words:
        cum += e["n"]
        cover_at.append(cum / total_ppb)
    c2_end = next((i + 1 for i, c in enumerate(cover_at) if C2_MIN <= i + 1 <= C2_MAX and c >= C2_TARGET), None)
    ranked = len(words)  # every lemma the language's frequency list and Wiktionary give, up to the cap and its margin
    reached = c2_end is not None
    exhausted = len(words) < C2_MIN  # the frequency list runs out first (Hindi: wordfreq has only a small list)
    if c2_end is None:
        c2_end = min(len(words), C2_MAX)
    words = words[:c2_end]
    levels = []
    lo = 0
    for lid, hi in LEVELS:
        hi = c2_end if hi is None else min(hi, c2_end)
        band = words[lo:hi]
        glossed = sum(1 for e in band if e["m"]) / max(1, len(band))
        ok = bool(band) and (teach == "en" or glossed >= GLOSS_SHIP)
        shipped = [e for e in band if e["m"]] if ok else []
        levels.append({"id": lid, "from": lo + 1, "to": max(hi, lo), "glossed": round(glossed, 4) if band else 0, "shipped": ok, "words": shipped})
        lo = max(hi, lo)
    # coverage of what each level ships, cumulative (a level that does not ship covers nothing new)
    cum = credited_ppb
    out_levels = []
    for L in levels:
        for e in L["words"]:
            cum += e["n"]
        sets = []
        for i in range(0, len(L["words"]), SET_SIZE):
            chunk = L["words"][i : i + SET_SIZE]
            sets.append({"n": len(sets) + 1, "count": len(chunk), "first": chunk[0]["w"], "last": chunk[-1]["w"]})
        out_levels.append({"id": L["id"], "from": L["from"], "to": L["to"], "count": len(L["words"]), "glossed": L["glossed"], "shipped": L["shipped"], "coverage": round(cum / total_ppb, 4), "sets": sets})
    index = {
        "version": 1,
        "course": course,
        "learn": lang,
        "teach": teach,
        "total": total_ppb,
        "credited": credited_ppb,
        "names": round(R["names"] * PPB),
        "c2": {"target": C2_TARGET, "words": c2_end, "reached": reached, "exhausted": exhausted, "ranked": min(ranked, C2_MAX), "coverage": round(cover_at[c2_end - 1], 4)},
        "levels": out_levels,
        "excluded": excl_hashes,
    }
    base = OUT / course
    if base.exists():
        for f in sorted(base.rglob("*.json"), reverse=True):
            f.unlink()
    for L in levels:
        for i in range(0, len(L["words"]), SET_SIZE):
            chunk = L["words"][i : i + SET_SIZE]
            p = base / L["id"] / f"{i // SET_SIZE + 1:03d}.json"
            p.parent.mkdir(parents=True, exist_ok=True)
            p.write_text(dump({"version": 1, "course": course, "level": L["id"], "set": i // SET_SIZE + 1, "words": [{k: v for k, v in e.items() if k != "rank"} for e in chunk]}), encoding="utf-8")
    for d in sorted(base.iterdir()) if base.exists() else []:
        if d.is_dir() and not any(d.iterdir()):
            d.rmdir()
    base.mkdir(parents=True, exist_ok=True)
    (base / "index.json").write_text(json.dumps(index, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    return index


# ---------------------------------------------------------------- checking the committed files


def check() -> list[str]:
    errs: list[str] = []
    if not (OUT / "ATTRIBUTION.md").exists() or "CC BY-SA 4.0" not in (OUT / "ATTRIBUTION.md").read_text(encoding="utf-8"):
        errs.append("content/core-words/ATTRIBUTION.md is missing or names no CC BY-SA 4.0 licence")
    if not (OUT / "sources.json").exists():
        errs.append("content/core-words/sources.json is missing")
    all_courses = courses()
    built = [c for c in sorted(all_courses) if (OUT / c / "index.json").exists()]
    if not built:
        errs.append("no course has core words")
    for d in sorted(OUT.iterdir()):
        if d.is_dir() and d.name not in all_courses:
            errs.append(f"content/core-words/{d.name}: no such course")
    for course in built:  # a course without core words yet has no directory, and the page shows none
        base = OUT / course
        idx = read_json(base / "index.json")
        if [L["id"] for L in idx["levels"]] != [l for l, _ in LEVELS]:
            errs.append(f"{course}: levels are not A1 … C2")
            continue
        c2 = idx["c2"]["words"]
        if not (C2_MIN <= c2 <= C2_MAX) and not idx["c2"].get("exhausted"):
            errs.append(f"{course}: C2 ends at {c2}")
        if idx["c2"]["reached"] and idx["c2"]["coverage"] < C2_TARGET:
            errs.append(f"{course}: C2 said to reach {C2_TARGET:.0%} at {idx['c2']['coverage']}")
        prev_to = 0
        cum = idx["credited"]
        seen = set()
        excl = set(idx.get("excluded", []))
        for (lid, hi), L in zip(LEVELS, idx["levels"]):
            hi = c2 if hi is None else min(hi, c2)
            hi = max(hi, prev_to)
            if L["from"] != prev_to + 1 or L["to"] != hi:
                errs.append(f"{course} {lid}: ranks {L['from']}–{L['to']}, expected {prev_to + 1}–{hi}")
            prev_to = L["to"]
            files = sorted((base / lid).glob("*.json")) if (base / lid).exists() else []
            if not L["shipped"]:
                if files or L["count"]:
                    errs.append(f"{course} {lid}: not shipped, but has words")
                continue
            if len(files) != len(L["sets"]):
                errs.append(f"{course} {lid}: {len(files)} set files, index lists {len(L['sets'])}")
            n = 0
            last = None
            for i, f in enumerate(files, 1):
                s = read_json(f)
                ws = s["words"]
                if f.name != f"{i:03d}.json" or s["set"] != i or s["level"] != lid or s["course"] != course:
                    errs.append(f"{course} {f.name}: misnamed")
                if not 1 <= len(ws) <= SET_SIZE or (i < len(files) and len(ws) != SET_SIZE):
                    errs.append(f"{course} {lid}/{f.name}: {len(ws)} words")
                meta = L["sets"][i - 1] if i <= len(L["sets"]) else None
                if not meta or meta["count"] != len(ws) or meta["first"] != ws[0]["w"] or meta["last"] != ws[-1]["w"]:
                    errs.append(f"{course} {lid}/{f.name}: index entry does not match")
                for e in ws:
                    if not e.get("w") or not e.get("m") or not e.get("p") or not isinstance(e.get("n"), int) or e["n"] < 1:
                        errs.append(f"{course} {lid}/{f.name}: incomplete word {e}")
                    if e["p"] in ("name", "abbrev") and e["p"] == "name":
                        errs.append(f"{course}: proper noun {e['w']}")
                    if e["w"] in seen:
                        errs.append(f"{course}: {e['w']} twice")
                    seen.add(e["w"])
                    if word_hash(e["w"].split(" ", 1)[-1]) in excl or word_hash(e["w"]) in excl:
                        errs.append(f"{course}: {e['w']} is excluded")
                    if last is not None and e["n"] > last:
                        errs.append(f"{course} {lid}/{f.name}: {e['w']} is out of frequency order")
                    last = e["n"]
                    cum += e["n"]
                    n += 1
            if n != L["count"]:
                errs.append(f"{course} {lid}: {n} words, index says {L['count']}")
            if abs(cum / idx["total"] - L["coverage"]) > 0.00005:
                errs.append(f"{course} {lid}: coverage {cum / idx['total']:.4f}, index says {L['coverage']}")
            if idx["teach"] != "en" and L["glossed"] < GLOSS_SHIP:
                errs.append(f"{course} {lid}: shipped with {L['glossed']:.0%} glossed")
    return errs


def show(course: str, level: str, every: int = 1):
    base = OUT / course / level
    for f in sorted(base.glob("*.json")):
        for i, e in enumerate(read_json(f)["words"]):
            if i % every == 0:
                extra = " ".join(x for x in [e.get("r"), e.get("ro"), e.get("g"), "/".join(e.get("y", []))] if x)
                print(f"{e['w']}\t{e['p']}\t{e['m']}\t{extra}")


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("courses", nargs="*")
    ap.add_argument("--fetch", action="store_true")
    ap.add_argument("--check", action="store_true")
    ap.add_argument("--show", nargs="+")
    a = ap.parse_args()
    if a.check:
        errs = check()
        for e in errs[:50]:
            print(e, file=sys.stderr)
        sys.exit(1 if errs else 0)
    if a.show:
        show(a.show[0], a.show[1], int(a.show[2]) if len(a.show) > 2 else 1)
        return
    if a.fetch:
        fetch()
        return
    summary = build(a.courses)
    for c, idx in summary.items():
        cov = " ".join(f"{L['id']}:{L['coverage']:.1%}({L['count']}{'' if L['shipped'] else ' not shipped'}, glossed {L['glossed']:.0%})" for L in idx["levels"])
        print(f"{c:12} C2={idx['c2']['words']:>6} {'reached' if idx['c2']['reached'] else 'NOT reached'} {idx['c2']['coverage']:.2%} | {cov}")


if __name__ == "__main__":
    main()
