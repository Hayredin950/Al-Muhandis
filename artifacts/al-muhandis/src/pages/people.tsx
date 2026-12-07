import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "wouter";
import { motion } from "framer-motion";
import { BookOpen, ChevronRight, Info, Search, Users } from "lucide-react";
import { cn } from "@/lib/utils";
import { fetchPeople, displayName, type PersonTier, type PersonSummary } from "@/lib/people";

const TIER_TABS: Array<{ key: PersonTier | "all"; label: string }> = [
  { key: "companion", label: "Companions" },
  { key: "tabii", label: "Successors" },
  { key: "madhhab_imam", label: "Imams of the schools" },
  { key: "hadith_compiler", label: "Hadith imams" },
  { key: "hadith_critic", label: "Critics" },
  { key: "grader", label: "Graders" },
  { key: "narrator", label: "Narrators" },
];

function initialTier(): PersonTier | "all" {
  if (typeof window === "undefined") return "companion";
  if (window.location.pathname.replace(/\/$/, "").endsWith("/people/narrators")) {
    return "narrator";
  }
  const value = new URLSearchParams(window.location.search).get("tier");
  return (TIER_TABS.find((tab) => tab.key === value)?.key ?? "companion") as PersonTier | "all";
}

function PersonCard({ person, index }: { person: PersonSummary; index: number }) {
  // One chip per distinct word: the tier appears once, and a role that merely
  // repeats the tier (in any casing or spacing) is not printed again.
  const seen = new Set<string>();
  const roleChips = [person.tier, ...person.roles]
    .map((role) => role.replace(/_/g, " ").trim())
    .filter((role) => {
      const key = role.toLowerCase();
      if (!key || key === "narrator" || seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .slice(0, 3);

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: Math.min(index * 0.012, 0.2), duration: 0.2 }}
    >
      <Link href={person.href}>
        <div className="group flex h-full flex-col rounded-xl border border-border bg-card p-4 transition-all hover:border-primary/40 hover:bg-accent/10">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-foreground group-hover:text-primary">
                {displayName(person.name, person.honorific)}
              </p>
              <p
                className="mt-0.5 truncate text-right text-base text-muted-foreground"
                dir="rtl"
                style={{ fontFamily: "'Amiri Quran', serif" }}
              >
                {person.nameArabic}
              </p>
            </div>
            <ChevronRight className="mt-1 h-4 w-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-primary" />
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-1.5">
            {roleChips.map((role, chipIndex) => (
              <span
                key={`${role}-${chipIndex}`}
                className={cn(
                  "rounded-full border px-2 py-0.5 text-[10px] font-medium capitalize",
                  chipIndex === 0
                    ? "border-primary/25 bg-primary/10 text-primary"
                    : "border-border bg-muted/30 text-muted-foreground",
                )}
              >
                {role}
              </span>
            ))}
            {person.diedAH != null ? (
              <span className="text-[10px] text-muted-foreground">d. {person.diedAH} AH</span>
            ) : null}
          </div>
          {person.region ? (
            <p className="mt-2 line-clamp-1 text-[11px] text-muted-foreground">{person.region}</p>
          ) : null}
        </div>
      </Link>
    </motion.div>
  );
}

