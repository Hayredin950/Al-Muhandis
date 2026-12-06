#!/usr/bin/env python3
"""Import the hadith-kg rijāl corpus into Postgres (Task I).

Source: emadjumaah/hadith-kg (CC-BY-4.0), built from the 2017 hadithdb dump
plus rawa_cat.csv. The SQLite file is not committed; pass its path.

What is imported
  * narrators            ~49.8k rows (name, kunya, nasab, rank, tabaqa,
                          death year, region, number of chains)
  * narrator_aliases     name, kunya, nasab and honourific-stripped forms
  * narrator_relations   teacher -> student pairs with chain counts
  * narrator_statements  critic + quote (the dataset records no book/page,
                          so the API keeps these out of sourced verdicts)

The 100 curated study entries stay canonical: each is matched to one corpus
row and linked through narrators.curated_id.
"""
from __future__ import annotations

import argparse
import csv
import json
import os
import re
import sqlite3
import subprocess
import sys
import unicodedata
from collections import Counter

OUT = "/tmp/opencode/kg-import"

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


def normalize(value: str) -> str:
    """Mirror artifacts/api-server/src/data/narrators.ts normalizeNarratorName."""
    if not value:
        return ""
    text = unicodedata.normalize("NFKD", value).lower()
    text = re.sub(r"\([^)]*\)", " ", text)
    for phrase in ENGLISH_HONORIFICS + ARABIC_HONORIFICS:
        text = text.replace(phrase, " ")
    text = re.sub(r"\b(?:ra|r\.a|r\.a\.|saw|as|a\.s)\b\.?", " ", text)
    text = re.sub(r"\bb\.\s*", " ibn ", text)
    text = re.sub(r"\bal[-'\s]+", "al ", text)
    text = re.sub(r"\b(?:bin|ibn)\b", "ibn", text)
    text = re.sub(r"[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]", "", text)
    text = re.sub(r"[أإآٱ]", "ا", text)
    text = text.replace("ى", "ي").replace("ئ", "ي").replace("ؤ", "و").replace("ة", "ه")
    text = re.sub(r"[^\w\u0600-\u06FF\s]", " ", text)
    return re.sub(r"\s+", " ", text).strip()


