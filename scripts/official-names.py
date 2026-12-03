#!/usr/bin/env python3
"""
People's names from official sources only: for each language Lingua teaches, the 100 most common men's first
names, women's first names and surnames that a government body publishes under terms that allow reuse. See
content/names-places/ATTRIBUTION.md. Nothing here is written from memory or by AI.

  content/names-places/official/sources.json    each list's source, place, period, licence, credit, terms page and
                                                the day it was read; every original file's address and SHA-256
  content/names-places/official/extracts/*.csv  the rows the lists are made from, spelled as the source spells them

  python3 scripts/official-names.py --fetch     download the originals to the cache and compare their checksums
  python3 scripts/official-names.py --extract   write the extracts from the cached originals (needs openpyxl, xlrd)
  python3 scripts/names-places.py --names       rewrite the courses' lists from the committed extracts (no network)
  python3 scripts/names-places.py --check       check them (no network)

The cache is ~/.cache/lumenary-official-names (or $LUMENARY_OFFICIAL_NAMES_CACHE). www.ine.es does not send its
intermediate certificate (http://www.cert.fnmt.es/certs/ACCOMP.crt): if Python refuses it, put that certificate and
your system's in one file and name it in SSL_CERT_FILE.

Rules, by language (the same rules are in ATTRIBUTION.md):
  en  Every year's count for a spelling, 1996 to 2025, added up. Surnames: capitals to title case.
  es  Full first names ("José Luis" is one name) and first surnames, as INE ranks them. INE prints capitals without
      accents: each word takes the spelling, in Spanish letters, that most candidates proclaimed in the official
      gazette of 27 June 2023 have; a word no candidate has keeps none.
  fr  Births of 80 years, 1946 to 2025, added up; surnames, births of 1941 to 2000 (the file counts by decade).
      Spellings that differ only in accents are one name. Its spelling is the one most municipal councillors have
      (national register of elected officials). Surnames there are in capitals, which often leave accents off: the
      accented spelling is used when at least one holder in ten has it.
  pt, de  As published.
  ru  As published, capitals to title case; е and ё are counted as the census wrote them. Surnames are in the men's form.
  zh  Traditional characters to simplified by Unicode CLDR's Traditional-Simplified transform, one character at a
      time; two that become the same one are added up. The reading is CLDR's: Han-Latin/Names, then Han-Latin.
"""
from __future__ import annotations

import argparse
import csv
import hashlib
import io
import json
import os
import re
import sys
import unicodedata
import urllib.request
import zipfile
from collections import Counter, defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DIR = ROOT / "content" / "names-places" / "official"
EXTRACTS = DIR / "extracts"
CACHE = Path(os.environ.get("LUMENARY_OFFICIAL_NAMES_CACHE", Path.home() / ".cache" / "lumenary-official-names"))
LISTS = ["men", "women", "surnames"]
MAX = 100
KEEP = 120  # rows in an extract: a few beyond the list, so the cut can be seen


def sha256(p: Path) -> str:
    return hashlib.sha256(p.read_bytes()).hexdigest()


def read_rows(name: str) -> list[dict[str, str]]:
    with open(EXTRACTS / name, encoding="utf-8", newline="") as f:
        return list(csv.DictReader(f))


def sources() -> dict:
    return json.loads((DIR / "sources.json").read_text(encoding="utf-8"))


def bare(s: str) -> str:
    """Capitals without accents, as INE and the French registers print them (Ñ is a letter of its own)."""
    d = unicodedata.normalize("NFD", s.upper()).replace("Ñ", "Ñ")
    return unicodedata.normalize("NFC", "".join(c for c in d if unicodedata.category(c) != "Mn"))


def title(s: str) -> str:
    return re.sub(r"[^\W\d_]+", lambda m: m.group(0)[:1].upper() + m.group(0)[1:].lower(), s)


# ---------------------------------------------------------------- the lists, from the committed extracts


def spell_es(name: str, forms: dict[str, str]) -> str:
    return " ".join(forms.get(w, title(w)) for w in name.split())


