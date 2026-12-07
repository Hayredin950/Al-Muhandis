import { useState, useMemo, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Link, useLocation, useSearch as useWouterSearch } from "wouter";
import { useQuery } from "@tanstack/react-query";
import {
  Search,
  BookOpen,
  ScrollText,
  Loader2,
  Sparkles,
  Award,
  ChevronRight,
  ShieldCheck,
  Users,
} from "lucide-react";
import { useSearch, getSearchQueryKey } from "@workspace/api-client-react";
import { fetchNarrators, reliabilityTone } from "@/lib/narrators";
import { quranHref, hadithHref, narratorHref } from "@/lib/refs";
import { stripFootnoteMarkers } from "@/components/quran-footnotes";
import { cn } from "@/lib/utils";
import { PageHeader } from "@/components/page-header";

const basePath = import.meta.env.BASE_URL.replace(/\/$/, "");

const AI_DISCLAIMER =
  "AI-assisted answer. Not a fatwa. Verify with the cited sources.";

const GRADE_STYLES: Record<string, string> = {
  Sahih: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400",
  Hasan: "bg-blue-500/15 text-blue-600 dark:text-blue-400",
  "Da'if": "bg-amber-500/15 text-amber-600 dark:text-amber-400",
  Munkar: "bg-orange-500/15 text-orange-600 dark:text-orange-400",
  "Mawdu'": "bg-red-500/15 text-red-600 dark:text-red-400",
  Disputed: "bg-violet-500/15 text-violet-600 dark:text-violet-400",
  Unknown: "bg-muted text-muted-foreground",
};

type SearchType = "all" | "quran" | "hadith";
type SearchScope = SearchType | "narrators";
type GradeFilter = "all" | "Sahih" | "Hasan" | "Da'if";

interface Grader {
  name: string;
  verdict: string;
}

interface SearchHadith {
  id: number;
  collectionId: string;
  collectionName: string;
  hadithNumber: string;
  arabicText: string;
  translation: string;
  grade: string;
  gradeDetail?: string;
  gradeReason?: string;
  graders?: Grader[];
  narrator: string;
  topics: string[];
  score: number;
  snippet?: string;
  matchedTokens?: string[];
  alsoIn?: { collectionId: string; collectionName: string; hadithNumber: string }[];
}

interface SearchAyah {
  id: number;
  surahId: number;
  surahName: string;
  ayahNumber: number;
  arabicText: string;
  translation: string;
  score: number;
  snippet?: string;
  matchedTokens?: string[];
}

interface BestMatch {
  type: "quran" | "hadith";
  label: string;
  href: string;
  score: number;
  snippet: string;
  arabicText?: string;
  translation?: string;
  grade?: string;
  gradeDetail?: string;
  collectionName?: string;
  surahName?: string;
  ayahNumber?: number;
  hadithNumber?: string;
}

interface SearchResponse {
  query: string;
  ayahs: SearchAyah[];
  hadiths: SearchHadith[];
  total: number;
  bestMatch: BestMatch | null;
  method?: string;
  threshold?: number;
  candidateCount?: number;
  emptyReason?: string;
  suggestions?: string[];
  aiInsight: null;
  aiDisclaimer?: string;
}