def generation_for(rank: str, tabaqa: int | None) -> str:
    if rank and ("صحابي" in rank or "صحابية" in rank):
        return "Companion"
    if tabaqa == 1:
        return "Companion"
    if tabaqa == 2:
        return "Tabi'i"
    if tabaqa == 3:
        return "Tabi' al-Tabi'in"
    if tabaqa and 4 <= tabaqa <= 12:
        return f"{tabaqa}th Generation"
    return "Unknown"


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--sqlite", default="/tmp/opencode/hadith-kg.db")
    parser.add_argument("--database-url", default=os.environ.get("DATABASE_URL", ""))
    parser.add_argument("--curated", default="/tmp/opencode/curated-narrators.json")
    parser.add_argument("--skip-copy", action="store_true")
    args = parser.parse_args()

    if not args.database_url:
        url_file = "/tmp/opencode/.alm-db-url"
        if os.path.exists(url_file):
            args.database_url = open(url_file).read().strip()
    if not args.database_url and not args.skip_copy:
        sys.exit("DATABASE_URL is required (or pass --skip-copy)")

    os.makedirs(OUT, exist_ok=True)
    con = sqlite3.connect(args.sqlite)
    con.row_factory = sqlite3.Row
    cur = con.cursor()

    print("counting chains per narrator…", flush=True)
    chain_counts = dict(
        cur.execute(
            "SELECT rawi_id, COUNT(DISTINCT sanad_id) FROM sanad_rawis GROUP BY rawi_id"
        ).fetchall()
    )

    print("loading critic statement counts…", flush=True)
    statement_counts = dict(
        cur.execute("SELECT rawi_id, COUNT(*) FROM aqwal GROUP BY rawi_id").fetchall()
    )

    print("writing narrators…", flush=True)
    narrators_all = cur.execute("SELECT * FROM rawis ORDER BY id").fetchall()
    narrators = []
    valid_ids = set()
    with open(f"{OUT}/narrators.tsv", "w", newline="", encoding="utf-8") as fh:
        writer = csv.writer(fh, delimiter="\t", quoting=csv.QUOTE_MINIMAL)
        for row in narrators_all:
            name = (row["name"] or row["nickname"] or "").strip()
            if not name:
                continue
            narrators.append(row)
            valid_ids.add(row["id"])
            rank = (row["rank"] or "").strip()
            # "أصحاب ابن عيينة" means the companions *of a teacher*, not a
            # Companion of the Prophet. Only tabaqa 1 or a standalone صحابي/صحابة
            # wording counts.
            companion = row["tabaka"] == 1 or re.search(r"(^|[^أ])صحاب", rank) is not None
            place = (row["iqama"] or row["death_place"] or "").strip()
            writer.writerow([
                row["id"],
                name,
                name,
                row["birth_year"] if row["birth_year"] is not None else "\\N",
                row["death_year"] if row["death_year"] is not None else "\\N",
                place,
                rank or "Unknown",
                rank or "Unknown",
                "{}",
                row["id"],
                (row["nickname"] or "").strip(),
                "",
                rank,
                row["tabaka"] if row["tabaka"] is not None else "\\N",
                "t" if companion else "f",
                "t" if row["is_stub"] else "f",
                chain_counts.get(row["id"], 0),
                statement_counts.get(row["id"], 0),
                "hadith-kg",
            ])

    print("writing aliases…", flush=True)
    seen_alias = set()
    alias_rows = []
    for row in narrators:
        forms = [
            ("name", row["name"]),
            ("kunya", row["nickname"]),
            ("nasab", row["nasab"]),
        ]
        for kind, value in forms:
            if not value:
                continue
            alias = value.strip()
            normalized = normalize(alias)
            if not normalized or (row["id"], normalized) in seen_alias:
                continue
            seen_alias.add((row["id"], normalized))
            alias_rows.append((row["id"], alias, normalized, kind))
    with open(f"{OUT}/aliases.tsv", "w", newline="", encoding="utf-8") as fh:
        writer = csv.writer(fh, delimiter="\t", quoting=csv.QUOTE_MINIMAL)
        writer.writerows(alias_rows)

    print("writing teacher/student relations…", flush=True)
    pairs = cur.execute(
        """
        SELECT b.rawi_id AS teacher, a.rawi_id AS student, COUNT(*) AS n
        FROM sanad_rawis a
        JOIN sanad_rawis b ON a.sanad_id = b.sanad_id AND b.pos = a.pos + 1
        WHERE a.rawi_id IS NOT NULL AND b.rawi_id IS NOT NULL
        GROUP BY b.rawi_id, a.rawi_id
        """
    )
    relation_count = 0
    with open(f"{OUT}/relations.tsv", "w", newline="", encoding="utf-8") as fh:
        writer = csv.writer(fh, delimiter="\t", quoting=csv.QUOTE_MINIMAL)
        for teacher, student, n in pairs:
            if teacher not in valid_ids or student not in valid_ids:
                continue
            writer.writerow([teacher, student, n, "hadith-kg"])
            relation_count += 1

    print("writing critic statements…", flush=True)
    statement_rows = 0
    with open(f"{OUT}/statements.tsv", "w", newline="", encoding="utf-8") as fh:
        writer = csv.writer(fh, delimiter="\t", quoting=csv.QUOTE_MINIMAL)
        query = cur.execute(
            """
            SELECT q.rawi_id, a.name AS critic, q.qawl
            FROM aqwal q JOIN alems a ON a.id = q.alem_id
            WHERE q.rawi_id IS NOT NULL AND q.qawl IS NOT NULL AND q.qawl != ''
            """
        )
        for rawi_id, critic, quote in query:
            if rawi_id not in valid_ids:
                continue
            writer.writerow([rawi_id, critic, quote, "", "", "", "hadith-kg"])
            statement_rows += 1

    # Match curated study entries to corpus rows by any normalised alias.
    curated_map = {}
    if os.path.exists(args.curated):
        curated = json.load(open(args.curated))
        by_normalized = {}
        for row in narrators:
            for value in (row["name"], row["nickname"], row["nasab"]):
                if value:
                    key = normalize(value)
                    if key and key not in by_normalized:
                        by_normalized[key] = row["id"]
        for entry in curated:
            for value in [entry["name"], entry["nameArabic"], entry["kunya"], *entry["nameNormalized"]]:
                key = normalize(value or "")
                if key and key in by_normalized:
                    curated_map[entry["id"]] = by_normalized[key]
                    break
        with open(f"{OUT}/curated-map.tsv", "w", encoding="utf-8") as fh:
            for curated_id, narrator_id in curated_map.items():
                fh.write(f"{curated_id}\t{narrator_id}\n")
        print(f"matched {len(curated_map)} of {len(curated)} curated entries", flush=True)

    print(
        f"narrators={len(narrators)} aliases={len(alias_rows)} "
        f"relations={relation_count} statements={statement_rows}",
        flush=True,
    )

    if args.skip_copy:
        return

    print("clearing old rows…", flush=True)
    subprocess.run(
        [
            "psql", args.database_url, "-v", "ON_ERROR_STOP=1", "-c",
            "TRUNCATE hadith_isnad, narrator_statements, narrator_relations, "
            "narrator_aliases, narrators RESTART IDENTITY;",
        ],
        check=True,
    )

    print("COPY narrators…", flush=True)
    subprocess.run(
        [
            "psql", args.database_url, "-v", "ON_ERROR_STOP=1", "-c",
            f"\\copy narrators (id,name,name_arabic,birth_year,death_year,location,reliability,grade,heard_from,external_id,nickname,laqab,rank,tabaqa,is_companion,is_stub,chain_count,statement_count,source_id) FROM '{OUT}/narrators.tsv'",
        ],
        check=True,
    )
    subprocess.run(
        ["psql", args.database_url, "-v", "ON_ERROR_STOP=1", "-c",
         "SELECT setval('narrators_id_seq', (SELECT max(id) FROM narrators));"],
        check=True,
    )

    print("COPY aliases…", flush=True)
    subprocess.run(
        ["psql", args.database_url, "-v", "ON_ERROR_STOP=1", "-c",
         f"\\copy narrator_aliases (narrator_id,alias,normalized,kind) FROM '{OUT}/aliases.tsv'"],
        check=True,
    )

    print("COPY relations…", flush=True)
    subprocess.run(
        ["psql", args.database_url, "-v", "ON_ERROR_STOP=1", "-c",
         f"\\copy narrator_relations (teacher_id,student_id,chain_count,source_id) FROM '{OUT}/relations.tsv'"],
        check=True,
    )

    print("COPY statements…", flush=True)
    subprocess.run(
        ["psql", args.database_url, "-v", "ON_ERROR_STOP=1", "-c",
         f"\\copy narrator_statements (narrator_id,critic,quote,verdict,source_book,source_page,source_id) FROM '{OUT}/statements.tsv'"],
        check=True,
    )

    if curated_map:
        print("linking curated entries…", flush=True)
        with open(f"{OUT}/curated-map.tsv", encoding="utf-8") as fh:
            for line in fh:
                curated_id, narrator_id = line.rstrip("\n").split("\t")
                subprocess.run(
                    ["psql", args.database_url, "-v", "ON_ERROR_STOP=1", "-c",
                     f"UPDATE narrators SET curated_id = '{curated_id}' WHERE id = {int(narrator_id)};"],
                    check=True,
                )

    print("done", flush=True)


if __name__ == "__main__":
    main()