def names(lang: str, kind: str) -> list[dict]:
    """The language's list, the most common first: {"w": name, "n": count, and for Chinese "r": its reading}."""
    f = f"{lang}-{kind}.csv"
    if not (EXTRACTS / f).exists():
        return []
    rows = [(r["name"], int(r["count"])) for r in read_rows(f)]
    reading: dict[str, str] = {}
    if lang == "en" and kind == "surnames" or lang == "ru":
        rows = [(title(n), c) for n, c in rows]
    elif lang == "es":
        forms = {r["word"]: r["spelling"] for r in read_rows("es-spellings.csv")}
        rows = [(spell_es(n, forms), c) for n, c in rows]
    elif lang == "fr":
        forms = {(r["kind"], r["key"]): r["spelling"] for r in read_rows("fr-spellings.csv")}
        total: Counter[str] = Counter()
        common: dict[str, Counter[str]] = defaultdict(Counter)
        for n, c in rows:
            total[bare(n)] += c
            common[bare(n)][n] += c
        rows = sorted(((title(forms.get(("surname" if kind == "surnames" else "first", k)) or common[k].most_common(1)[0][0]), c) for k, c in total.items()), key=lambda x: -x[1])
    elif lang == "zh":
        conv = {r["traditional"]: r for r in read_rows("zh-characters.csv")}
        merged: Counter[str] = Counter()
        for n, c in rows:
            s = "".join(conv[ch]["simplified"] for ch in n)
            merged[s] += c
            reading[s] = "".join(conv[ch]["reading"] for ch in n)
        rows = sorted(merged.items(), key=lambda x: -x[1])
    out = [{"w": unicodedata.normalize("NFC", n), "n": c} for n, c in rows[:MAX]]
    for x in out:
        if x["w"] in reading:
            x["r"] = title(reading[x["w"]])
    return out


def equivalents(lang: str) -> dict[str, dict[str, str]]:
    """English equivalents, from Wiktionary (CC BY-SA 4.0), of the first names that are on the lists."""
    return {r["name"]: r for r in read_rows("english-equivalents.csv") if r["lang"] == lang}


def check() -> list[str]:
    errs = []
    src = sources()
    listed = set()
    for lang, kinds in src["lists"].items():
        for kind, s in kinds.items():
            listed.add(f"{lang}-{kind}.csv")
            for field in ("publisher", "title", "url", "place", "period", "licence", "licenceUrl", "terms", "read", "credit", "about", "originals"):
                if not s.get(field):
                    errs.append(f"official names: {lang} {kind} has no {field}")
            for o in s.get("originals", []):
                if o not in src["originals"]:
                    errs.append(f"official names: {lang} {kind}: {o} has no recorded original")
            ns = names(lang, kind)
            if not 1 <= len(ns) <= MAX or any(x["n"] < y["n"] for x, y in zip(ns, ns[1:])) or len({x["w"] for x in ns}) != len(ns):
                errs.append(f"official names: {lang} {kind}: not a list of at most {MAX} different names, the most common first")
    for f in sorted(EXTRACTS.glob("*.csv")):
        if src["extracts"].get(f.name) != sha256(f):
            errs.append(f"official names: {f.name} is not the recorded extract")
        if re.fullmatch(r"\w\w-(men|women|surnames)\.csv", f.name) and f.name not in listed:
            errs.append(f"official names: {f.name} has no source")
    for f in src["extracts"]:
        if not (EXTRACTS / f).exists():
            errs.append(f"official names: {f} is missing")
    for lang, kinds in src["none"].items():
        for kind in kinds:
            if kind in src["lists"].get(lang, {}):
                errs.append(f"official names: {lang} {kind} is both listed and said to have no source")
    return errs


# ---------------------------------------------------------------- the originals


