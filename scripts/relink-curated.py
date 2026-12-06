#!/usr/bin/env python3
"""Strictly re-link the curated study entries to imported corpus narrators.

The curated entries use short Arabic forms ("عمر بن الخطاب", "نافع مولى ابن
عمر"), while the corpus stores long lineage strings. Matching on all tokens
fails whenever the curated form adds or drops a nisba, and loose token matching
produced wrong links (e.g. "قاسم بن محمد" landing on an Ali lineage).

Rule used here:

1. Normalise Arabic: strip diacritics, unify alef/ya/ta-marbuta, drop only the
   connector words ibn/bint/ibn/ibna.
2. A curated form matches a corpus narrator only when its **first two tokens**
   are exactly the first two tokens of the corpus `name` or `nickname`.
3. At least half of the curated tokens must also occur in the corpus name or
   nickname (this permits a missing nisba, but never a different given name).
4. Among matches, prefer the highest token overlap, then the narrator with the
   most chains (from the imported `narrators.chain_count`).

The script clears every `curated_id` first, so a stale wrong link cannot
survive. It prints each link for review.
"""
from __future__ import annotations

import json
import os
import re
import sqlite3
import subprocess
import unicodedata

ARABIC_HONORIFICS = [
    "رضي الله عنه", "رضي الله عنها", "رضي الله عنهم", "رضى الله عنه",
    "رحمه الله", "رحمها الله", "رحمهم الله", "عليه السلام", "عليها السلام",
    "صلى الله عليه وسلم", "حفظه الله", "غفر الله له",
]
ENGLISH_HONORIFICS = [
    "may allah be pleased with him", "may allah be pleased with her",
    "may allah be pleased with them", "may allah have mercy on him",
    "may allah have mercy on her", "rahimahullah", "rahimahu allah",
    "hafizahullah", "sallallahu alayhi wa sallam", "alayhi as-salam",
    "peace be upon him",
]
# Only the nasab connectors are removed. Keeping عبد / الله / أبو / أم is
# essential: "عبد الله بن عمر" must not collapse to "عمر".
STOP = {"بن", "بنت", "ابن", "ابنة"}

# Hand-checked links where the short curated Arabic form is ambiguous and the
# chain-count tie-breaker picked a different person with the same first two
# names. Verified against the corpus death year and the full lineage:
#   عبد الوارث بن سعيد العنبري (d. 180) — not عبد الوارث بن سفيان (d. 395)
#   محمد بن إبراهيم بن الحارث التيمي (d. 119) — not محمد بن إبراهيم الأصبهاني (d. 381)
#   أبو بكر بن أبي شيبة = عبد الله بن محمد بن أبي شيبة العبسي (d. 235)
MANUAL = {
    "abd-al-warith": 5270,
    "muhammad-ibrahim-taymi": 6796,
    "abu-bakr-ibn-abi-shayba": 5049,
}


def normalize(value: str) -> list[str]:
    if not value:
        return []
    text = unicodedata.normalize("NFKD", value).lower()
    text = re.sub(r"\([^)]*\)", " ", text)
    for phrase in ENGLISH_HONORIFICS + ARABIC_HONORIFICS:
        text = text.replace(phrase, " ")
    text = re.sub(r"\b(?:ra|r\.a|r\.a\.|saw|as|a\.s)\b\.?", " ", text)
    text = re.sub(r"\bb\.\s*", " ibn ", text)
    text = re.sub(r"\b(?:bin|ibn)\b", " ibn ", text)
    text = re.sub(r"[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]", "", text)
    text = re.sub(r"[أإآٱ]", "ا", text)
    text = text.replace("ى", "ي").replace("ئ", "ي").replace("ؤ", "و").replace("ة", "ه")
    text = re.sub(r"[^\w\u0600-\u06FF\s]", " ", text)
    return [w for w in re.sub(r"\s+", " ", text).strip().split() if w not in STOP]


def is_arabic(value: str) -> bool:
    return bool(re.search(r"[\u0600-\u06FF]", value))


def stem(token: str) -> str:
    """Reduce a nisba to its root so "التيمي" matches the lineage "تيم"."""
    if token.startswith("ال") and len(token) > 3:
        token = token[2:]
    if len(token) > 3 and token.endswith("ي"):
        token = token[:-1]
    return token


def stems(tokens: list[str]) -> set[str]:
    return {stem(token) for token in tokens}


def positional(want: list[str], cand: list[str]) -> int:
    """Number of leading tokens that match in order (stems equal)."""
    n = 0
    for a, b in zip(want, cand):
        if stem(a) == stem(b):
            n += 1
        else:
            break
    return n


