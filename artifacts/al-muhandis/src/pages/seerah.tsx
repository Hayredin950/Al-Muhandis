import { useQuery } from "@tanstack/react-query";
import { Link } from "wouter";
import { BookOpen, CalendarDays, Info, ScrollText, Users } from "lucide-react";
import { fetchSeerah, type SeerahSection } from "@/lib/people";
import { hadithHref } from "@/lib/refs";

function ReferenceLink({ reference }: { reference: SeerahSection["references"][number] }) {
  if (reference.kind === "quran" && reference.surah != null && reference.ayah != null) {
    return (
      <Link href={`/quran/${reference.surah}/${reference.ayah}`}>
        <span className="rounded-full border border-border bg-card px-2 py-0.5 text-[11px] text-primary hover:underline">
          {reference.label}
        </span>
      </Link>
    );
  }
  if (reference.kind === "hadith" && reference.collectionId && reference.number) {
    return (
      <Link href={hadithHref(reference.collectionId, reference.number)}>
        <span className="rounded-full border border-border bg-card px-2 py-0.5 text-[11px] text-primary hover:underline">
          {reference.label}
        </span>
      </Link>
    );
  }
  return (
    <span className="rounded-full border border-border bg-card px-2 py-0.5 text-[11px] text-muted-foreground">
      {reference.label}
    </span>
  );
}

export default function SeerahPage() {
  const { data, isLoading, isError } = useQuery({
    queryKey: ["seerah"],
    queryFn: fetchSeerah,
    staleTime: 60 * 60 * 1000,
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
        <p className="text-sm text-muted-foreground">The Seerah page could not be loaded.</p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 pb-24 sm:px-6">
      <Link href="/people">
        <button className="mb-4 text-xs text-primary hover:underline">← People</button>
      </Link>

      <header className="mb-5 rounded-2xl border border-primary/30 bg-primary/5 p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[10px] font-semibold uppercase tracking-wide text-primary">Seerah</p>
            <h1 className="mt-1 text-2xl font-bold text-foreground">{data.entity.name}</h1>
            <p
              className="mt-1 text-right text-xl text-muted-foreground"
              dir="rtl"
              style={{ fontFamily: "'Amiri Quran', serif" }}
            >
              {data.entity.nameArabic}
            </p>
          </div>
          <div className="rounded-xl border border-border bg-card px-3 py-2 text-xs">
            <p className="text-[10px] uppercase tracking-wide text-muted-foreground">Lifespan</p>
            <p className="font-medium text-foreground">
              {data.entity.bornAH} AH – {data.entity.diedAH} AH
            </p>
            <p className="text-[10px] text-muted-foreground">
              c. {data.entity.bornCE} – {data.entity.diedCE} CE
            </p>
          </div>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
          <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 font-medium text-emerald-600 dark:text-emerald-400">
            Prophet and Messenger ﷺ
          </span>
          <span>No narrator grade, no teachers, no students — this is not a narrator row.</span>
        </div>
        <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{data.note}</p>
      </header>

      <div className="mb-5 grid grid-cols-1 gap-2 sm:grid-cols-2">
        <Link href={data.companionsHref}>
          <div className="flex items-center gap-3 rounded-xl border border-border bg-card p-3 transition-colors hover:border-primary/40">
            <Users className="h-5 w-5 text-primary" />
            <div>
              <p className="text-sm font-semibold text-foreground">{data.companionCount} Companions</p>
              <p className="text-[11px] text-muted-foreground">in the curated directory</p>
            </div>
          </div>
        </Link>
        <div className="flex items-center gap-3 rounded-xl border border-border bg-card p-3">
          <CalendarDays className="h-5 w-5 text-primary" />
          <div>
            <p className="text-sm font-semibold text-foreground">Timeline</p>
            <p className="text-[11px] text-muted-foreground">Hijrah, the key events and the death in 11 AH</p>
          </div>
        </div>
      </div>

      <section className="mb-5 rounded-xl border border-border bg-card p-5">
        <div className="mb-3 flex items-center gap-2">
          <div className="h-4 w-1 rounded-full bg-primary" />
          <CalendarDays className="h-3.5 w-3.5 text-primary" />
          <h2 className="text-xs font-semibold uppercase tracking-wide text-primary">Timeline</h2>
        </div>
        <ol className="space-y-2">
          {data.timeline.map((event) => (
            <li key={`${event.yearAH}-${event.label}`} className="flex items-start gap-3 text-xs">
              <span className="mt-0.5 w-16 shrink-0 font-mono text-[11px] text-muted-foreground">
                {event.yearAH} AH
              </span>
              <span className="flex-1 text-foreground">{event.label}</span>
              <span className="hidden shrink-0 text-[10px] text-muted-foreground sm:block">
                {event.source}
              </span>
            </li>
          ))}
        </ol>
      </section>

      <div className="space-y-4">
        {data.sections.map((section) => (
          <section key={section.key} className="rounded-xl border border-border bg-card p-5">
            <div className="mb-2 flex items-center gap-2">
              <div className="h-4 w-1 rounded-full bg-primary" />
              <BookOpen className="h-3.5 w-3.5 text-primary" />
              <h2 className="text-sm font-semibold text-foreground">{section.title}</h2>
            </div>
            <p className="text-sm leading-relaxed text-muted-foreground">{section.summary}</p>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {section.references.map((reference) => (
                <ReferenceLink key={`${section.key}-${reference.label}`} reference={reference} />
              ))}
            </div>
          </section>
        ))}
      </div>

      <div className="mt-6 flex items-start gap-2 rounded-lg border border-border bg-muted/20 p-3">
        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-muted-foreground" />
        <p className="text-[11px] leading-relaxed text-muted-foreground">
          No image of the Prophet ﷺ, the Companions or the angels appears on this
          page. Every statement is tied to a cited verse, hadith or named work; the
          page does not use free-generated biography. {data.source.description}
        </p>
      </div>

      <div className="mt-4 flex items-center gap-2 text-[11px] text-muted-foreground">
        <ScrollText className="h-3.5 w-3.5" />
        <Link href="/hadith">
          <span className="text-primary hover:underline">Open the graded hadith corpus</span>
        </Link>
      </div>
    </div>
  );
}
