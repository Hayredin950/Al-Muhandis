#!/usr/bin/env python3
"""Import the hadith-kg route tables into Postgres for the Task J graph.

The profile tables (narrators, relations, statements) already come from
import-hadith-kg.py. This script adds the route-level tables the graph needs:

  kg_books        425 printed editions
  kg_hadiths      715,790 source records (slim: book, number, group)
  kg_sanads       577,024 transmission routes
  kg_route_paths  474,126 routes as one comma-separated narrator path each

The 4.4M-row position table would not fit a 1 GB Neon project, so routes are
stored as one compact path string per sanad (`kg_route_paths`). That keeps the
whole graph at roughly 228 MB and lets it live in its own Postgres.

Target database selection, highest priority first:

  1. --graph / --database-url
  2. GRAPH_DATABASE_URL  (the optional second Postgres used by the API)
  3. DATABASE_URL / /tmp/opencode/.alm-db-url

It is intentionally a separate script: the graph tables are large and only
change when the source file changes.
"""
from __future__ import annotations

import argparse
import csv
import os
import sqlite3
import subprocess
import sys

OUT = "/tmp/opencode/kg-graph"


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--sqlite", default="/tmp/opencode/hadith-kg.db")
    parser.add_argument(
        "--graph",
        dest="database_url",
        default=os.environ.get("GRAPH_DATABASE_URL", os.environ.get("DATABASE_URL", "")),
        help="Graph database URL. Defaults to GRAPH_DATABASE_URL, then DATABASE_URL.",
    )
    parser.add_argument("--skip-copy", action="store_true")
    args = parser.parse_args()

    if not args.database_url:
        url_file = os.environ.get("GRAPH_DATABASE_URL_FILE", "/tmp/opencode/.alm-graph-db-url")
        if os.path.exists(url_file):
            args.database_url = open(url_file).read().strip()
    if not args.database_url:
        url_file = "/tmp/opencode/.alm-db-url"
        if os.path.exists(url_file):
            args.database_url = open(url_file).read().strip()
    if not args.database_url and not args.skip_copy:
        sys.exit("GRAPH_DATABASE_URL or DATABASE_URL is required (or pass --skip-copy)")

    os.makedirs(OUT, exist_ok=True)
    con = sqlite3.connect(args.sqlite)
    cur = con.cursor()

    def cell(value: object) -> str:
        # Postgres text COPY: \N is NULL, anything else is literal text.
        if value is None:
            return "\\N"
        text = str(value).replace("\\", "\\\\").replace("\t", " ").replace("\n", " ").replace("\r", " ")
        return text

    def write_table(name: str, sql: str) -> None:
        with open(f"{OUT}/{name}.tsv", "w", newline="", encoding="utf-8") as fh:
            for row in cur.execute(sql):
                fh.write("\t".join(cell(value) for value in row) + "\n")

    print("books…", flush=True)
    write_table(
        "kg_books",
        "SELECT id, name, COALESCE(author_name,''), author_death_year, "
        "COALESCE(city,''), COALESCE(dar,''), COALESCE(tabaa,''), COALESCE(tasnif,'') "
        "FROM books ORDER BY id",
    )

    print("hadiths…", flush=True)
    write_table(
        "kg_hadiths",
        "SELECT id, book_id, COALESCE(no_inbook,''), COALESCE(group_id,0), COALESCE(type,'') "
        "FROM hadiths ORDER BY id",
    )

    print("sanads…", flush=True)
    write_table(
        "kg_sanads",
        "SELECT id,hadith_id,COALESCE(group_id,0),COALESCE(hukum,''),COALESCE(length,0) "
        "FROM sanads ORDER BY id",
    )

    print("route paths…", flush=True)
    with open(f"{OUT}/kg_route_paths.tsv", "w", newline="", encoding="utf-8") as fh:
        current: int | None = None
        parts: list[str] = []
        for sanad_id, rawi_id in cur.execute(
            "SELECT sanad_id, rawi_id FROM sanad_rawis "
            "WHERE rawi_id IS NOT NULL ORDER BY sanad_id, pos"
        ):
            if sanad_id != current:
                if current is not None:
                    fh.write(f"{current}\t{','.join(parts)}\n")
                current = sanad_id
                parts = []
            parts.append(str(rawi_id))
        if current is not None:
            fh.write(f"{current}\t{','.join(parts)}\n")

    if args.skip_copy:
        print("written to", OUT, flush=True)
        return

    print("creating tables…", flush=True)
    subprocess.run(
        [
            "psql", args.database_url, "-v", "ON_ERROR_STOP=1", "-c",
            """
            CREATE TABLE IF NOT EXISTS kg_books (
              id integer PRIMARY KEY,
              name text NOT NULL,
              author_name text NOT NULL DEFAULT '',
              author_death_year integer,
              city text NOT NULL DEFAULT '',
              dar text NOT NULL DEFAULT '',
              tabaa text NOT NULL DEFAULT '',
              tasnif text NOT NULL DEFAULT ''
            );
            CREATE TABLE IF NOT EXISTS kg_hadiths (
              id integer PRIMARY KEY,
              book_id integer NOT NULL,
              number text NOT NULL,
              group_id integer NOT NULL,
              type text NOT NULL DEFAULT ''
            );
            CREATE INDEX IF NOT EXISTS kg_hadiths_group_idx ON kg_hadiths (group_id);
            CREATE INDEX IF NOT EXISTS kg_hadiths_book_idx ON kg_hadiths (book_id);
            CREATE TABLE IF NOT EXISTS kg_sanads (
              id integer PRIMARY KEY,
              hadith_id integer NOT NULL,
              group_id integer NOT NULL,
              hukum text NOT NULL DEFAULT '',
              length integer NOT NULL DEFAULT 0
            );
            CREATE INDEX IF NOT EXISTS kg_sanads_group_idx ON kg_sanads (group_id);
            CREATE INDEX IF NOT EXISTS kg_sanads_hadith_idx ON kg_sanads (hadith_id);
            CREATE TABLE IF NOT EXISTS kg_route_paths (
              sanad_id integer PRIMARY KEY,
              path text NOT NULL
            );
            """,
        ],
        check=True,
    )

    for table, columns, path in [
        ("kg_books", "id,name,author_name,author_death_year,city,dar,tabaa,tasnif", f"{OUT}/kg_books.tsv"),
        ("kg_hadiths", "id,book_id,number,group_id,type", f"{OUT}/kg_hadiths.tsv"),
        ("kg_sanads", "id,hadith_id,group_id,hukum,length", f"{OUT}/kg_sanads.tsv"),
        ("kg_route_paths", "sanad_id,path", f"{OUT}/kg_route_paths.tsv"),
    ]:
        print(f"truncating + copying {table}…", flush=True)
        subprocess.run(
            ["psql", args.database_url, "-v", "ON_ERROR_STOP=1", "-c", f"TRUNCATE {table};"],
            check=True,
        )
        subprocess.run(
            ["psql", args.database_url, "-v", "ON_ERROR_STOP=1", "-c",
             f"\\copy {table} ({columns}) FROM '{path}'"],
            check=True,
        )

    subprocess.run(
        ["psql", args.database_url, "-v", "ON_ERROR_STOP=1", "-c",
         "ANALYZE kg_books; ANALYZE kg_hadiths; ANALYZE kg_sanads; ANALYZE kg_route_paths;"],
        check=True,
    )
    print("done", flush=True)


if __name__ == "__main__":
    main()
