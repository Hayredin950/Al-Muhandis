import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "wouter";
import { motion } from "framer-motion";
import {
  Users,
  Search,
  ChevronRight,
  Network,
  BookOpen,
  Info,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { PageHeader } from "@/components/page-header";
import {
  fetchNarrators,
  reliabilityTone,
  type NarratorSummary,
} from "@/lib/narrators";
import { narratorHref } from "@/lib/refs";

const GENERATION_ORDER = [
  "Prophet",
  "Companion",
  "Tabi'i",
  "Tabi' al-Tabi'in",
  "3rd Generation",
  "4th Generation",
  "5th Generation",
];

function NarratorCard({ narrator, index }: { narrator: NarratorSummary; index: number }) {
  const tone = reliabilityTone(narrator.reliability);
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: Math.min(index * 0.015, 0.25), duration: 0.25 }}
    >
      <Link href={narratorHref(narrator.id)}>
        <div className="group h-full rounded-xl border border-border bg-card p-4 transition-all hover:border-primary/40 hover:bg-accent/10">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-foreground group-hover:text-primary">
                {narrator.name}
              </p>
              <p
                className="mt-0.5 text-right text-base text-muted-foreground"
                dir="rtl"
                style={{ fontFamily: "'Amiri Quran', serif" }}
              >
                {narrator.nameArabic}
              </p>
              {narrator.kunya && (
                <p className="mt-0.5 text-[10px] text-muted-foreground">
                  Kunya: {narrator.kunya}
                  {narrator.kunyaSharedWith && narrator.kunyaSharedWith.length > 0 && (
                    <span className="ml-1 rounded border border-amber-500/30 bg-amber-500/10 px-1 py-0.5 text-[9px] text-amber-500">
                      shared
                    </span>
                  )}
                </p>
              )}
            </div>
            <ChevronRight className="mt-1 h-4 w-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-primary" />
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-1.5">
            <span
              className={cn(
                "rounded-full border px-2 py-0.5 text-[10px] font-medium",
                tone.bg,
                tone.text,
                tone.border,
              )}
            >
              {narrator.reliability}
            </span>
            <span className="rounded-full border border-border bg-muted/30 px-2 py-0.5 text-[10px] text-muted-foreground">
              {narrator.generation}
            </span>
            {narrator.diedAH != null && (
              <span className="text-[10px] text-muted-foreground">
                d. {narrator.diedAH} AH
              </span>
            )}
          </div>

          <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-muted-foreground">
            {narrator.notableFor ?? narrator.bio}
          </p>

          <div className="mt-3 flex items-center justify-between border-t border-border pt-2 text-[10px] text-muted-foreground">
            <span>{narrator.region}</span>
            <span className="font-mono">
              {narrator.hadithCount.toLocaleString()} records
            </span>
          </div>
        </div>
      </Link>
    </motion.div>
  );
}