export default function PeoplePage() {
  const [tier, setTier] = useState<PersonTier | "all">(initialTier);
  const [query, setQuery] = useState("");

  const { data, isLoading, isError } = useQuery({
    queryKey: ["people"],
    queryFn: fetchPeople,
    staleTime: 30 * 60 * 1000,
  });

  const active = useMemo(() => {
    if (!data) return null;
    if (tier === "all") {
      const people = data.tiers.flatMap((group) => group.people);
      return { ...data.tiers[0], key: "all" as const, label: "All people", description: "", count: people.length, people };
    }
    return data.tiers.find((group) => group.key === tier) ?? data.tiers[0];
  }, [data, tier]);

  const filtered = useMemo(() => {
    if (!active) return [];
    const needle = query.trim().toLowerCase();
    if (!needle) return active.people;
    return active.people.filter((person) =>
      [person.name, person.nameArabic, person.region ?? "", person.tier, ...person.roles]
        .join(" ")
        .toLowerCase()
        .includes(needle),
    );
  }, [active, query]);

  if (isLoading) {
    return (
      <div className="mx-auto max-w-5xl space-y-4 px-4 py-8 sm:px-6">
        {Array.from({ length: 3 }).map((_, index) => (
          <div key={index} className="h-32 animate-pulse rounded-xl border border-border bg-card" />
        ))}
      </div>
    );
  }

  if (isError || !data) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center sm:px-6">
        <p className="text-sm text-muted-foreground">The people directory could not be loaded.</p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 pb-20 sm:px-6">
      <div className="mb-1 flex items-center gap-2">
        <Users className="h-5 w-5 text-primary" />
        <h1 className="text-2xl font-bold text-foreground">People</h1>
      </div>
      <p className="mb-4 max-w-3xl text-sm leading-relaxed text-muted-foreground">
        One people model: Companions, Successors, the imams of the schools, the
        hadith imams, the critics and the graders. Each person keeps a primary
        tier and every role they hold. The Messenger ﷺ is a separate entity on the{" "}
        <Link href="/seerah">
          <span className="text-primary hover:underline">Seerah page</span>
        </Link>
        , never a narrator row.
      </p>

      <Link href="/seerah">
        <div className="mb-5 flex flex-wrap items-center gap-3 rounded-xl border border-primary/30 bg-primary/5 p-4 transition-colors hover:bg-primary/10">
          <BookOpen className="h-5 w-5 shrink-0 text-primary" />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-foreground">{data.seerah.title}</p>
            <p className="mt-0.5 text-[11px] leading-relaxed text-muted-foreground">{data.seerah.note}</p>
          </div>
          <ChevronRight className="h-4 w-4 shrink-0 text-primary" />
        </div>
      </Link>

      <div className="mb-3 flex flex-wrap gap-1.5">
        {TIER_TABS.map((tab) => {
          const group = data.tiers.find((item) => item.key === tab.key);
          return (
            <button
              key={tab.key}
              onClick={() => setTier(tab.key)}
              className={cn(
                "rounded-full border px-3 py-1 text-xs transition-all",
                tier === tab.key
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border text-muted-foreground hover:text-foreground",
              )}
            >
              {tab.label}
              {group ? <span className="ml-1 opacity-70">({group.count})</span> : null}
            </button>
          );
        })}
      </div>

      <div className="relative mb-5">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search by name, Arabic name, region, tier or role…"
          className="w-full rounded-xl border border-border bg-card py-2.5 pl-9 pr-4 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
        />
      </div>

      {active?.description ? (
        <div className="mb-4 flex items-start gap-2 rounded-lg border border-border bg-muted/20 p-3">
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-muted-foreground" />
          <p className="text-[11px] leading-relaxed text-muted-foreground">{active.description}</p>
        </div>
      ) : null}

      {active?.key === "companion" ? (
        <div className="mb-5">
          <p className="mb-2 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
            Companion groups
          </p>
          <div className="flex flex-wrap gap-1.5">
            {data.companionGroups.map((group) => (
              <span
                key={group.key}
                title={group.source}
                className="rounded-full border border-border bg-card px-2.5 py-1 text-[11px] text-muted-foreground"
              >
                {group.label}
              </span>
            ))}
          </div>
        </div>
      ) : null}

      {active?.key === "tabii" && (data.successorGroups?.length ?? 0) > 0 ? (
        <div className="mb-5">
          <p className="mb-2 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
            Successor groups
          </p>
          <div className="flex flex-wrap gap-1.5">
            {data.successorGroups?.map((group) => (
              <span
                key={group.key}
                title={group.source}
                className="rounded-full border border-border bg-card px-2.5 py-1 text-[11px] text-muted-foreground"
              >
                {group.label}
              </span>
            ))}
          </div>
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {filtered.map((person, index) => (
          <PersonCard key={`${person.kind}-${person.key}`} person={person} index={index} />
        ))}
      </div>

      {filtered.length === 0 ? (
        <p className="py-10 text-center text-sm text-muted-foreground">
          No person matches that search.
        </p>
      ) : null}

      <p className="mt-8 text-[10px] leading-relaxed text-muted-foreground/80">
        {data.source.name}: {data.source.description} Companions are shown with
        their honorific and a sourced note on the principle of their uprightness;
        they never receive a thiqa/saduq/da'if chip.
      </p>
    </div>
  );
}