def main() -> None:
    database_url = os.environ.get("DATABASE_URL") or open("/tmp/opencode/.alm-db-url").read().strip()
    curated = json.load(open("/tmp/opencode/curated-narrators.json"))

    con = sqlite3.connect("/tmp/opencode/hadith-kg.db")
    con.row_factory = sqlite3.Row
    rows = con.execute("SELECT id,name,nickname FROM rawis").fetchall()

    info: dict[int, tuple[str, set[str], list[str], list[str]]] = {}
    by_prefix: dict[tuple[str, str], set[int]] = {}
    for row in rows:
        rid = row["id"]
        name_tokens = normalize(row["name"])
        nickname_tokens = normalize(row["nickname"])
        toks = set(name_tokens) | set(nickname_tokens)
        info[rid] = (row["name"], toks, name_tokens, nickname_tokens)
        for tokens in (name_tokens, nickname_tokens):
            if len(tokens) >= 2:
                by_prefix.setdefault((tokens[0], tokens[1]), set()).add(rid)

    # Chain counts come from Postgres, not the raw source, so the chosen
    # narrator is the same row the app serves.
    chain_counts: dict[int, int] = {}
    result = subprocess.run(
        ["psql", database_url, "-At", "-F", "\t", "-c",
         "SELECT id, COALESCE(chain_count,0) FROM narrators"],
        capture_output=True, text=True, check=True,
    )
    for line in result.stdout.splitlines():
        parts = line.split("\t")
        if len(parts) == 2:
            chain_counts[int(parts[0])] = int(parts[1])

    updates = []
    unmatched = []
    for entry in curated:
        raw_forms = [entry.get("nameArabic"), *(entry.get("nameNormalized") or [])]
        forms = [normalize(f) for f in raw_forms if f and is_arabic(f)]
        forms = [f for f in forms if len(f) >= 2]
        # Most specific first. A shorter alias ("محمد بن إبراهيم") would match
        # several narrators and let raw chain count pick the wrong one.
        forms.sort(key=len, reverse=True)
        best = None
        fallback = None
        for want in forms:
            prefix = (want[0], want[1])
            candidates = by_prefix.get(prefix, set())
            want_stems = stems(want)
            form_best = None
            for rid in candidates:
                name, toks, name_tokens, nickname_tokens = info[rid]
                overlap = len(want_stems & stems(list(toks)))
                ratio = overlap / len(want_stems)
                if ratio < 0.5:
                    continue
                count = chain_counts.get(rid, 0)
                # Lenient fallback: a kunya-style curated form ("ابن شهاب
                # الزهري") need not start the corpus row's lineage. Only used
                # when the strict positional pass finds nothing.
                fb_key = (ratio, count)
                if fallback is None or fb_key > fallback[0]:
                    fallback = (fb_key, rid, name)
                cand_best = None
                for cand in (name_tokens, nickname_tokens):
                    if not cand:
                        continue
                    pos = positional(want, cand)
                    if pos < 2:
                        continue
                    coverage = pos / len(want)
                    if coverage < 0.75:
                        continue
                    # Coverage first; then the narrator who actually appears in
                    # thousands of chains (this picks the canonical row over a
                    # short duplicate like "Umar ibn al-Khattab" with 0 chains);
                    # then the closest name length.
                    key = (coverage, count, pos, -abs(len(cand) - len(want)))
                    if cand_best is None or key > cand_best:
                        cand_best = key
                if cand_best is not None:
                    if form_best is None or cand_best > form_best[0]:
                        form_best = (cand_best, rid, name)
            if form_best is not None:
                # Keep evaluating the other forms and take the strongest
                # positional match overall. Stopping early let a generic
                # "Abdullah ibn ..." form beat the exact kunya "Abu Bakr
                # al-Siddiq" that identifies the right row.
                if best is None or form_best[0] > best[0]:
                    best = form_best
        if best is None:
            best = fallback
        if best is None:
            unmatched.append(entry["id"])
            continue
        updates.append((entry["id"], best[1], best[2]))

    # Apply the hand-checked overrides last so an automatic near-match can
    # never silently win.
    overrides = {
        curated_id: (curated_id, rid, info[rid][0])
        for curated_id, rid in MANUAL.items()
        if rid in info
    }
    updates = [overrides.get(update[0], update) for update in updates]
    present = {update[0] for update in updates}
    updates.extend(value for key, value in overrides.items() if key not in present)

    print(f"matched {len(updates)} / {len(curated)}")
    if unmatched:
        print("unmatched:", ", ".join(unmatched))
    if not updates:
        return

    with open("/tmp/opencode/kg-import/curated-relink.tsv", "w", encoding="utf-8") as fh:
        for curated_id, rid, _name in updates:
            fh.write(f"{curated_id}\t{rid}\n")

    sql = ["BEGIN;", "UPDATE narrators SET curated_id = NULL;"]
    for curated_id, rid, _name in updates:
        sql.append(f"UPDATE narrators SET curated_id = '{curated_id}' WHERE id = {rid};")
    sql.append("COMMIT;")
    subprocess.run(["psql", database_url, "-v", "ON_ERROR_STOP=1", "-c", "\n".join(sql)], check=True)

    for curated_id, rid, name in updates:
        print(f"  {curated_id} -> {rid} {name[:48]}")


if __name__ == "__main__":
    main()
