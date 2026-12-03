#!/usr/bin/env python3
"""
Names and places: for each course, the places a learner of its language should know by name (countries,
capitals and cities, regions, rivers and mountains) and the most common men's names, women's names and surnames, built by
rule from open data (no AI, no hand-written lists). See content/names-places/ATTRIBUTION.md.

  Countries  Unicode CLDR 49 (cldr-localenames-full, cldr-core; Unicode licence): every country's name in
             every locale, CLDR's default names; which languages are official where (territoryInfo).
  Places     Wikidata (CC0): capitals, cities of 250,000 people or more, first-level regions, rivers and
             mountains, with their population, country and labels.
  Ranking    wordfreq 3.1.1 (CC BY-SA 4.0): how often a place's name occurs in the language.
  Names      official sources only: scripts/official-names.py, from content/names-places/official/. Their English
             equivalents come from English Wiktionary (CC BY-SA 4.0, kaikki.org).

  python3 scripts/names-places.py --fetch     download CLDR and query Wikidata into the cache, record checksums
  python3 scripts/names-places.py --fetch-labels bn   add one more language's labels to the cache and the record
  python3 scripts/names-places.py             build every course (needs the cache, wordfreq, core-words caches)
  python3 scripts/names-places.py --names     rewrite people's names only, from the committed extracts (no network, no
                                              wordfreq; the coverage figure is left as it is)
  python3 scripts/names-places.py --check     check the committed files (no network, no wordfreq)
"""
from __future__ import annotations

import argparse
import hashlib
import importlib.util
import json
import math
import re
import sys
import tarfile
import urllib.parse
import urllib.request
from collections import defaultdict
from pathlib import Path

HERE = Path(__file__).resolve().parent
_spec = importlib.util.spec_from_file_location("core_words", HERE / "core-words.py")
cw = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(cw)
_spec = importlib.util.spec_from_file_location("official_names", HERE / "official-names.py")
on = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(on)

ROOT = cw.ROOT
OUT = ROOT / "content" / "names-places"
CACHE = cw.CACHE
CLDR_VERSION = "49.0.0"
CLDR = {p: f"https://registry.npmjs.org/{p}/-/{p}-{CLDR_VERSION}.tgz" for p in ("cldr-localenames-full", "cldr-core")}
WIKIDATA = "https://query.wikidata.org/sparql"
SET_SIZE = 100
GLOSS_SHIP = 0.95
LABEL_LANGS = ["en", "es", "fr", "de", "pt", "ru", "ar", "hi", "zh-hans", "zh", "ja", "sw"]
# Labels fetched after the rest, each language in a file of its own, so the first files stay as recorded (--fetch-labels).
LATER_LABELS = ["bn", "id"]
CLDR_LOCALE = {"zh": "zh-Hans"}

QUERIES = {
    "capitals": """SELECT ?item ?iso (MAX(?p) AS ?pop) WHERE {
  ?country wdt:P31 wd:Q3624078; wdt:P297 ?iso; wdt:P36 ?item . OPTIONAL { ?item wdt:P1082 ?p }
} GROUP BY ?item ?iso""",
    "cities": """SELECT ?item ?iso (MAX(?p) AS ?pop) WHERE {
  ?item wdt:P1082 ?p . FILTER(?p >= 250000)
  ?item wdt:P31/wdt:P279* wd:Q515 . ?item wdt:P17 ?country . ?country wdt:P297 ?iso .
} GROUP BY ?item ?iso""",
    "regions": """SELECT ?item ?iso (MAX(?s) AS ?links) WHERE {
  ?country wdt:P31 wd:Q3624078; wdt:P297 ?iso; wdt:P150 ?item . ?item wikibase:sitelinks ?s .
} GROUP BY ?item ?iso""",
    "rivers": """SELECT ?item (SAMPLE(?i) AS ?iso) (MAX(?s) AS ?links) WHERE {
  ?item wdt:P31 wd:Q4022; wikibase:sitelinks ?s . FILTER(?s >= 60)
  OPTIONAL { ?item wdt:P17 ?c . ?c wdt:P297 ?i }
} GROUP BY ?item""",
    "mountains": """SELECT ?item (SAMPLE(?i) AS ?iso) (MAX(?s) AS ?links) WHERE {
  VALUES ?kind { wd:Q8502 wd:Q46831 } ?item wdt:P31 ?kind; wikibase:sitelinks ?s . FILTER(?s >= 70)
  OPTIONAL { ?item wdt:P17 ?c . ?c wdt:P297 ?i }
} GROUP BY ?item""",
}

