#!/usr/bin/env python3
"""Map our hadith rows to hadith-kg records and meaning groups (Task J).

Method (as specified): collection + number first, then a normalised Arabic
matn fallback, with a confidence score.

The number alone is not trusted. Our seven imported collections use a
different printed numbering from hadith-kg (a constant-looking offset appears
in Bukhari), so the number candidate must also pass the matn check. When the
number candidate fails the check but another record matches the matn, that
record wins and the row is marked `matn`.

Output: /tmp/opencode/kg-import/hadith-map.tsv
"""
from __future__ import annotations

import argparse
import collections
import csv
import os
import re
import sqlite3
import subprocess
import sys
import time

OUT = "/tmp/opencode/kg-import"

BOOK_BY_COLLECTION = {
    "bukhari": 1,
    "muslim": 2,
    "tirmidhi": 3,
    "abu-dawud": 4,
    "nasai": 5,
    "ibn-majah": 6,
    "malik": 8,
}

# Words that carry no discriminating power in a matn.
STOP = set(
    """النبي رسول الله قال قالت عن ابن بنت بن ابي ابو ان انه انها في من علي
    الي مع كان كانت قد هذا هذه ثم حتي كما وهو وهي ما لا يا ايها الذي التي
    ان رسول صلى عليه وسلم""".split()
)

MIN_TOKENS = 6
ACCEPT = 0.68


def tokens(text: str) -> list[str]:
    if not text:
        return []
    text = re.sub(r"[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]", "", text)
    text = re.sub(r"[أإآٱ]", "ا", text)
    text = text.replace("ى", "ي").replace("ئ", "ي").replace("ؤ", "و").replace("ة", "ه")
    text = re.sub(r"[^\w\u0600-\u06FF]+", " ", text)
    return [word for word in text.split() if len(word) >= 3]


def token_set(text: str) -> set[str]:
    return {word for word in tokens(text) if word not in STOP}


def export_our_hadiths(database_url: str, path: str) -> int:
    with open(path, "w", encoding="utf-8") as out:
        subprocess.run(
            [
                "psql",
                database_url,
                "-c",
                "COPY (SELECT id, collection_id, hadith_number, "
                "replace(arabic_text, E'\\n', ' ') FROM hadiths ORDER BY id) "
                "TO STDOUT WITH (FORMAT csv, DELIMITER E'\\t')",
            ],
            check=True,
            stdout=out,
        )
    return sum(1 for _ in open(path, encoding="utf-8"))


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--sqlite", default="/tmp/opencode/hadith-kg.db")
    parser.add_argument("--database-url", default=os.environ.get("DATABASE_URL", ""))
    parser.add_argument("--skip-copy", action="store_true")
    args = parser.parse_args()

    if not args.database_url:
        url_file = "/tmp/opencode/.alm-db-url"
        if os.path.exists(url_file):
            args.database_url = open(url_file).read().strip()
    if not args.database_url and not args.skip_copy:
        sys.exit("DATABASE_URL is required (or pass --skip-copy)")

    os.makedirs(OUT, exist_ok=True)
    our_path = f"{OUT}/our-hadiths.tsv"
    total = export_our_hadiths(args.database_url, our_path) if args.database_url else 0
    print(f"our hadiths: {total}", flush=True)

    our = collections.defaultdict(list)
    with open(our_path, encoding="utf-8", newline="") as fh:
        for parts in csv.reader(fh, delimiter="\t"):
            if len(parts) != 4:
                continue
            oid, collection, number, text = parts
            our[collection].append((int(oid), number, text))

    con = sqlite3.connect(args.sqlite)
    cur = con.cursor()

    rows: list[tuple[int, int, int, str, float]] = []
    stats = collections.Counter()

    for collection, items in our.items():
        book_id = BOOK_BY_COLLECTION.get(collection)
        if not book_id:
            stats[f"{collection}:no-source-book"] += len(items)
            continue

        print(f"indexing {collection} ({len(items)} records)…", flush=True)
        kg: dict[int, tuple[str, int, set[str]]] = {}
        by_number: dict[str, list[int]] = collections.defaultdict(list)
        inverted: dict[str, list[int]] = collections.defaultdict(list)
        for hid, no, group_id, taraf in cur.execute(
            "SELECT id, no_inbook, group_id, taraf_nass FROM hadiths WHERE book_id=?",
            (book_id,),
        ):
            toks = token_set(taraf or "")
            if len(toks) < MIN_TOKENS:
                continue
            kg[hid] = (str(no), group_id or 0, toks)
            by_number[str(no)].append(hid)
            for word in toks:
                if len(word) >= 4:
                    inverted[word].append(hid)
        inverted = {word: ids for word, ids in inverted.items() if len(ids) <= 1200}
        print(f"  source records: {len(kg)}", flush=True)

        started = time.time()
        for oid, number, text in items:
            ours = token_set(text)
            counts: collections.Counter[int] = collections.Counter()
            for word in ours:
                ids = inverted.get(word)
                if ids:
                    for hid in ids:
                        counts[hid] += 1

            number_candidates = set(by_number.get(number.strip(), []))
            candidates = list(number_candidates)
            for hid, _ in counts.most_common(30):
                if hid not in candidates:
                    candidates.append(hid)

            best_hid = None
            best_score = 0.0
            for hid in candidates:
                _no, _group, source_tokens = kg[hid]
                score = len(source_tokens & ours) / len(source_tokens)
                if score > best_score:
                    best_score = score
                    best_hid = hid

            if best_hid is None or best_score < ACCEPT:
                stats[f"{collection}:unmapped"] += 1
                continue

            method = "number+matn" if best_hid in number_candidates else "matn"
            _no, group_id, _tokens = kg[best_hid]
            rows.append((oid, best_hid, group_id, method, round(best_score, 4)))
            stats[f"{collection}:{method}"] += 1

        print(
            f"  mapped in {time.time() - started:.1f}s "
            f"({stats[f'{collection}:number+matn']} number+matn, "
            f"{stats[f'{collection}:matn']} matn, "
            f"{stats[f'{collection}:unmapped']} unmapped)",
            flush=True,
        )

    with open(f"{OUT}/hadith-map.tsv", "w", newline="", encoding="utf-8") as fh:
        writer = csv.writer(fh, delimiter="\t", quoting=csv.QUOTE_MINIMAL)
        for row in rows:
            writer.writerow(row)

    print(f"mapped {len(rows)} rows", flush=True)
    for key in sorted(stats):
        print(f"  {key}: {stats[key]}", flush=True)

    if args.skip_copy or not args.database_url:
        return

    subprocess.run(
        ["psql", args.database_url, "-v", "ON_ERROR_STOP=1", "-c", "TRUNCATE hadith_kg_map;"],
        check=True,
    )
    subprocess.run(
        [
            "psql", args.database_url, "-v", "ON_ERROR_STOP=1", "-c",
            f"\\copy hadith_kg_map (our_hadith_id,kg_hadith_id,kg_group_id,method,confidence) FROM '{OUT}/hadith-map.tsv'",
        ],
        check=True,
    )
    subprocess.run(
        ["psql", args.database_url, "-v", "ON_ERROR_STOP=1", "-c",
         "ANALYZE hadith_kg_map;"],
        check=True,
    )
    print("copied hadith_kg_map", flush=True)


if __name__ == "__main__":
    main()