export default function NarratorsPage() {
  const [query, setQuery] = useState("");
  const [generation, setGeneration] = useState("all");
  const [reliability, setReliability] = useState("all");

  const { data, isLoading, isError } = useQuery({
    queryKey: ["narrators"],
    queryFn: () => fetchNarrators(),
    staleTime: 10 * 60 * 1000,
  });

  const generations = useMemo(() => {
    const values = new Set(data?.generations ?? []);
    return [...values].sort(
      (a, b) =>
        (GENERATION_ORDER.indexOf(a) + 1 || 99) -
        (GENERATION_ORDER.indexOf(b) + 1 || 99),
    );
  }, [data?.generations]);

  const reliabilities = useMemo(
    () =>
      (data?.reliabilities ?? [])
        .filter((value) => value !== "Prophet" && value !== "Companion")
        .slice()
        .sort(),
    [data?.reliabilities],
  );

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return (data?.narrators ?? []).filter((narrator) => {
      if (generation !== "all" && narrator.generation !== generation) return false;
      if (reliability !== "all" && narrator.reliability !== reliability) return false;
      if (!needle) return true;
      return [
        narrator.name,
        narrator.nameArabic,
        narrator.kunya,
        narrator.laqab,
        narrator.region,
        narrator.notableFor,
        narrator.bio,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(needle);
    });
  }, [data?.narrators, generation, query, reliability]);

  const connected = filtered.filter((narrator) => narrator.hadithCount > 0).length;

  return (
    <div>
      <PageHeader
        eyebrow="Hadith science"
        title="Narrator Web"
        description={`${data?.total ?? 0} curated narrators with biographies, generation, death year, reliability, critic statements, teachers and students.`}
        icon={<Users className="h-4 w-4" />}
      >
        <p className="text-xs text-muted-foreground/80">
          {data ? `${data.total} entries` : "Loading"} · {connected} linked to imported
          records · source and limits recorded on the{" "}
          <Link href="/sources">
            <span className="text-primary hover:underline">Sources page</span>
          </Link>
          .
        </p>
      </PageHeader>

      <div className="mx-auto max-w-5xl px-4 py-6 sm:px-6">
      <div className="relative mb-3">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search by name, kunya, region, or notable role…"
          className="w-full rounded-xl border border-border bg-card py-2.5 pl-9 pr-4 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
        />
      </div>

      <div className="mb-5 flex flex-wrap gap-1.5">
        <button
          onClick={() => setGeneration("all")}
          className={cn(
            "rounded-full border px-3 py-1 text-xs transition-all",
            generation === "all"
              ? "border-primary bg-primary text-primary-foreground"
              : "border-border text-muted-foreground hover:text-foreground",
          )}
        >
          All generations
        </button>
        {generations.map((value) => (
          <button
            key={value}
            onClick={() => setGeneration(value)}
            className={cn(
              "rounded-full border px-3 py-1 text-xs transition-all",
              generation === value
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border text-muted-foreground hover:text-foreground",
            )}
          >
            {value}
          </button>
        ))}
      </div>

      {reliabilities.length > 1 && (
        <div className="mb-5 flex flex-wrap gap-1.5">
          <button
            onClick={() => setReliability("all")}
            className={cn(
              "rounded-full border px-3 py-1 text-xs transition-all",
              reliability === "all"
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border text-muted-foreground hover:text-foreground",
            )}
          >
            All grades
          </button>
          {reliabilities.map((value) => (
            <button
              key={value}
              onClick={() => setReliability(value)}
              className={cn(
                "rounded-full border px-3 py-1 text-xs transition-all",
                reliability === value
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border text-muted-foreground hover:text-foreground",
              )}
            >
              {value}
            </button>
          ))}
        </div>
      )}

      {isLoading && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 9 }).map((_, index) => (
            <div
              key={index}
              className="h-40 animate-pulse rounded-xl border border-border bg-card"
            />
          ))}
        </div>
      )}

      {isError && (
        <div className="rounded-xl border border-amber-500/25 bg-amber-500/5 p-5 text-sm text-amber-500">
          The narrator API is unavailable in this data mode. The curated biography
          dataset is still recorded in the repository; retry when the database and
          API are reachable.
        </div>
      )}

      {!isLoading && !isError && filtered.length === 0 && (
        <div className="rounded-xl border border-border bg-card p-8 text-center">
          <Info className="mx-auto mb-2 h-6 w-6 text-muted-foreground/50" />
          <p className="text-sm text-muted-foreground">
            No narrator matches those filters.
          </p>
        </div>
      )}

      {!isLoading && !isError && filtered.length > 0 && (
        <>
          <div className="mb-3 flex items-center gap-2 text-xs text-muted-foreground">
            <Network className="h-3.5 w-3.5" />
            {filtered.length} shown · sorted by linked records
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.map((narrator, index) => (
              <NarratorCard key={narrator.id} narrator={narrator} index={index} />
            ))}
          </div>
        </>
      )}

      <div className="mt-8 rounded-xl border border-border bg-muted/20 p-4">
        <div className="mb-1 flex items-center gap-2">
          <BookOpen className="h-3.5 w-3.5 text-primary" />
          <p className="text-xs font-semibold text-foreground">What this page does and does not claim</p>
        </div>
        <p className="text-xs leading-relaxed text-muted-foreground">
          Every biography and critic statement above is a curated study entry, and
          each jarh wa ta'dil line names the scholar who said it. “Records” counts
          rows whose narrator field names the person; later narrators may appear only
          inside chain text, which is labelled separately on their page. The full
          49,819-narrator graph from hadith-kg is not imported yet, so this is not
          presented as the complete rijāl corpus.
        </p>
      </div>
    </div>
    </div>
  );
}