# The glosses' frames, in each teaching language (interface text, drafted like the site's strings).
FRAMES = {
    "en": {"capital": "{name}: capital of {country}", "city": "{name}: city in {country}", "region": "{name}: region of {country}", "river": "{name}: river", "mountain": "{name}: mountain or range", "woman": "a woman's name", "man": "a man's name", "surname": "a surname", "reading": "{gloss}: {name}", "equiv": "{gloss} (≈ {name})", "from": "{gloss}, from {name}"},
    "es": {"capital": "{name}: capital de {country}", "city": "{name}: ciudad de {country}", "region": "{name}: región de {country}", "river": "{name}: río", "mountain": "{name}: montaña o cordillera", "woman": "nombre de mujer", "man": "nombre de hombre", "surname": "apellido", "reading": "{gloss}: {name}", "equiv": "{gloss} (≈ {name})", "from": "{gloss}, de {name}"},
    "fr": {"capital": "{name} : capitale de {country}", "city": "{name} : ville de {country}", "region": "{name} : région de {country}", "river": "{name} : fleuve ou rivière", "mountain": "{name} : montagne ou chaîne", "woman": "prénom féminin", "man": "prénom masculin", "surname": "nom de famille", "reading": "{gloss} : {name}", "equiv": "{gloss} (≈ {name})", "from": "{gloss}, de {name}"},
    "ar": {"capital": "{name}: عاصمة {country}", "city": "{name}: مدينة في {country}", "region": "{name}: منطقة في {country}", "river": "{name}: نهر", "mountain": "{name}: جبل أو سلسلة جبال", "woman": "اسم امرأة", "man": "اسم رجل", "surname": "اسم عائلة", "reading": "{gloss}: {name}", "equiv": "{gloss} (≈ {name})", "from": "{gloss}، من {name}"},
    "hi": {"capital": "{name}: {country} की राजधानी", "city": "{name}: {country} का शहर", "region": "{name}: {country} का क्षेत्र", "river": "{name}: नदी", "mountain": "{name}: पर्वत या पर्वतमाला", "woman": "स्त्री का नाम", "man": "पुरुष का नाम", "surname": "उपनाम (कुलनाम)", "reading": "{gloss}: {name}", "equiv": "{gloss} (≈ {name})", "from": "{gloss}, {name} से"},
    "zh": {"capital": "{name}：{country}首都", "city": "{name}：{country}城市", "region": "{name}：{country}地区", "river": "{name}：河流", "mountain": "{name}：山或山脉", "woman": "女子名", "man": "男子名", "surname": "姓氏", "reading": "{gloss}：{name}", "equiv": "{gloss}（≈ {name}）", "from": "{gloss}，源自 {name}"},
    "bn": {"capital": "{name}: রাজধানী ({country})", "city": "{name}: শহর ({country})", "region": "{name}: অঞ্চল ({country})", "river": "{name}: নদী", "mountain": "{name}: পর্বত বা পর্বতমালা", "woman": "মহিলার নাম", "man": "পুরুষের নাম", "surname": "পদবি", "reading": "{gloss}: {name}", "equiv": "{gloss} (≈ {name})", "from": "{gloss}, {name} থেকে"},
    "sw": {"capital": "{name}: mji mkuu wa {country}", "city": "{name}: mji wa {country}", "region": "{name}: eneo la {country}", "river": "{name}: mto", "mountain": "{name}: mlima au safu ya milima", "woman": "jina la mwanamke", "man": "jina la mwanamume", "surname": "jina la ukoo", "reading": "{gloss}: {name}", "equiv": "{gloss} (≈ {name})", "from": "{gloss}, kutoka {name}"},
    "id": {"capital": "{name}: ibu kota {country}", "city": "{name}: kota di {country}", "region": "{name}: wilayah di {country}", "river": "{name}: sungai", "mountain": "{name}: gunung atau pegunungan", "woman": "nama perempuan", "man": "nama laki-laki", "surname": "nama keluarga", "reading": "{gloss}: {name}", "equiv": "{gloss} (≈ {name})", "from": "{gloss}, dari {name}"},
    # The country in brackets, in the nominative: a Russian country name after "столица" would need its genitive.
    "ru": {"capital": "{name}: столица ({country})", "city": "{name}: город ({country})", "region": "{name}: регион ({country})", "river": "{name}: река", "mountain": "{name}: гора или горная цепь", "woman": "женское имя", "man": "мужское имя", "surname": "фамилия", "reading": "{gloss}: {name}", "equiv": "{gloss} (≈ {name})", "from": "{gloss}, от {name}"},
    # The country in brackets: in Portuguese most countries take an article (capital do Brasil, da França, de Angola).
    "pt": {"capital": "{name}: capital ({country})", "city": "{name}: cidade ({country})", "region": "{name}: região ({country})", "river": "{name}: rio", "mountain": "{name}: montanha ou cordilheira", "woman": "nome de mulher", "man": "nome de homem", "surname": "sobrenome / apelido (de família)", "reading": "{gloss}: {name}", "equiv": "{gloss} (≈ {name})", "from": "{gloss}, de {name}"},
}