def fetch():
    src = sources()
    CACHE.mkdir(parents=True, exist_ok=True)
    bad = 0
    for name, o in src["originals"].items():
        p = CACHE / name
        if not p.exists():
            req = urllib.request.Request(o.get("archived") or o["url"], headers={"User-Agent": "Mozilla/5.0 (compatible; open-data-word-lists/0.1)"})
            with urllib.request.urlopen(req, timeout=300) as r:
                p.write_bytes(r.read())
        ok = sha256(p) == o["sha256"]
        bad += not ok
        print(f"{'same     ' if ok else 'DIFFERENT'} {name}")
    if bad:
        sys.exit("A source has published another file since. Read its terms again before recording it.")


def top(c: Counter, keep: int = KEEP) -> list[tuple[str, int]]:
    return sorted(c.items(), key=lambda x: -x[1])[:keep]


def write(name: str, header: list[str], rows):
    EXTRACTS.mkdir(parents=True, exist_ok=True)
    with open(EXTRACTS / name, "w", encoding="utf-8", newline="") as f:
        w = csv.writer(f, lineterminator="\n")
        w.writerow(header)
        w.writerows(rows)


def decoded(p: Path) -> str:
    b = p.read_bytes()
    try:
        return b.decode("utf-8-sig")
    except UnicodeDecodeError:
        return b.decode("cp1252")