const SEARCH_HISTORY_KEY = "search-history";
function loadSearchHistory(): string[] {
  try {
    return JSON.parse(localStorage.getItem(SEARCH_HISTORY_KEY) ?? "[]") as string[];
  } catch {
    return [];
  }
}
function saveSearchHistory(q: string) {
  try {
    const h = loadSearchHistory();
    const updated = [q, ...h.filter((x) => x !== q)].slice(0, 8);
    localStorage.setItem(SEARCH_HISTORY_KEY, JSON.stringify(updated));
  } catch {
    /* ignore */
  }
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** Highlight the matched query terms without re-rendering the whole matn. */
function Highlighted({ text, tokens }: { text: string; tokens?: string[] }) {
  const parts = useMemo(() => {
    const cleaned = (tokens ?? []).map((t) => t.trim()).filter((t) => t.length >= 2);
    if (cleaned.length === 0) return [text];
    const pattern = new RegExp(`(${cleaned.map(escapeRegExp).join("|")})`, "gi");
    return text.split(pattern);
  }, [text, tokens]);

  return (
    <>
      {parts.map((part, index) =>
        index % 2 === 1 ? (
          <mark
            key={index}
            className="rounded bg-primary/20 px-0.5 text-foreground"
          >
            {part}
          </mark>
        ) : (
          <span key={index}>{part}</span>
        ),
      )}
    </>
  );
}

function hasDisputedGrade(graders?: Grader[]): boolean {
  if (!graders || graders.length < 2) return false;
  const verdicts = new Set(graders.map((g) => g.verdict.trim().toLowerCase()));
  return verdicts.size > 1;
}

function GradeBadge({ hadith }: { hadith: SearchHadith }) {
  const disputed = hasDisputedGrade(hadith.graders);
  const label = disputed ? "Disputed" : hadith.grade;
  return (
    <span
      className={cn(
        "text-xs px-2 py-0.5 rounded-full font-medium",
        GRADE_STYLES[label] ?? GRADE_STYLES.Unknown,
      )}
    >
      {label}
    </span>
  );
}

/** Exact per-grader verdicts, e.g. "Al-Albani: Da'if". */
function GraderLine({ hadith }: { hadith: SearchHadith }) {
  const graders = hadith.graders ?? [];
  if (graders.length > 0) {
    return (
      <p className="text-[11px] text-muted-foreground mt-1.5">
        {graders.map((g) => `${g.name}: ${g.verdict}`).join(" · ")}
      </p>
    );
  }
  if (hadith.gradeDetail && hadith.gradeDetail !== hadith.grade) {
    return <p className="text-[11px] text-muted-foreground mt-1.5">{hadith.gradeDetail}</p>;
  }
  return null;
}

export default function SearchPage() {
  const wouterSearch = useWouterSearch();
  const [, setLocation] = useLocation();
  const params = new URLSearchParams(wouterSearch);
  const urlQuery = (params.get("q") ?? "").trim();
  const rawScope = params.get("scope") ?? "all";
  const urlScope: SearchScope = ["all", "quran", "hadith", "narrators"].includes(rawScope)
    ? (rawScope as SearchScope)
    : "all";

  const [submitted, setSubmitted] = useState(urlQuery);
  const [scope, setScope] = useState<SearchScope>(urlScope);
  const [gradeFilter, setGradeFilter] = useState<GradeFilter>("all");
  const [searchHistory, setSearchHistory] = useState<string[]>(loadSearchHistory);

  // The URL is the only source of truth for the query and scope. The header
  // omnibar writes `/search?q=&scope=`; this effect keeps the page in step when
  // the reader changes it there or uses Back/Forward.
  useEffect(() => {
    setSubmitted(urlQuery);
    setScope(urlScope);
    if (urlQuery.length >= 2) {
      saveSearchHistory(urlQuery);
      setSearchHistory(loadSearchHistory());
    }
    resetSummary();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [urlQuery, urlScope]);

  const type: SearchType = scope === "narrators" ? "all" : scope;

  const [summary, setSummary] = useState<string | null>(null);
  const [summaryCitations, setSummaryCitations] = useState<
    { label: string; text: string }[]
  >([]);
  const [summaryState, setSummaryState] = useState<"idle" | "loading" | "error">("idle");

  const { data, isFetching } = useSearch(
    { q: submitted, type },
    {
      query: {
        enabled: submitted.length >= 2 && scope !== "narrators",
        queryKey: getSearchQueryKey({ q: submitted, type }),
      },
    },
  );

  const { data: narratorResults, isFetching: narratorsFetching } = useQuery({
    queryKey: ["search-narrators", submitted],
    queryFn: () => fetchNarrators({ q: submitted }),
    enabled: submitted.length >= 2 && scope === "narrators",
    staleTime: 60_000,
    retry: 1,
  });

  const result = (data as unknown as SearchResponse | undefined) ?? undefined;

  const goSearch = (value: string, nextScope: SearchScope = scope) => {
    const trimmed = value.trim();
    if (trimmed.length < 2) return;
    saveSearchHistory(trimmed);
    setSearchHistory(loadSearchHistory());
    const next = new URLSearchParams();
    next.set("q", trimmed);
    if (nextScope !== "all") next.set("scope", nextScope);
    setLocation(`/search?${next.toString()}`);
  };

  const changeScope = (next: SearchScope) => {
    const nextParams = new URLSearchParams();
    if (submitted) nextParams.set("q", submitted);
    if (next !== "all") nextParams.set("scope", next);
    setLocation(`/search${nextParams.toString() ? `?${nextParams.toString()}` : ""}`);
  };

  const runSearch = (q: string) => goSearch(q);

  function resetSummary() {
    setSummary(null);
    setSummaryCitations([]);
    setSummaryState("idle");
  }

  const requestSummary = async () => {
    if (!result || result.total === 0 || summaryState === "loading") return;
    const citations = [
      ...result.ayahs.slice(0, 3).map((a) => ({
        label: `${a.surahName} ${a.surahId}:${a.ayahNumber}`,
        text: a.translation,
      })),
      ...result.hadiths.slice(0, 3).map((h) => ({
        label: `${h.collectionName} #${h.hadithNumber}`,
        text: h.translation,
      })),
    ].slice(0, 5);

    setSummaryState("loading");
    try {
      const response = await fetch(`${basePath}/api/search/summary`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query: result.query, citations }),
      });
      if (!response.ok) throw new Error(`summary failed (${response.status})`);
      const payload = (await response.json()) as {
        summary?: string;
        disclaimer?: string;
      };
      if (!payload.summary) throw new Error("empty summary");
      setSummary(payload.summary);
      setSummaryCitations(citations);
      setSummaryState("idle");
    } catch {
      setSummaryState("error");
    }
  };

  const SCOPES: { value: SearchScope; label: string }[] = [
    { value: "all", label: "All" },
    { value: "quran", label: "Quran" },
    { value: "hadith", label: "Hadith" },
    { value: "narrators", label: "Narrators" },
  ];

  const visibleHadiths =
    result?.hadiths.filter((h) => gradeFilter === "all" || h.grade === gradeFilter) ?? [];

  return (
    <div>
      <PageHeader
        eyebrow="Search"
        title="Unified Search"
        description="Search the Quran, hadith and narrators from the header box. This page reads the query from its URL."
        icon={<Search className="h-4 w-4" />}
      />
      <div className="mx-auto max-w-4xl px-4 py-6 sm:px-6" data-testid="search-page">
      <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-card/50 px-4 py-3">
          <div className="min-w-0">
            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
              Current search
            </p>
            <p className="truncate text-sm font-medium text-foreground" data-testid="search-current-query">
              {submitted ? `“${submitted}”` : "No query yet — use the header search box"}
            </p>
          </div>
          <span className="rounded-full border border-primary/25 bg-primary/10 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide text-primary">
            Scope: {scope}
          </span>
        </div>

        {!submitted && searchHistory.length > 0 && (
          <div className="mb-4">
            <div className="flex items-center justify-between mb-2">
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                Recent Searches
              </p>
              <button
                onClick={() => {
                  localStorage.removeItem(SEARCH_HISTORY_KEY);
                  setSearchHistory([]);
                }}
                className="text-[10px] text-muted-foreground hover:text-destructive transition-colors"
              >
                Clear
              </button>
            </div>
            <div className="flex flex-wrap gap-2">
              {searchHistory.map((h) => (
                <button
                  key={h}
                  onClick={() => runSearch(h)}
                  className="text-xs px-3 py-1.5 rounded-full border border-primary/20 bg-primary/5 text-primary hover:bg-primary/10 transition-all"
                >
                  {h}
                </button>
              ))}
            </div>
          </div>
        )}

        {!submitted && (
          <div className="mb-4">
            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2">
              Popular Topics
            </p>
            <div className="flex flex-wrap gap-2">
              {[
                "prayer",
                "charity",
                "patience",
                "fasting",
                "paradise",
                "marriage",
                "knowledge",
                "honesty",
                "death",
                "forgiveness",
                "tawakkul",
                "gratitude",
                "dua",
                "repentance",
                "parents",
                "kindness",
                "anger",
                "sleep",
              ].map((topic) => (
                <button
                  key={topic}
                  onClick={() => runSearch(topic)}
                  className="text-xs px-3 py-1.5 rounded-full border border-border text-muted-foreground hover:text-foreground hover:border-primary/40 hover:bg-accent/20 transition-all capitalize"
                >
                  {topic}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="flex gap-2 mb-6" data-testid="search-scope-row">
          {SCOPES.map(({ value, label }) => (
            <button
              key={value}
              onClick={() => changeScope(value)}
              data-testid={`search-scope-${value}`}
              className={cn(
                "px-3 py-1.5 rounded-lg text-xs font-medium transition-all",
                scope === value
                  ? "bg-primary text-primary-foreground"
                  : "bg-card border border-border text-muted-foreground hover:text-foreground",
              )}
            >
              {label}
            </button>
          ))}
        </div>

        {((isFetching && scope !== "narrators") ||
          (scope === "narrators" && narratorsFetching)) && (
          <div className="space-y-3" data-testid="search-loading" aria-busy="true">
            {[0, 1, 2].map((index) => (
              <div key={index} className="rounded-xl border border-border bg-card p-4">
                <div className="mb-2 h-3 w-1/3 animate-pulse rounded bg-muted" />
                <div className="mb-2 h-3 w-full animate-pulse rounded bg-muted" />
                <div className="h-3 w-4/5 animate-pulse rounded bg-muted" />
              </div>
            ))}
          </div>
        )}

        {scope === "narrators" && submitted.length >= 2 && !narratorsFetching && (
          <div className="space-y-3">
            {narratorResults && narratorResults.narrators.length > 0 ? (
              <>
                <p className="text-xs text-muted-foreground">
                  {narratorResults.narrators.length} narrator
                  {narratorResults.narrators.length === 1 ? "" : "s"} for "{submitted}"
                </p>
                {narratorResults.narrators.map((narrator) => {
                  const tone = reliabilityTone(narrator.reliability);
                  return (
                    <Link key={narrator.id} href={narratorHref(narrator.id)}>
                      <div className="flex items-start gap-3 rounded-xl border border-border bg-card p-4 transition-all hover:border-primary/40 hover:bg-accent/10">
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-teal-500/10 text-teal-500">
                          <Users className="h-4 w-4" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-semibold text-foreground">{narrator.name}</p>
                          <p className="mt-0.5 text-right text-sm text-muted-foreground" dir="rtl" style={{ fontFamily: "'Amiri Quran', serif" }}>
                            {narrator.nameArabic}
                          </p>
                          <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[10px]">
                            <span className={cn("rounded-full border px-2 py-0.5 font-medium", tone.bg, tone.text, tone.border)}>
                              {narrator.reliability}
                            </span>
                            <span className="rounded-full border border-border bg-muted/30 px-2 py-0.5 text-muted-foreground">
                              {narrator.generation}
                            </span>
                            <span className="text-muted-foreground">
                              {narrator.hadithCount.toLocaleString()} records
                            </span>
                          </div>
                        </div>
                        <ChevronRight className="mt-1 h-4 w-4 shrink-0 text-muted-foreground" />
                      </div>
                    </Link>
                  );
                })}
              </>
            ) : (
              <div className="rounded-xl border border-border bg-card/40 px-4 py-12 text-center">
                <Users className="mx-auto mb-3 h-8 w-8 text-muted-foreground opacity-40" />
                <p className="text-sm font-medium text-foreground">No strong match for "{submitted}"</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Try a full name or a kunya, or switch the scope back to All.
                </p>
                <div className="mt-3 flex flex-wrap justify-center gap-1.5">
                  {["Abu Hurairah", "Aisha", "Ibn Umar", "al-Zuhri"].map((suggestion) => (
                    <button
                      key={suggestion}
                      onClick={() => runSearch(suggestion)}
                      className="rounded-full border border-border px-2.5 py-1 text-[11px] text-muted-foreground hover:border-primary/40 hover:text-foreground"
                    >
                      {suggestion}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        <AnimatePresence>
          {scope !== "narrators" && result && !isFetching && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-8">
              {result.total > 0 ? (
                <>
                  <p className="text-xs text-muted-foreground">
                    {result.total} relevant result{result.total === 1 ? "" : "s"} for "
                    {result.query}"
                  </p>

                  {result.bestMatch && (
                    <BestMatchCard best={result.bestMatch} />
                  )}

                  <div className="rounded-xl border border-border bg-card/40 px-4 py-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-xs text-muted-foreground">
                        <Award className="w-3.5 h-3.5 text-primary" />
                        <span>{result.method}</span>
                      </div>
                      <button
                        onClick={requestSummary}
                        disabled={summaryState === "loading"}
                        className="inline-flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-lg bg-primary/10 text-primary hover:bg-primary/20 transition-all disabled:opacity-60"
                      >
                        {summaryState === "loading" ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Sparkles className="w-3.5 h-3.5" />
                        )}
                        Summarise these results (AI)
                      </button>
                    </div>
                    {summaryState === "error" && (
                      <p className="mt-2 text-[11px] text-muted-foreground">
                        The AI summary is unavailable right now. The retrieved sources above
                        stand on their own.
                      </p>
                    )}
                  </div>

                  {summary && (
                    <div className="rounded-xl border border-primary/20 bg-primary/5 p-5">
                      <div className="flex items-center gap-2 mb-3">
                        <Sparkles className="w-4 h-4 text-primary" />
                        <p className="text-sm font-semibold text-foreground">
                          AI-assisted summary
                        </p>
                        <span className="text-xs px-2 py-0.5 rounded-full bg-primary/10 text-primary">
                          AI
                        </span>
                      </div>
                      <p className="text-sm text-muted-foreground leading-relaxed whitespace-pre-line">
                        {summary}
                      </p>
                      <ol className="mt-3 space-y-1.5 border-t border-primary/20 pt-3">
                        {summaryCitations.map((citation, index) => (
                          <li key={citation.label} className="text-xs text-muted-foreground">
                            <span className="font-mono text-primary">[{index + 1}]</span>{" "}
                            <span className="font-medium text-foreground">{citation.label}</span>:{" "}
                            <span className="line-clamp-2">{citation.text}</span>
                          </li>
                        ))}
                      </ol>
                      <p className="mt-3 border-t border-primary/20 pt-2 text-[11px] font-medium text-amber-600 dark:text-amber-400">
                        {AI_DISCLAIMER}
                      </p>
                    </div>
                  )}

                  {result.ayahs.length > 0 && (
                    <section>
                      <div className="flex items-center gap-2 mb-3">
                        <BookOpen className="w-4 h-4 text-emerald-500" />
                        <p className="text-sm font-semibold text-foreground">
                          Quran ({result.ayahs.length})
                        </p>
                      </div>
                      <div className="space-y-3">
                        {result.ayahs.map((ayah) => (
                          <Link key={ayah.id} href={quranHref(ayah.surahId, ayah.ayahNumber)}>
                            <div className="p-4 rounded-xl border border-border bg-card hover:border-primary/40 hover:bg-accent/10 transition-all cursor-pointer">
                              <p
                                className="text-right mb-2"
                                dir="rtl"
                                style={{
                                  fontFamily: "'Amiri Quran', serif",
                                  fontSize: "1.15rem",
                                  lineHeight: 2,
                                }}
                              >
                                {ayah.arabicText.length > 110
                                  ? `${ayah.arabicText.slice(0, 110)}…`
                                  : ayah.arabicText}
                              </p>
                              <p className="text-sm text-muted-foreground leading-relaxed">
                                <Highlighted
                                  text={stripFootnoteMarkers(ayah.snippet ?? ayah.translation)}
                                  tokens={ayah.matchedTokens}
                                />
                              </p>
                              <p className="text-xs text-primary mt-2 flex items-center gap-1">
                                {ayah.surahName} · Verse {ayah.ayahNumber}
                                <ChevronRight className="w-3 h-3" />
                              </p>
                            </div>
                          </Link>
                        ))}
                      </div>
                    </section>
                  )}

                  {result.hadiths.length > 0 && (
                    <section>
                      <div className="flex items-center justify-between gap-2 mb-3 flex-wrap">
                        <div className="flex items-center gap-2">
                          <ScrollText className="w-4 h-4 text-amber-500" />
                          <p className="text-sm font-semibold text-foreground">
                            Hadith ({result.hadiths.length})
                          </p>
                        </div>
                        <div className="flex items-center gap-1.5">
                          {(["all", "Sahih", "Hasan", "Da'if"] as GradeFilter[]).map((g) => (
                            <button
                              key={g}
                              onClick={() => setGradeFilter(g)}
                              className={cn(
                                "text-xs px-2 py-1 rounded-lg border transition-all",
                                gradeFilter === g
                                  ? "bg-primary text-primary-foreground border-primary"
                                  : "border-border text-muted-foreground hover:text-foreground",
                              )}
                            >
                              {g === "all" ? "All" : g}
                            </button>
                          ))}
                        </div>
                      </div>
                      <div className="space-y-3">
                        {visibleHadiths.map((hadith) => (
                          <Link
                            key={hadith.id}
                            href={hadithHref(hadith.collectionId, hadith.hadithNumber)}
                          >
                            <div className="p-4 rounded-xl border border-border bg-card hover:border-primary/40 hover:bg-accent/10 transition-all cursor-pointer">
                              <div className="flex items-center gap-2 mb-2 flex-wrap">
                                <span className="text-xs font-semibold text-foreground">
                                  {hadith.collectionName}
                                </span>
                                <span className="text-xs text-muted-foreground font-mono">
                                  #{hadith.hadithNumber}
                                </span>
                                <GradeBadge hadith={hadith} />
                              </div>
                              <p className="text-sm text-muted-foreground leading-relaxed">
                                <Highlighted
                                  text={hadith.snippet ?? hadith.translation}
                                  tokens={hadith.matchedTokens}
                                />
                              </p>
                              <GraderLine hadith={hadith} />
                              {hadith.alsoIn && hadith.alsoIn.length > 0 && (
                                <p className="text-[11px] text-muted-foreground mt-1.5">
                                  Also narrated in:{" "}
                                  {hadith.alsoIn
                                    .map((a) => `${a.collectionName} #${a.hadithNumber}`)
                                    .join(", ")}
                                </p>
                              )}
                              <p className="text-xs text-primary mt-2 flex items-center gap-1">
                                Read narration
                                <ChevronRight className="w-3 h-3" />
                              </p>
                            </div>
                          </Link>
                        ))}
                        {visibleHadiths.length === 0 && (
                          <p className="text-xs text-muted-foreground text-center py-4">
                            No {gradeFilter} hadiths in these results.
                          </p>
                        )}
                      </div>
                    </section>
                  )}
                </>
              ) : (
                <div className="text-center py-16 px-4 rounded-xl border border-border bg-card/40">
                  <Search className="w-10 h-10 text-muted-foreground mx-auto mb-3 opacity-40" />
                  <p className="text-sm font-medium text-foreground">
                    No strong match for “{submitted}”
                  </p>
                  <p className="text-xs text-muted-foreground mt-1 max-w-md mx-auto">
                    {result.emptyReason ??
                      "Showing raw keyword matches would be noise, so none are shown."}
                  </p>
                  <ul className="text-xs text-muted-foreground mt-3 space-y-1">
                    {(result.suggestions && result.suggestions.length > 0
                      ? result.suggestions
                      : [
                          "Use two or more distinctive words from the text.",
                          "Try a Quran reference such as 2:255 or a collection number such as Bukhari 1.",
                          "Switch the scope to Quran, Hadith or Narrators.",
                        ]
                    ).map((s) => (
                      <li key={s}>• {s}</li>
                    ))}
                  </ul>
                  <div className="mt-4 flex flex-wrap justify-center gap-1.5">
                    {["patience", "mercy", "prayer", "Abu Hurairah"].map((suggestion) => (
                      <button
                        key={suggestion}
                        onClick={() => runSearch(suggestion)}
                        className="rounded-full border border-border px-2.5 py-1 text-[11px] text-muted-foreground hover:border-primary/40 hover:text-foreground"
                      >
                        {suggestion}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>

        {!submitted && (
          <div className="text-center py-16">
            <Search className="w-10 h-10 text-muted-foreground mx-auto mb-3 opacity-30" />
            <p className="text-sm text-muted-foreground">
              Enter a search term to explore Quran and Hadith
            </p>
            <p className="text-xs text-muted-foreground mt-1">
              Try: "patience", "prayer", "mercy", "fasting"
            </p>
          </div>
        )}
      </motion.div>
      </div>
    </div>
  );
}

function BestMatchCard({ best }: { best: BestMatch }) {
  const isQuran = best.type === "quran";
  return (
    <Link href={best.href}>
      <div className="relative overflow-hidden rounded-2xl border border-primary/30 bg-gradient-to-br from-primary/10 via-card to-card p-5 hover:border-primary/60 transition-all cursor-pointer">
        <div className="flex items-center gap-2 mb-3">
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wide text-primary">
            <ShieldCheck className="w-3.5 h-3.5" /> Best match
          </span>
          <span className="text-xs text-muted-foreground">{best.label}</span>
        </div>
        {best.arabicText && (
          <p
            className="text-right mb-3"
            dir="rtl"
            style={{ fontFamily: "'Amiri Quran', serif", fontSize: "1.3rem", lineHeight: 2 }}
          >
            {best.arabicText.length > 160
              ? `${best.arabicText.slice(0, 160)}…`
              : best.arabicText}
          </p>
        )}
        <p className="text-sm text-foreground leading-relaxed">
          {stripFootnoteMarkers(best.snippet || best.translation)}
        </p>
        <div className="mt-3 flex items-center gap-2 flex-wrap">
          {isQuran ? (
            <span className="text-xs px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 font-medium">
              Quran
            </span>
          ) : (
            <span className="text-xs px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-600 dark:text-amber-400 font-medium">
              Hadith
            </span>
          )}
          {best.grade && (
            <span
              className={cn(
                "text-xs px-2 py-0.5 rounded-full font-medium",
                GRADE_STYLES[best.grade] ?? GRADE_STYLES.Unknown,
              )}
            >
              {best.grade}
            </span>
          )}
          {best.gradeDetail && best.gradeDetail !== best.grade && (
            <span className="text-[11px] text-muted-foreground">{best.gradeDetail}</span>
          )}
          <span className="text-xs text-primary ml-auto flex items-center gap-1">
            Open <ChevronRight className="w-3 h-3" />
          </span>
        </div>
      </div>
    </Link>
  );
}