def sha256(p: Path) -> str:
    return cw.sha256(p)


# ---------------------------------------------------------------- fetching


def sparql(query: str) -> dict:
    data = urllib.parse.urlencode({"query": query}).encode()
    req = urllib.request.Request(WIKIDATA, data=data, headers={"Accept": "application/sparql-results+json", "User-Agent": "open-data-word-lists/0.1", "Content-Type": "application/x-www-form-urlencoded"})
    with urllib.request.urlopen(req, timeout=180) as r:
        return json.load(r)


def fetch():
    (CACHE / "cldr").mkdir(parents=True, exist_ok=True)
    (CACHE / "wikidata").mkdir(parents=True, exist_ok=True)
    rec = {"cldr": {}, "wikidata": {}}
    for name, url in CLDR.items():
        p = CACHE / "cldr" / f"{name}-{CLDR_VERSION}.tgz"
        if not p.exists():
            urllib.request.urlretrieve(url, p)
        rec["cldr"][name] = {"url": url, "sha256": sha256(p)}
    items = set()
    for name, q in QUERIES.items():
        p = CACHE / "wikidata" / f"{name}.json"
        res = sparql(q)
        rows = sorted(({k: v["value"] for k, v in b.items()} for b in res["results"]["bindings"]), key=lambda r: r["item"])
        p.write_text(json.dumps(rows, ensure_ascii=False, sort_keys=True) + "\n", encoding="utf-8")
        items |= {r["item"].rsplit("/", 1)[1] for r in rows}
        rec["wikidata"][name] = {"query": q, "rows": len(rows), "sha256": sha256(p)}
    labels: dict[str, dict[str, str]] = defaultdict(dict)
    ids = sorted(items)
    for i in range(0, len(ids), 400):
        values = " ".join(f"wd:{x}" for x in ids[i : i + 400])
        langs = ", ".join(f'"{l}"' for l in LABEL_LANGS)
        res = sparql(f"SELECT ?item ?l WHERE {{ VALUES ?item {{ {values} }} ?item rdfs:label ?l . FILTER(LANG(?l) IN ({langs})) }}")
        for b in res["results"]["bindings"]:
            labels[b["item"]["value"].rsplit("/", 1)[1]][b["l"]["xml:lang"]] = b["l"]["value"]
    p = CACHE / "wikidata" / "labels.json"
    p.write_text(json.dumps(labels, ensure_ascii=False, sort_keys=True) + "\n", encoding="utf-8")
    rec["wikidata"]["labels"] = {"items": len(labels), "sha256": sha256(p)}
    rec["retrieved"] = "Wikidata Query Service; the cached results are what the build reads"
    OUT.mkdir(parents=True, exist_ok=True)
    (OUT / "sources.json").write_text(json.dumps(rec, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    for lang in LATER_LABELS:
        fetch_labels(lang)


def fetch_labels(lang: str):
    """One more language's labels, for the items already recorded; nothing else is fetched again."""
    rec = cw.read_json(OUT / "sources.json")
    ids = sorted(json.loads((CACHE / "wikidata" / "labels.json").read_text(encoding="utf-8")))
    labels: dict[str, str] = {}
    for i in range(0, len(ids), 400):
        values = " ".join(f"wd:{x}" for x in ids[i : i + 400])
        res = sparql(f'SELECT ?item ?l WHERE {{ VALUES ?item {{ {values} }} ?item rdfs:label ?l . FILTER(LANG(?l) = "{lang}") }}')
        for b in res["results"]["bindings"]:
            labels[b["item"]["value"].rsplit("/", 1)[1]] = b["l"]["value"]
    p = CACHE / "wikidata" / f"labels-{lang}.json"
    p.write_text(json.dumps(labels, ensure_ascii=False, sort_keys=True) + "\n", encoding="utf-8")
    rec["wikidata"][f"labels-{lang}"] = {"items": len(labels), "sha256": sha256(p)}
    (OUT / "sources.json").write_text(json.dumps(rec, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")


def check_sources():
    rec = cw.read_json(OUT / "sources.json")
    for name in CLDR:
        p = CACHE / "cldr" / f"{name}-{CLDR_VERSION}.tgz"
        if not p.exists() or sha256(p) != rec["cldr"][name]["sha256"]:
            sys.exit(f"{p}: missing or not the recorded file; run --fetch")
    for name, info in rec["wikidata"].items():
        p = CACHE / "wikidata" / f"{name}.json"
        if not p.exists() or sha256(p) != info["sha256"]:
            sys.exit(f"{p}: missing or not the recorded file; run --fetch")


def cldr_json(package: str, member: str):
    with tarfile.open(CACHE / "cldr" / f"{package}-{CLDR_VERSION}.tgz") as t:
        return json.load(t.extractfile(f"package/{member}"))


def territories(locale: str) -> dict[str, str]:
    loc = CLDR_LOCALE.get(locale, locale)
    return cldr_json("cldr-localenames-full", f"main/{loc}/territories.json")["main"][loc]["localeDisplayNames"]["territories"]


# ---------------------------------------------------------------- people's names (English Wiktionary)


def parse_names(lang: str):
    """The language's given names and surnames, with their gender, English equivalent and diminutive base."""
    out = {}
    for e in cw.stream(f"enwiktionary-{cw.LANG_NAME[lang]}"):
        if e.get("pos") != "name" or not e.get("word") or " " in e["word"]:
            continue
        kinds, equiv, base = set(), None, None
        first, person_first = True, False
        for s in e.get("senses") or []:
            g = " ".join(s.get("glosses") or [])
            tags = set(s.get("tags") or [])
            if tags & cw.EXCLUDE_TAGS:
                continue
            if re.search(r"\bsurname\b", g, re.I):
                kinds.add("surname")
            if first:  # a name whose first sense is a place, a month or anything but a person's name is left out
                person_first = bool(re.search(r"given name|surname|patronymic", g, re.I))
                first = False
            m = re.search(r"\b(female|feminine|male|masculine|unisex)\s+given name", g, re.I)
            if m:
                kinds.add({"female": "woman", "feminine": "woman", "male": "man", "masculine": "man"}.get(m.group(1).lower(), "unisex"))
            m = re.search(r"equivalent to English ([A-Z][\w'-]+)", g)
            if m and not equiv:
                equiv = m.group(1)
            m = re.search(r"diminutive of ([A-ZÀ-ÞА-ЯЁ][^\s,;:()]+)", g)
            if m and not base:
                base = m.group(1)
        if kinds:
            prev = out.setdefault(e["word"], {"kinds": [], "equiv": None, "base": None, "person": person_first})
            prev["kinds"] = sorted(set(prev["kinds"]) | kinds)
            prev["equiv"] = prev["equiv"] or equiv
            prev["base"] = prev["base"] or base
    return out


# ---------------------------------------------------------------- building


def label(labels, qid, lang):
    ls = labels.get(qid, {})
    if lang == "zh":
        return ls.get("zh-hans") or ls.get("zh")
    return ls.get(lang)


def build():
    check_sources()
    labels = json.loads((CACHE / "wikidata" / "labels.json").read_text(encoding="utf-8"))
    for lang in LATER_LABELS:
        for q, l in json.loads((CACHE / "wikidata" / f"labels-{lang}.json").read_text(encoding="utf-8")).items():
            labels[q][lang] = l
    wd = {n: json.loads((CACHE / "wikidata" / f"{n}.json").read_text(encoding="utf-8")) for n in QUERIES}
    info = cldr_json("cldr-core", "supplemental/territoryInfo.json")["supplemental"]["territoryInfo"]
    countries = {c: float(v.get("_population", 0)) for c, v in info.items() if re.fullmatch(r"[A-Z]{2}", c) and c not in ("ZZ", "EU", "EZ", "UN", "QO") and float(v.get("_population", 0)) >= 100_000}
    capital_of = {r["item"].rsplit("/", 1)[1]: r["iso"] for r in wd["capitals"]}
    all_courses = cw.courses()
    by_lang = defaultdict(list)
    for c, ci in all_courses.items():
        by_lang[ci["learn"]].append(c)
    summary = {}
    for lang in sorted(by_lang):
        print(f"names and places: {lang}…", file=sys.stderr)
        key = cw.wf_key_fn(lang)
        voc = cw.vocab(lang, key)

        def freq(text: str) -> float:
            toks = [key(t) for t in re.findall(r"[^\W\d_]+", text)] if lang not in ("zh", "ja") else [key(text)]
            fs = [voc.get(t, 0.0) for t in toks]
            return min(fs) if fs else 0.0

        own = {c for c, v in info.items() if c in countries and (v.get("languagePopulation", {}).get(lang, {}).get("_officialStatus") in ("official", "de_facto_official") or float(v.get("languagePopulation", {}).get(lang, {}).get("_populationPercent", 0)) >= 50)}
        names_l = territories(lang)
        # places: (group, sort key, kind, qid or ISO code, country ISO)
        items = []
        for c in countries:
            if c in names_l:
                items.append(("1" if c in own else "2", (-countries[c],) if c in own else (-freq(names_l[c]), -countries[c]), "country", c, c))
        caps = {}
        for r in wd["capitals"]:
            q = r["item"].rsplit("/", 1)[1]
            if r["iso"] in countries and label(labels, q, lang):
                caps[q] = r["iso"]
                if r["iso"] in own:
                    items.append(("1", (-countries[r["iso"]], 1), "capital", q, r["iso"]))
        city_rows = sorted(wd["cities"], key=lambda r: -float(r.get("pop", 0)))
        world = []
        for r in city_rows:
            q = r["item"].rsplit("/", 1)[1]
            lab = label(labels, q, lang)
            if not lab or r["iso"] not in countries or (q in caps and r["iso"] in own):
                continue
            pop = float(r.get("pop", 0))
            if r["iso"] in own:
                world.append(("3", (-pop,), "capital" if q in caps else "city", q, r["iso"]))
            elif pop >= 1_000_000 or q in caps:
                world.append(("3", (-(freq(lab) * 1e6 + math.log10(max(pop, 1)) / 10),), "capital" if q in caps else "city", q, r["iso"]))
        own_cities = [x for x in world if x[4] in own][:80]
        far_cities = sorted((x for x in world if x[4] not in own), key=lambda x: x[1])[:100]
        items += own_cities + far_cities
        feats = []
        for r in wd["regions"]:
            q = r["item"].rsplit("/", 1)[1]
            if r["iso"] in own and label(labels, q, lang) and countries.get(r["iso"], 0) >= 2_000_000:
                feats.append(("4", (-int(r["links"]),), "region", q, r["iso"]))
        feats = sorted(feats, key=lambda x: x[1])[:70]
        for kind in ("rivers", "mountains"):
            rows = [(("4", (-int(r["links"]),), kind[:-1], r["item"].rsplit("/", 1)[1], r.get("iso"))) for r in wd[kind] if label(labels, r["item"].rsplit("/", 1)[1], lang)]
            feats += sorted(rows, key=lambda x: x[1])[: 30 if kind == "rivers" else 20]
        items += feats
        items.sort(key=lambda x: (x[0], x[1], x[3]))
        for course in by_lang[lang]:
            summary[course] = write_course(course, all_courses[course], lang, items, labels, names_l, freq, voc, key)
    return summary


def people_lists(lang: str, teach: str) -> dict[str, list[dict]]:
    """A course's names, from the committed extracts (scripts/official-names.py): the most common first, at most 100 a list."""
    F = FRAMES[teach]
    equiv = on.equivalents(lang)
    out = {}
    for name in on.LISTS:
        gloss = F[{"men": "man", "women": "woman", "surnames": "surname"}[name]]
        words = []
        for x in on.names(lang, name):
            m, e = gloss, equiv.get(x["w"]) if name != "surnames" and teach == "en" else None
            if x.get("r"):  # a Chinese surname's reading
                m = F["reading"].format(gloss=gloss, name=x["r"])
            elif e and e["from"]:
                m = F["from"].format(gloss=gloss, name=e["from"])
            elif e:
                m = F["equiv"].format(gloss=gloss, name=e["equivalent"])
            words.append({"w": x["w"], "m": m, "k": {"men": "man", "women": "woman", "surnames": "surname"}[name], "n": x["n"]})
        out[name] = words
    return out


def set_files(course: str, name: str, words: list[dict]) -> list[dict]:
    return [{"version": 1, "course": course, "list": name, "set": i // SET_SIZE + 1, "words": words[i : i + SET_SIZE]} for i in range(0, len(words), SET_SIZE)]


def write_list(base_dir: Path, course: str, name: str, words: list[dict]) -> dict:
    sets = []
    for s in set_files(course, name, words):
        p = base_dir / name / f"{s['set']:03d}.json"
        p.parent.mkdir(parents=True, exist_ok=True)
        p.write_text(cw.dump(s), encoding="utf-8")
        sets.append({"n": s["set"], "count": len(s["words"]), "first": s["words"][0]["w"], "last": s["words"][-1]["w"]})
    return {"count": len(words), "sets": sets}


def write_names():
    """People's names only, from the committed extracts: every course's lists, and their entries in its index."""
    for course, ci in sorted(cw.courses().items()):
        base_dir = OUT / course
        idx_p = base_dir / "index.json"
        if not idx_p.exists():
            continue
        idx = cw.read_json(idx_p)
        for old in ["names", *on.LISTS]:
            for f in (base_dir / old).glob("*.json") if (base_dir / old).exists() else []:
                f.unlink()
            if (base_dir / old).exists():
                (base_dir / old).rmdir()
        people = people_lists(ci["learn"], ci["teach"])
        idx["lists"] = {"places": idx["lists"]["places"], **{name: write_list(base_dir, course, name, people[name]) for name in on.LISTS}}
        idx_p.write_text(json.dumps(idx, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")


def write_course(course, ci, lang, items, labels, names_l, freq, voc, key):
    teach = ci["teach"]
    F = FRAMES[teach]
    names_t = territories(teach)
    places, seen = [], set()
    groups = defaultdict(lambda: [0, 0])  # group -> [glossed, total]
    for group, _, kind, ref, iso in items:
        w = names_l.get(ref) if kind == "country" else label(labels, ref, lang)
        if not w or w in seen:
            continue
        seen.add(w)
        g = "countries" if kind == "country" else "features" if kind in ("region", "river", "mountain") else "cities"
        groups[g][1] += 1
        if kind == "country":
            m = names_t.get(ref)
        else:
            tl = label(labels, ref, teach)
            country = names_t.get(iso) if iso else None
            m = F[kind].format(name=tl, country=country) if tl and (country or kind in ("river", "mountain")) else None
            # A river or a range names no country: Wikidata gives one of several, and the Dnieper is not only Russia's.
        if not m:
            continue
        groups[g][0] += 1
        places.append({"w": w, "m": m, "k": kind, "g": g, "n": max(1, round(freq(w) * cw.PPB))})
    shipped_groups = {g for g, (ok, n) in groups.items() if g == "countries" or (n and ok / n >= GLOSS_SHIP)}
    places = [p for p in places if p["g"] in shipped_groups]
    people = people_lists(lang, teach)
    base_dir = OUT / course
    if base_dir.exists():
        for f in sorted(base_dir.rglob("*.json"), reverse=True):
            f.unlink()
    lists = {"places": write_list(base_dir, course, "places", places)}
    for name in on.LISTS:
        lists[name] = write_list(base_dir, course, name, people[name])
    # how much running text these names and places add to the core words (each of their word tokens counted once)
    core = cw.read_json(cw.OUT / course / "index.json") if (cw.OUT / course / "index.json").exists() else None
    cov = None
    if core and any(l["shipped"] for l in core["levels"]):
        toks = set()
        for x in places + [w for name in on.LISTS for w in people[name]]:
            toks |= {key(t) for t in (re.findall(r"[^\W\d_]+", x["w"]) if lang not in ("zh", "ja") else [x["w"]])}
        core_words = set()
        for l in core["levels"]:
            for s in l["sets"]:
                core_words |= {key(w["w"].split(" ")[-1]) for w in cw.read_json(cw.OUT / course / l["id"] / f"{s['n']:03d}.json")["words"]}
        added = sum(voc.get(t, 0.0) for t in toks - core_words)
        last = [l for l in core["levels"] if l["shipped"]][-1]
        without = (last["coverage"] * core["total"] - core["names"]) / core["total"]
        cov = {"core": round(without, 4), "withNamesPlaces": round(without + added * cw.PPB / core["total"], 4), "allProperNouns": last["coverage"]}
    index = {"version": 1, "course": course, "learn": lang, "teach": teach, "groups": {g: {"glossed": round(ok / n, 4) if n else 0, "total": n, "shipped": g in shipped_groups} for g, (ok, n) in sorted(groups.items())}, "lists": lists, "coverage": cov}
    base_dir.mkdir(parents=True, exist_ok=True)
    (base_dir / "index.json").write_text(json.dumps(index, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    return index


def check() -> list[str]:
    errs = on.check()
    att = OUT / "ATTRIBUTION.md"
    if not att.exists() or not all(s in att.read_text(encoding="utf-8") for s in ("CC0", "Unicode", "CC BY-SA 4.0")):
        errs.append("content/names-places/ATTRIBUTION.md is missing or does not credit Wikidata, CLDR and Wiktionary")
    elif missing := [s["credit"] for kinds in on.sources()["lists"].values() for s in kinds.values() if s["credit"] not in att.read_text(encoding="utf-8")]:
        errs.append(f"content/names-places/ATTRIBUTION.md lacks {len(missing)} credit lines, the first {missing[0]!r}")
    for course in sorted(cw.courses()):
        idx_p = OUT / course / "index.json"
        if not idx_p.exists():
            continue
        idx = cw.read_json(idx_p)
        if list(idx["lists"]) != ["places", *on.LISTS]:
            errs.append(f"{course}: its lists are {list(idx['lists'])}")
        people = people_lists(idx["learn"], idx["teach"])
        for name in on.LISTS:
            made = {f"{s['set']:03d}.json": cw.dump(s) for s in set_files(course, name, people[name])}
            there = {f.name: f.read_text(encoding="utf-8") for f in (OUT / course / name).glob("*.json")}
            if made != there:
                errs.append(f"{course} {name}: not what the official extracts make; run python3 scripts/names-places.py --names")
        for name, lst in idx["lists"].items():
            files = sorted((OUT / course / name).glob("*.json")) if (OUT / course / name).exists() else []
            if len(files) != len(lst["sets"]):
                errs.append(f"{course} {name}: {len(files)} files, index lists {len(lst['sets'])}")
            n, seen = 0, set()
            for i, f in enumerate(files, 1):
                ws = cw.read_json(f)["words"]
                meta = lst["sets"][i - 1] if i <= len(lst["sets"]) else None
                if not meta or meta["count"] != len(ws) or meta["first"] != ws[0]["w"] or meta["last"] != ws[-1]["w"] or len(ws) > SET_SIZE:
                    errs.append(f"{course} {name}/{f.name}: does not match the index")
                for w in ws:
                    if not w.get("w") or not w.get("m"):
                        errs.append(f"{course} {name}: incomplete {w}")
                    elif w["k"] in ("river", "mountain") and not w["m"].endswith(FRAMES[idx["teach"]][w["k"]].split("{name}")[1]):
                        errs.append(f"{course} {name}: {w['w']} says more than that it is a {w['k']}")
                    if w["w"] in seen:
                        errs.append(f"{course} {name}: {w['w']} twice")
                    seen.add(w["w"])
                    n += 1
            if n != lst["count"]:
                errs.append(f"{course} {name}: {n} words, index says {lst['count']}")
        if not idx["groups"].get("countries", {}).get("shipped"):
            errs.append(f"{course}: countries not shipped")
    return errs


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--fetch", action="store_true")
    ap.add_argument("--fetch-labels", metavar="LANG", choices=LATER_LABELS)
    ap.add_argument("--names", action="store_true")
    ap.add_argument("--check", action="store_true")
    a = ap.parse_args()
    if a.check:
        errs = check()
        for e in errs[:50]:
            print(e, file=sys.stderr)
        sys.exit(1 if errs else 0)
    if a.names:
        write_names()
        return
    if a.fetch:
        fetch()
        return
    if a.fetch_labels:
        fetch_labels(a.fetch_labels)
        return
    for c, idx in build().items():
        g = " ".join(f"{k}:{v['glossed']:.0%}{'' if v['shipped'] else ' (not shipped)'}" for k, v in idx["groups"].items())
        print(f"{c:12} places {idx['lists']['places']['count']:>4} names {sum(idx['lists'][x]['count'] for x in on.LISTS):>4} | {g} | {idx['coverage']}")


if __name__ == "__main__":
    main()
