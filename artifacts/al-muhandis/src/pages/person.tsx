import { useQuery } from "@tanstack/react-query";
import { Link, useParams } from "wouter";
import { AlertTriangle, BookOpen, CalendarDays, Info, MapPin, Users } from "lucide-react";
import { fetchPerson, displayName } from "@/lib/people";

export default function PersonPage() {
  const { key } = useParams<{ key: string }>();
  const personKey = key ?? "";
  const { data, isLoading, isError } = useQuery({
    queryKey: ["person", personKey],
    queryFn: () => fetchPerson(personKey),
    enabled: Boolean(personKey),
    staleTime: 30 * 60 * 1000,
  });

  if (isLoading) {
    return (
      <div className="mx-auto max-w-3xl space-y-4 px-4 py-8 sm:px-6">
        {Array.from({ length: 3 }).map((_, index) => (
          <div key={index} className="h-32 animate-pulse rounded-xl border border-border bg-card" />
        ))}
      </div>
    );
  }

  if (isError || !data) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center sm:px-6">
        <p className="text-sm text-muted-foreground">Person not found.</p>
        <Link href="/people">
          <button className="mt-4 text-xs text-primary hover:underline">← People</button>
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 pb-24 sm:px-6">
      <Link href="/people">
        <button className="mb-4 text-xs text-primary hover:underline">← People</button>
      </Link>

      <header className="mb-4 rounded-2xl border border-border bg-card p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h1 className="text-2xl font-bold text-foreground">
              {displayName(data.name, data.honorific)}
            </h1>
            <p
              className="mt-1 text-right text-xl text-muted-foreground"
              dir="rtl"
              style={{ fontFamily: "'Amiri Quran', serif" }}
            >
              {data.nameArabic}
            </p>
          </div>
          <div className="flex flex-col items-end gap-1.5">
            <span className="rounded-full border border-primary/25 bg-primary/10 px-2.5 py-1 text-xs font-medium capitalize text-primary">
              {data.tier.replace(/_/g, " ")}
            </span>
            <span className="text-[10px] text-muted-foreground">
              {data.roles.map((role) => role.replace(/_/g, " ")).join(" · ")}
            </span>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2 text-xs sm:grid-cols-4">
          <div className="rounded-lg border border-border bg-muted/20 px-3 py-2">
            <p className="text-[10px] uppercase tracking-wide text-muted-foreground">Died</p>
            <p className="mt-0.5 font-medium text-foreground">
              {data.diedAH != null ? `${data.diedAH} AH` : "—"}
            </p>
          </div>
          <div className="rounded-lg border border-border bg-muted/20 px-3 py-2">
            <p className="text-[10px] uppercase tracking-wide text-muted-foreground">Gregorian</p>
            <p className="mt-0.5 font-medium text-foreground">{data.dates.deathCe ?? "—"}</p>
          </div>
          <div className="rounded-lg border border-border bg-muted/20 px-3 py-2">
            <p className="text-[10px] uppercase tracking-wide text-muted-foreground">Region</p>
            <p className="mt-0.5 font-medium text-foreground">{data.region || "—"}</p>
          </div>
          <div className="rounded-lg border border-border bg-muted/20 px-3 py-2">
            <p className="text-[10px] uppercase tracking-wide text-muted-foreground">Kind</p>
            <p className="mt-0.5 font-medium capitalize text-foreground">{data.kind}</p>
          </div>
        </div>

        {data.summary ? (
          <p className="mt-4 text-sm leading-relaxed text-muted-foreground">{data.summary}</p>
        ) : data.bio ? (
          <p className="mt-4 text-sm leading-relaxed text-muted-foreground">{data.bio}</p>
        ) : null}
        {data.source ? (
          <p className="mt-2 text-[11px] leading-relaxed text-muted-foreground/80">
            Source: {data.source}
          </p>
        ) : null}
        {data.narratorProfileUrl ? (
          <Link href={data.narratorProfileUrl}>
            <button className="mt-3 text-xs text-primary hover:underline">
              Open the full narrator profile →
            </button>
          </Link>
        ) : null}
      </header>

      {data.works.length > 0 ? (
        <section className="mb-4 rounded-xl border border-border bg-card p-5">
          <div className="mb-3 flex items-center gap-2">
            <div className="h-4 w-1 rounded-full bg-primary" />
            <BookOpen className="h-3.5 w-3.5 text-primary" />
            <h2 className="text-xs font-semibold uppercase tracking-wide text-primary">Works</h2>
          </div>
          <ul className="space-y-1.5">
            {data.works.map((work) => (
              <li key={work} className="text-sm text-muted-foreground">
                • {work}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section className="mb-4 rounded-xl border border-border bg-card p-5">
        <div className="mb-3 flex items-center gap-2">
          <div className="h-4 w-1 rounded-full bg-primary" />
          <CalendarDays className="h-3.5 w-3.5 text-primary" />
          <h2 className="text-xs font-semibold uppercase tracking-wide text-primary">Dates</h2>
        </div>
        <dl className="grid grid-cols-1 gap-2 text-xs sm:grid-cols-2">
          <div className="rounded-lg border border-border bg-muted/10 p-3">
            <dt className="text-[10px] uppercase tracking-wide text-muted-foreground">Birth</dt>
            <dd className="mt-1 text-foreground">
              {data.dates.birth
                ? `${data.dates.birth.from}${data.dates.birth.to !== data.dates.birth.from ? `–${data.dates.birth.to}` : ""} AH`
                : "Not recorded"}
              {data.dates.birthCe ? <span className="ml-1 text-muted-foreground">({data.dates.birthCe})</span> : null}
            </dd>
            {data.dates.birth ? (
              <dd className="mt-1 text-[10px] text-muted-foreground">
                {data.dates.birth.source} · confidence {data.dates.birth.confidence}
              </dd>
            ) : null}
          </div>
          <div className="rounded-lg border border-border bg-muted/10 p-3">
            <dt className="text-[10px] uppercase tracking-wide text-muted-foreground">Death</dt>
            <dd className="mt-1 text-foreground">
              {data.dates.death
                ? `${data.dates.death.from}${data.dates.death.to !== data.dates.death.from ? `–${data.dates.death.to}` : ""} AH`
                : "Not recorded"}
              {data.dates.deathCe ? <span className="ml-1 text-muted-foreground">({data.dates.deathCe})</span> : null}
            </dd>
            {data.dates.death ? (
              <dd className="mt-1 text-[10px] text-muted-foreground">
                {data.dates.death.source} · confidence {data.dates.death.confidence}
              </dd>
            ) : null}
          </div>
        </dl>

        {data.dates.conflicts.length > 0 ? (
          <div className="mt-3 space-y-2">
            {data.dates.conflicts.map((conflict, index) => (
              <div key={`${conflict.kind}-${index}`} className="rounded-lg border border-amber-500/25 bg-amber-500/5 p-3">
                <p className="text-[11px] font-semibold text-amber-600 dark:text-amber-400">
                  Conflicting {conflict.kind} reports (shown side by side)
                </p>
                <ul className="mt-1 space-y-1">
                  {conflict.positions.map((position) => (
                    <li key={`${position.from}-${position.source}`} className="text-[11px] text-muted-foreground">
                      {position.from}
                      {position.to !== position.from ? `–${position.to}` : ""} AH — {position.source} (
                      {position.confidence})
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        ) : null}
      </section>

      {data.dates.places.length > 0 ? (
        <section className="mb-4 rounded-xl border border-border bg-card p-5">
          <div className="mb-3 flex items-center gap-2">
            <div className="h-4 w-1 rounded-full bg-primary" />
            <MapPin className="h-3.5 w-3.5 text-primary" />
            <h2 className="text-xs font-semibold uppercase tracking-wide text-primary">Places</h2>
          </div>
          <ul className="space-y-1.5">
            {data.dates.places.map((place) => (
              <li key={`${place.place}-${place.role}`} className="text-xs text-muted-foreground">
                <span className="font-medium text-foreground">{place.place}</span> — {place.role}
                {place.from != null ? ` (${place.from}${place.to != null ? `–${place.to}` : ""} AH)` : ""}
                <span className="block text-[10px] text-muted-foreground/70">{place.source}</span>
              </li>
            ))}
          </ul>
          <Link href="/map">
            <button className="mt-3 text-xs text-primary hover:underline">Open the map view →</button>
          </Link>
        </section>
      ) : null}

      {data.notes.length > 0 ? (
        <section className="mb-4 rounded-xl border border-border bg-card p-5">
          <div className="mb-3 flex items-center gap-2">
            <div className="h-4 w-1 rounded-full bg-primary" />
            <Info className="h-3.5 w-3.5 text-primary" />
            <h2 className="text-xs font-semibold uppercase tracking-wide text-primary">Notes</h2>
          </div>
          <ul className="space-y-2">
            {data.notes.map((note, index) => (
              <li key={index} className="rounded-lg border border-border bg-muted/10 p-2.5">
                <p className="text-xs leading-relaxed text-muted-foreground">{note.text}</p>
                <p className="mt-1 text-[10px] text-muted-foreground/70">Source: {note.source}</p>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <div className="mt-4 flex items-start gap-2 rounded-lg border border-border bg-muted/20 p-3">
        <Users className="mt-0.5 h-3.5 w-3.5 shrink-0 text-muted-foreground" />
        <p className="text-[11px] leading-relaxed text-muted-foreground">
          Directory records keep their profile at the level of works and roles until
          a page-level source is imported. No verdict is invented for this person.
        </p>
      </div>
    </div>
  );
}
