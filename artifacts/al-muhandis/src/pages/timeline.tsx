import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "wouter";
import { ArrowLeftRight, CalendarDays, Info, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { fetchMeeting, fetchPeople, fetchSeerah, type PersonTier } from "@/lib/people";

const TIER_FILTERS: Array<{ key: PersonTier | "all"; label: string }> = [
  { key: "all", label: "All" },
  { key: "companion", label: "Companions" },
  { key: "tabii", label: "Successors" },
  { key: "tabi_tabiin", label: "Successors of Successors" },
  { key: "hadith_compiler", label: "Compilers" },
  { key: "hadith_critic", label: "Critics" },
  { key: "grader", label: "Graders" },
];

const VERDICT_STYLES: Record<string, string> = {
  attested: "border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
  listed: "border-teal-500/30 bg-teal-500/10 text-teal-600 dark:text-teal-400",
  likely: "border-sky-500/30 bg-sky-500/10 text-sky-600 dark:text-sky-400",
  possible: "border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-400",
  impossible: "border-red-500/30 bg-red-500/10 text-red-600 dark:text-red-400",
  disputed: "border-violet-500/30 bg-violet-500/10 text-violet-600 dark:text-violet-400",
  insufficient: "border-border bg-muted text-muted-foreground",
};

function verdictStyle(verdict: string): string {
  return VERDICT_STYLES[verdict] ?? VERDICT_STYLES.insufficient;
}

/** Convert an AH year to an approximate Gregorian year. */
function ahToCe(ah: number): number {
  return Math.floor(622 + ah - ah / 33.7);
}

export default function TimelinePage() {
  const [tier, setTier] = useState<PersonTier | "all">("all");
  const [student, setStudent] = useState("hasan-basri");
  const [teacher, setTeacher] = useState("abu-huraira");
  const [minAge, setMinAge] = useState(5);
  const [submitted, setSubmitted] = useState(true);

  const peopleQuery = useQuery({ queryKey: ["people"], queryFn: fetchPeople, staleTime: 30 * 60 * 1000 });
  const seerahQuery = useQuery({ queryKey: ["seerah"], queryFn: fetchSeerah, staleTime: 60 * 60 * 1000 });
  const meetingQuery = useQuery({
    queryKey: ["meeting", student, teacher, minAge],
    queryFn: () => fetchMeeting(student, teacher, minAge),
    enabled: submitted && Boolean(student) && Boolean(teacher),
    retry: 0,
  });

  const people = useMemo(() => {
    const all = peopleQuery.data?.tiers.flatMap((group) => group.people) ?? [];
    return tier === "all" ? all : all.filter((person) => person.tier === tier);
  }, [peopleQuery.data, tier]);

  const peopleWithDates = useMemo(
    () => people.filter((person) => person.diedAH != null),
    [people],
  );

  const minDeath = peopleWithDates.reduce((min, person) => Math.min(min, person.diedAH ?? min), 9999);
  const maxDeath = peopleWithDates.reduce((max, person) => Math.max(max, person.diedAH ?? max), 0);

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 pb-24 sm:px-6">
      <div className="mb-1 flex items-center gap-2">
        <CalendarDays className="h-5 w-5 text-primary" />
        <h1 className="text-2xl font-bold text-foreground">Timeline</h1>
      </div>
      <p className="mb-5 max-w-3xl text-sm leading-relaxed text-muted-foreground">
        An AH/CE axis of the people model and the Seerah, plus a two-person overlap
        card. Every verdict cites its sources; the earliest-hearing age is configurable
        and advisory, never a grade.
      </p>

      <div className="mb-4 flex flex-wrap gap-1.5">
        {TIER_FILTERS.map((filter) => (
          <button
            key={filter.key}
            onClick={() => setTier(filter.key)}
            className={cn(
              "rounded-full border px-3 py-1 text-xs transition-all",
              tier === filter.key
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border text-muted-foreground hover:text-foreground",
            )}
          >
            {filter.label}
          </button>
        ))}
      </div>

      <section className="mb-5 rounded-xl border border-border bg-card p-5">
        <h2 className="mb-3 text-xs font-semibold uppercase tracking-wide text-primary">
          Seerah and era markers
        </h2>
        <div className="relative h-10 rounded-lg border border-border bg-muted/20">
          {seerahQuery.data?.timeline.map((event) => {
            const span = Math.max(1, (maxDeath || 150) - (minDeath || 0));
            const left = Math.max(0, Math.min(100, ((event.yearAH - (minDeath || 0)) / span) * 100));
            return (
              <div
                key={`${event.yearAH}-${event.label}`}
                className="absolute top-0 h-full"
                style={{ left: `${left}%` }}
                title={`${event.label} — ${event.yearAH} AH (c. ${ahToCe(event.yearAH)} CE)`}
              >
                <div className="h-full w-px bg-primary/50" />
                <span className="absolute -top-0.5 left-1 whitespace-nowrap text-[9px] text-muted-foreground">
                  {event.yearAH}
                </span>
              </div>
            );
          })}
        </div>
        <div className="mt-1 flex justify-between text-[10px] text-muted-foreground">
          <span>{minDeath === 9999 ? "—" : `${minDeath} AH`}</span>
          <span>approx. Gregorian: {minDeath === 9999 ? "—" : ahToCe(minDeath)} – {maxDeath ? ahToCe(maxDeath) : "—"} CE</span>
          <span>{maxDeath || "—"} AH</span>
        </div>
        <ul className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
          {seerahQuery.data?.timeline.map((event) => (
            <li key={`list-${event.yearAH}-${event.label}`} className="text-xs">
              <span className="font-mono text-[11px] text-primary">{event.yearAH} AH</span>{" "}
              <span className="text-foreground">{event.label}</span>
              <span className="block text-[10px] text-muted-foreground">{event.source}</span>
            </li>
          ))}
        </ul>
      </section>

      <section className="mb-5 rounded-xl border border-border bg-card p-5">
        <h2 className="mb-3 text-xs font-semibold uppercase tracking-wide text-primary">
          People in the model
        </h2>
        <div className="flex flex-wrap gap-1.5">
          {people.slice(0, 60).map((person) => (
            <Link key={`${person.kind}-${person.key}`} href={person.href}>
              <span className="rounded-full border border-border bg-muted/20 px-2 py-0.5 text-[11px] text-muted-foreground hover:border-primary/40 hover:text-foreground">
                {person.name}
                {person.diedAH != null ? ` (d. ${person.diedAH})` : ""}
              </span>
            </Link>
          ))}
        </div>
      </section>

      <section className="rounded-xl border border-primary/30 bg-primary/5 p-5">
        <div className="mb-3 flex items-center gap-2">
          <ArrowLeftRight className="h-4 w-4 text-primary" />
          <h2 className="text-sm font-semibold text-foreground">Two-person overlap</h2>
        </div>
        <p className="mb-3 text-[11px] leading-relaxed text-muted-foreground">
          Choose a student and a teacher. The engine propagates the sourced lifespan
          ranges, applies a minimum hearing age of about five (advisory), and shows
          both the contemporaneity and proven-meeting positions. Missing dates return
          “insufficient data”; “impossible” requires clearly non-overlapping sourced
          ranges.
        </p>
        <div className="flex flex-wrap items-end gap-2">
          <label className="text-[11px] text-muted-foreground">
            Student
            <select
              value={student}
              onChange={(event) => setStudent(event.target.value)}
              className="mt-1 block w-56 rounded-lg border border-border bg-background px-2 py-1.5 text-xs text-foreground"
            >
              {people.map((person) => (
                <option key={`s-${person.kind}-${person.key}`} value={person.key}>
                  {person.name} (d. {person.diedAH ?? "?"} AH)
                </option>
              ))}
            </select>
          </label>
          <label className="text-[11px] text-muted-foreground">
            Teacher
            <select
              value={teacher}
              onChange={(event) => setTeacher(event.target.value)}
              className="mt-1 block w-56 rounded-lg border border-border bg-background px-2 py-1.5 text-xs text-foreground"
            >
              {people.map((person) => (
                <option key={`t-${person.kind}-${person.key}`} value={person.key}>
                  {person.name} (d. {person.diedAH ?? "?"} AH)
                </option>
              ))}
              <option value="prophet">Messenger of Allah ﷺ (d. 11 AH)</option>
            </select>
          </label>
          <label className="text-[11px] text-muted-foreground">
            Earliest hearing age
            <input
              type="number"
              min={1}
              max={25}
              value={minAge}
              onChange={(event) => setMinAge(Math.min(25, Math.max(1, Number(event.target.value) || 5)))}
              className="mt-1 block w-24 rounded-lg border border-border bg-background px-2 py-1.5 text-xs text-foreground"
              aria-label="Earliest hearing age in lunar years"
            />
          </label>
          <button
            onClick={() => setSubmitted(true)}
            className="rounded-lg border border-primary bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground"
          >
            Analyse
          </button>
        </div>

        {meetingQuery.isLoading ? (
          <div className="mt-4 flex items-center gap-2 text-xs text-muted-foreground">
            <Loader2 className="h-3.5 w-3.5 animate-spin" /> Analysing…
          </div>
        ) : null}

        {meetingQuery.isError ? (
          <p className="mt-4 text-xs text-muted-foreground">
            The pair could not be analysed. {String(meetingQuery.error)}
          </p>
        ) : null}

        {meetingQuery.data ? (
          <div className="mt-4 space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className={cn("rounded-full border px-2.5 py-1 text-xs font-semibold", verdictStyle(meetingQuery.data.verdict))}>
                {meetingQuery.data.verdictLabel}
              </span>
              <span className="text-xs text-muted-foreground">
                {meetingQuery.data.student.name} ← {meetingQuery.data.teacher.name}
              </span>
            </div>

            <div className="grid grid-cols-1 gap-2 text-xs sm:grid-cols-2">
              <div className="rounded-lg border border-border bg-card p-3">
                <p className="text-[10px] uppercase tracking-wide text-muted-foreground">Contemporaneity</p>
                <p className="mt-1 leading-relaxed text-muted-foreground">{meetingQuery.data.positions.contemporaneity}</p>
              </div>
              <div className="rounded-lg border border-border bg-card p-3">
                <p className="text-[10px] uppercase tracking-wide text-muted-foreground">Proven meeting</p>
                <p className="mt-1 leading-relaxed text-muted-foreground">{meetingQuery.data.positions.provenMeeting}</p>
              </div>
            </div>

            {meetingQuery.data.window ? (
              <div className="rounded-lg border border-border bg-card p-3">
                <p className="text-[10px] uppercase tracking-wide text-muted-foreground">Possible hearing window</p>
                <p className="mt-1 text-sm font-medium text-foreground">
                  {meetingQuery.data.window.fromAH}–{meetingQuery.data.window.toAH} AH{" "}
                  <span className="text-xs font-normal text-muted-foreground">
                    (c. {meetingQuery.data.window.fromCE}–{meetingQuery.data.window.toCE} CE)
                  </span>
                </p>
              </div>
            ) : null}

            <ul className="space-y-1">
              {meetingQuery.data.reasons.map((reason, index) => (
                <li key={index} className="flex items-start gap-2 text-[11px] leading-relaxed text-muted-foreground">
                  <Info className="mt-0.5 h-3 w-3 shrink-0" /> {reason}
                </li>
              ))}
            </ul>

            <div className="rounded-lg border border-border bg-card p-3">
              <p className="text-[10px] uppercase tracking-wide text-muted-foreground">Sources</p>
              <ul className="mt-1 space-y-1">
                {meetingQuery.data.sources.map((source) => (
                  <li key={source} className="text-[11px] text-muted-foreground">
                    • {source}
                  </li>
                ))}
              </ul>
            </div>

            {meetingQuery.data.dispute ? (
              <div className="rounded-lg border border-violet-500/25 bg-violet-500/5 p-3">
                <p className="text-[11px] font-semibold text-violet-600 dark:text-violet-400">
                  Scholarly disagreement
                </p>
                <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">
                  {meetingQuery.data.dispute.summary}
                </p>
                <ul className="mt-1 space-y-1">
                  {meetingQuery.data.dispute.positions.map((position) => (
                    <li key={`${position.position}-${position.scholar}`} className="text-[11px] text-muted-foreground">
                      • {position.position} — {position.scholar} ({position.source})
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}

            <p className="text-[10px] leading-relaxed text-muted-foreground/80">
              {meetingQuery.data.advisory} Minimum hearing age:{" "}
              {meetingQuery.data.earliestHearingAge.value} years. {meetingQuery.data.settings.source}
            </p>
          </div>
        ) : null}
      </section>
    </div>
  );
}