def extract():
    import openpyxl
    import xlrd

    src = sources()
    for name, o in src["originals"].items():
        if not (CACHE / name).exists() or sha256(CACHE / name) != o["sha256"]:
            sys.exit(f"{CACHE / name}: missing or not the recorded file; run --fetch")

    def book(name):
        return openpyxl.load_workbook(CACHE / name, read_only=True)

    # English: the Office for National Statistics, England and Wales
    wb = book("babynames1996to2025.xlsx")
    for sheet, kind in (("Table_1", "women"), ("Table_2", "men")):
        c, cols = Counter(), None
        for r in wb[sheet].iter_rows(values_only=True):
            if r[0] == "Name":
                cols = [j for j, h in enumerate(r) if h and str(h).endswith("Count")]
            elif cols and r[0]:
                c[r[0]] = sum(r[j] for j in cols if isinstance(r[j], int))
        write(f"en-{kind}.csv", ["name", "count"], top(c))
    c, cols = Counter(), None
    for r in book("surnames1996to2025.xlsx")["Table 1"].iter_rows(values_only=True):
        if r[0] == "Rank":
            cols = [j for j, h in enumerate(r) if h == "Surname"]
        elif cols:
            for j in cols:
                if r[j] and isinstance(r[j + 1], int):
                    c[r[j]] += r[j + 1]
    write("en-surnames.csv", ["name", "count"], top(c))

    # Spanish: INE, and the official gazette's spellings
    wb, words = book("nombres_mas_frecuentes.xlsx"), []
    for sheet, kind in (("ESPAÑA_100_hombres", "men"), ("ESPAÑA_100_mujeres", "women")):
        rows = [(r[1], r[2]) for r in wb[sheet].iter_rows(values_only=True) if isinstance(r[0], int) and r[1]]
        write(f"es-{kind}.csv", ["name", "count"], rows)
        words += [w for n, _ in rows for w in n.split()]
    ws = xlrd.open_workbook(CACHE / "apellidos_mas_frecuentes.xls").sheet_by_name("ESPAÑA_100")
    rows = [(ws.cell_value(i, 1), int(ws.cell_value(i, 2))) for i in range(5, ws.nrows) if isinstance(ws.cell_value(i, 0), float) and ws.cell_value(i, 1)]
    write("es-surnames.csv", ["name", "count"], rows)
    words += [w for n, _ in rows for w in n.split()]
    forms: dict[str, Counter] = defaultdict(Counter)
    for p in re.findall(r"<p[^>]*>(\d+\.\s[^<]*)</p>", (CACHE / "BOE-A-2023-15066.xml").read_text(encoding="utf-8")):
        person = re.sub(r"^\d+\.\s", "", p).rstrip(". ")
        if person.upper() != person and "(" not in person:  # a party's name is in capitals, with its initials in brackets
            for w in person.split():
                if w.upper() != w and not re.search(r"[^a-záéíóúüñ'’-]", w.lower()):
                    forms[bare(w)][w] += 1
    out = []
    for w in dict.fromkeys(words):
        if forms.get(w):
            s, n = sorted(forms[w].items(), key=lambda x: (-x[1], x[0]))[0]
            out.append((w, s, n, sum(forms[w].values())))
    write("es-spellings.csv", ["word", "spelling", "candidates", "of"], out)

    # French: Insee, and the register of elected officials' spellings
    by = {"1": Counter(), "2": Counter()}
    with zipfile.ZipFile(CACHE / "prenoms-2025-nat_csv.zip") as z:
        for r in csv.DictReader(io.TextIOWrapper(z.open("prenoms-2025-nat.csv"), "utf-8-sig"), delimiter=";"):
            if r["periode"].isdigit() and 1946 <= int(r["periode"]) <= 2025 and not r["prenom"].startswith("_"):
                by[r["sexe"]][r["prenom"]] += int(r["valeur"])
    keys = {"first": set(), "surname": set()}
    for sex, kind in (("1", "men"), ("2", "women")):
        t: Counter[str] = Counter()
        for n, c in by[sex].items():
            t[bare(n)] += c
        keep = {k for k, _ in top(t)}
        keys["first"] |= keep
        write(f"fr-{kind}.csv", ["name", "count"], [(n, c) for n, c in sorted(by[sex].items(), key=lambda x: (-x[1], x[0])) if bare(n) in keep])
    sur: Counter[str] = Counter()
    with zipfile.ZipFile(CACHE / "noms2008nat_txt.zip") as z:
        for r in csv.DictReader(io.TextIOWrapper(z.open("noms2008nat_txt.txt"), "latin-1"), delimiter="\t"):
            if r["NOM"] != "AUTRES NOMS":
                sur[r["NOM"]] = sum(int(v) for k, v in r.items() if k != "NOM" and int(k[1:5]) >= 1941)
    write("fr-surnames.csv", ["name", "count"], top(sur))
    keys["surname"] = {bare(n) for n, _ in top(sur)}
    seen: dict[tuple[str, str], Counter] = defaultdict(Counter)
    for r in csv.DictReader(io.StringIO(decoded(CACHE / "elus-conseiller-municipal-cm.csv")), delimiter=";"):
        for kind, col in (("surname", "Nom de l'élu"), ("first", "Prénom de l'élu")):
            k = bare(r[col] or "")
            if k in keys[kind]:
                seen[(kind, k)][r[col].upper()] += 1
    out = []
    for (kind, k), c in sorted(seen.items()):
        total = sum(c.values())
        s, n = sorted(c.items(), key=lambda x: (-x[1], x[0]))[0]
        if kind == "surname":
            accented = [(x, v) for x, v in c.items() if x != k]
            best = max(accented, key=lambda x: x[1], default=None)
            if best and sum(v for _, v in accented) * 10 >= total:
                s, n = best
        out.append((kind, k, s, n, total))
    write("fr-spellings.csv", ["kind", "key", "spelling", "councillors", "of"], out)

    # Portuguese: the Institute of Registries and Notary
    for f, kind in (("nomesmasculino-2017.csv", "men"), ("nomesfeminino-2017.csv", "women")):
        rows = [(r["NOME"].strip(), int(r["TOTAL"])) for r in csv.DictReader(io.StringIO(decoded(CACHE / f)))]
        write(f"pt-{kind}.csv", ["name", "count"], rows[:KEEP])

    # German: the city of Duisburg; the Swiss Federal Statistical Office (language region 1 is the German-speaking one)
    rows = list(csv.DictReader(io.StringIO(decoded(CACHE / "RUF2025.csv")), delimiter=";"))
    for col, kind in (("M", "men"), ("W", "women")):
        write(f"de-{kind}.csv", ["name", "count"], [(r[f"Rufnamen_{col}"], int(r[f"Anzahl_{col}"])) for r in rows[:KEEP]])
    rows = [r for r in csv.DictReader(io.StringIO(decoded(CACHE / "nachnamen_sprachregion_2025.csv"))) if r["Sprachregion"] == "1" and r["RANG_SPRACHREG"].isdigit()]
    rows.sort(key=lambda r: int(r["RANG_SPRACHREG"]))
    write("de-surnames.csv", ["name", "count"], [(r["LASTNAME"], int(r["VALUE"])) for r in rows[:KEEP]])

    # Russian: Kazakhstan's census of 2021, Russians
    wb = book("kz_names_2021.xlsx")
    for sheet, kind in (("12", "men"), ("13", "women"), ("16", "surnames")):
        rows, on = [], False
        for r in wb[sheet].iter_rows(values_only=True, max_col=2):
            if r[0] == "Всего":
                on = True
            elif on and r[0] and len(rows) < KEEP:
                rows.append((r[0], int(r[1])))
        write(f"ru-{kind}.csv", ["name", "count"], rows)

    # Chinese: Taiwan's Ministry of the Interior (three age groups, added up), and Unicode CLDR's transforms
    tw: dict[str, int] = {}
    for r in csv.DictReader(io.StringIO(decoded(CACHE / "tw_surnames_112.csv"))):
        tw[r["lastname"]] = tw.get(r["lastname"], 0) + int(r["人口數"])
    rows = top(Counter(tw))
    write("zh-surnames.csv", ["name", "count"], rows)
    st, special, base = {}, {}, {}
    for line in (CACHE / "Simplified-Traditional.xml").read_text(encoding="utf-8").splitlines():
        if m := re.fullmatch(r"\s*(\S)([↔←])(\S);\s*", line):
            st.setdefault(m.group(3), m.group(1))
    for line in (CACHE / "Han-Latin-Names.xml").read_text(encoding="utf-8").splitlines():
        if m := re.fullmatch(r"\s*(?:\$startOfHanMarker\{\s*)?(\S)→(\S+);.*", line):
            special[m.group(1)] = m.group(2)
    for line in (CACHE / "Han-Latin.xml").read_text(encoding="utf-8").splitlines():
        if m := re.fullmatch(r"\s*(?:\[(\S+)\]|(\S))→(\S+);.*", line):
            for ch in m.group(1) or m.group(2):
                base.setdefault(ch, m.group(3))
    chars = list(dict.fromkeys(ch for n, _ in rows for ch in n))
    write("zh-characters.csv", ["traditional", "simplified", "reading"], [(ch, st.get(ch, ch), special.get(st.get(ch, ch)) or base[st.get(ch, ch)]) for ch in chars])

    # English equivalents of the first names on the lists, from Wiktionary, as the courses gave them before
    import importlib.util

    spec = importlib.util.spec_from_file_location("names_places", Path(__file__).resolve().parent / "names-places.py")
    np = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(np)
    out = []
    for lang in sorted(src["lists"]):
        if lang in ("en", "zh"):
            continue
        parsed = np.cw.cached(f"names3-{lang}", lambda lang=lang: np.parse_names(lang))
        done = set()
        for kind in ("men", "women"):
            for x in names(lang, kind):
                e = parsed.get(x["w"])
                if e and x["w"] not in done and ((e.get("equiv") and e["equiv"] != x["w"]) or e.get("base")):
                    done.add(x["w"])
                    out.append((lang, x["w"], e.get("equiv") or "", e.get("base") or ""))
    write("english-equivalents.csv", ["lang", "name", "equivalent", "from"], out)

    src["extracts"] = {f.name: sha256(f) for f in sorted(EXTRACTS.glob("*.csv"))}
    (DIR / "sources.json").write_text(json.dumps(src, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--fetch", action="store_true")
    ap.add_argument("--extract", action="store_true")
    ap.add_argument("--check", action="store_true")
    a = ap.parse_args()
    if a.fetch:
        fetch()
    if a.extract:
        extract()
    if a.check:
        errs = check()
        for e in errs:
            print(e, file=sys.stderr)
        sys.exit(1 if errs else 0)
    if not (a.fetch or a.extract):
        src = sources()
        for lang in src["lists"]:
            for kind in src["lists"][lang]:
                print(lang, kind, len(names(lang, kind)), ", ".join(x["w"] for x in names(lang, kind)[:8]))


if __name__ == "__main__":
    main()
