import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, useParams } from "wouter";
import {
  ChevronLeft,
  ChevronRight,
  Users,
  GraduationCap,
  ScrollText,
  AlertTriangle,
  Info,
  Loader2,
} from "lucide-react";
import { cn } from "@/lib/utils";
import {
  fetchNarrator,
  fetchNarratorHadiths,
  reliabilityTone,
  type ResolvedPerson,
} from "@/lib/narrators";

function PersonChip({ person, relation }: { person: ResolvedPerson; relation: string }) {
  const tone = reliabilityTone(person.reliability ?? "Unknown");
  const content = (
    <div
      className={cn(
        "rounded-xl border bg-card px-3 py-2 transition-all",
        person.id
          ? "border-border hover:border-primary/40 hover:bg-accent/10"
          : "border-dashed border-border/70",
      )}
    >
      <p className="text-xs font-medium text-foreground">{person.name}</p>
      <div className="mt-1 flex flex-wrap items-center gap-1.5">
        {person.reliability && (
          <span className={cn("text-[10px]", tone.text)}>{person.reliability}</span>
        )}
        {person.diedAH != null && (
          <span className="text-[10px] text-muted-foreground">d. {person.diedAH} AH</span>
        )}
        <span className="text-[10px] text-muted-foreground/70">{relation}</span>
      </div>
    </div>
  );
  return person.id ? <Link href={`/narrators/${person.id}`}>{content}</Link> : content;
}

function ProfileSection({
  title,
  icon: Icon,
  children,
}: {
  title: string;
  icon: typeof Users;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-xl border border-border bg-card p-5">
      <div className="mb-3 flex items-center gap-2">
        <div className="h-4 w-1 rounded-full bg-primary" />
        <Icon className="h-3.5 w-3.5 text-primary" />
        <h2 className="text-xs font-semibold uppercase tracking-wide text-primary">
          {title}
        </h2>
      </div>
      {children}
    </section>
  );
}

export default function NarratorPage() {
  const { narratorId } = useParams<{ narratorId: string }>();
  const [page, setPage] = useState(1);
  const id = narratorId ?? "";

  const { data, isLoading, isError } = useQuery({
    queryKey: ["narrator", id],
    queryFn: () => fetchNarrator(id),
    enabled: Boolean(id),
    staleTime: 10 * 60 * 1000,
  });

  const hadiths = useQuery({
    queryKey: ["narrator-hadiths", id, page],
    queryFn: () => fetchNarratorHadiths(id, page, 20),
    enabled: Boolean(id),
    staleTime: 5 * 60 * 1000,
  });

  if (isLoading) {
    return (
      <div className="mx-auto max-w-3xl space-y-4 px-4 py-8 sm:px-6">
        {Array.from({ length: 4 }).map((_, index) => (
          <div
            key={index}
            className="h-32 animate-pulse rounded-xl border border-border bg-card"
          />
        ))}
      </div>
    );
  }

  if (isError || !data) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center sm:px-6">
        <p className="text-sm text-muted-foreground">Narrator not found.</p>
        <Link href="/narrators">
          <button className="mt-4 text-xs text-primary hover:underline">
            ← Back to the narrator web
          </button>
        </Link>
      </div>
    );
  }

  const tone = reliabilityTone(data.reliability);
  const hadithData = hadiths.data;
  const totalPages = hadithData ? Math.max(1, Math.ceil(hadithData.total / hadithData.limit)) : 1;

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 pb-24 sm:px-6">
      <Link href="/narrators">
        <button className="group mb-5 flex items-center gap-1.5 text-sm text-muted-foreground transition-all hover:text-foreground">
          <ChevronLeft className="h-4 w-4 transition-transform group-hover:-translate-x-0.5" />
          Narrator Web
        </button>
      </Link>

      <header className="mb-5 rounded-2xl border border-border bg-card p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h1 className="text-2xl font-bold text-foreground">{data.name}</h1>
            <p
              className="mt-1 text-right text-xl text-muted-foreground"
              dir="rtl"
              style={{ fontFamily: "'Amiri Quran', serif" }}
            >
              {data.nameArabic}
            </p>
            {data.kunya && (
              <p className="mt-1 text-xs text-muted-foreground">Kunya: {data.kunya}</p>
            )}
          </div>
          <div className="flex flex-col items-end gap-1.5">
            <span
              className={cn(
                "rounded-full border px-2.5 py-1 text-xs font-medium",
                tone.bg,
                tone.text,
                tone.border,
              )}
            >
              {data.reliability}
            </span>
            <span
              className={cn("text-xs", tone.text)}
              dir="rtl"
              style={{ fontFamily: "'Amiri Quran', serif" }}
            >
              {data.reliabilityArabic}
            </span>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2 text-xs sm:grid-cols-4">
          <div className="rounded-lg border border-border bg-muted/20 px-3 py-2">
            <p className="text-[10px] uppercase tracking-wide text-muted-foreground">Generation</p>
            <p className="mt-0.5 font-medium text-foreground">{data.generation}</p>
          </div>
          <div className="rounded-lg border border-border bg-muted/20 px-3 py-2">
            <p className="text-[10px] uppercase tracking-wide text-muted-foreground">Died</p>
            <p className="mt-0.5 font-medium text-foreground">
              {data.diedAH != null ? `${data.diedAH} AH` : "—"}
            </p>
          </div>
          <div className="rounded-lg border border-border bg-muted/20 px-3 py-2">
            <p className="text-[10px] uppercase tracking-wide text-muted-foreground">Region</p>
            <p className="mt-0.5 font-medium text-foreground">{data.region || "—"}</p>
          </div>
          <div className="rounded-lg border border-border bg-muted/20 px-3 py-2">
            <p className="text-[10px] uppercase tracking-wide text-muted-foreground">Linked records</p>
            <p className="mt-0.5 font-mono font-medium text-foreground">
              {data.hadithCount.toLocaleString()}
            </p>
          </div>
        </div>

        <p className="mt-4 text-sm leading-relaxed text-muted-foreground">{data.bio}</p>
        {data.notableFor && (
          <p className="mt-2 text-xs text-foreground">
            <span className="font-semibold text-primary">Notable for:</span>{" "}
            {data.notableFor}
          </p>
        )}
      </header>

      {data.weaknessReason && (
        <div className="mb-5 rounded-xl border border-amber-500/25 bg-amber-500/5 p-4">
          <div className="mb-1 flex items-center gap-2">
            <AlertTriangle className="h-3.5 w-3.5 text-amber-500" />
            <p className="text-xs font-semibold uppercase tracking-wide text-amber-500">
              Critical assessment
            </p>
          </div>
          <p className="text-xs leading-relaxed text-amber-500/90">{data.weaknessReason}</p>
        </div>
      )}

      {data.transmissionMethod && (
        <div className="mb-5 rounded-xl border border-primary/20 bg-primary/5 p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-primary">
            Transmission method
          </p>
          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
            {data.transmissionMethod}
          </p>
        </div>
      )}

      <div className="space-y-4">
        <ProfileSection title="Jarh wa Ta'dil — critic statements" icon={Info}>
          {data.scholarsOpinions.length === 0 ? (
            <p className="text-xs text-muted-foreground">
              No separate critic statement is recorded for this entry; the overall
              grade above is the published assessment.
            </p>
          ) : (
            <div className="space-y-2">
              {data.scholarsOpinions.map((opinion, index) => {
                const opinionTone = reliabilityTone(opinion.grade);
                return (
                  <div
                    key={`${opinion.scholar}-${index}`}
                    className="rounded-lg border border-border bg-muted/10 p-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-xs font-semibold text-foreground">{opinion.scholar}</p>
                      <span
                        className={cn(
                          "rounded-full border px-2 py-0.5 text-[10px] font-medium",
                          opinionTone.bg,
                          opinionTone.text,
                          opinionTone.border,
                        )}
                      >
                        {opinion.grade}
                      </span>
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                      {opinion.opinion}
                    </p>
                  </div>
                );
              })}
            </div>
          )}
        </ProfileSection>

        <ProfileSection title="Teachers — who he heard from" icon={GraduationCap}>
          {data.teachersResolved.length === 0 ? (
            <p className="text-xs text-muted-foreground">No teachers recorded.</p>
          ) : (
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {data.teachersResolved.map((person) => (
                <PersonChip key={`teacher-${person.name}`} person={person} relation="teacher" />
              ))}
            </div>
          )}
        </ProfileSection>

        <ProfileSection title="Students — who narrated from him" icon={Users}>
          {data.studentsResolved.length === 0 ? (
            <p className="text-xs text-muted-foreground">No students recorded.</p>
          ) : (
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {data.studentsResolved.map((person) => (
                <PersonChip key={`student-${person.name}`} person={person} relation="student" />
              ))}
            </div>
          )}
        </ProfileSection>

        <ProfileSection title="Hadith associated with this narrator" icon={ScrollText}>
          {hadiths.isLoading && (
            <div className="flex items-center gap-2 py-4 text-xs text-muted-foreground">
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              Loading records…
            </div>
          )}

          {hadiths.isError && (
            <p className="text-xs text-muted-foreground">
              The hadith corpus could not be reached in this data mode.
            </p>
          )}

          {hadithData && (
            <>
              <div className="mb-3 flex items-start gap-2 rounded-lg border border-border bg-muted/20 p-2.5">
                <Info className="mt-0.5 h-3 w-3 shrink-0 text-muted-foreground" />
                <p className="text-[11px] leading-relaxed text-muted-foreground">
                  {hadithData.matchNote} {hadithData.total.toLocaleString()} record
                  {hadithData.total === 1 ? "" : "s"} matched.
                </p>
              </div>

              {hadithData.hadiths.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  No imported record is linked to this narrator yet.
                </p>
              ) : (
                <div className="space-y-2">
                  {hadithData.hadiths.map((hadith) => (
                    <Link key={hadith.id} href={`/hadith/${hadith.collectionId}/${hadith.hadithNumber}`}>
                      <div className="group rounded-lg border border-border bg-muted/10 p-3 transition-all hover:border-primary/40 hover:bg-accent/10">
                        <div className="mb-1 flex flex-wrap items-center gap-1.5 text-[10px] text-muted-foreground">
                          <span className="rounded bg-muted/50 px-1.5 py-0.5 font-mono">
                            {hadith.collectionName} #{hadith.hadithNumber}
                          </span>
                          <span className="rounded-full border border-border px-1.5 py-0.5">
                            {hadith.grade}
                          </span>
                        </div>
                        <p
                          className="mb-1 line-clamp-2 text-right text-sm text-foreground"
                          dir="rtl"
                          style={{ fontFamily: "'Amiri Quran', serif" }}
                        >
                          {hadith.arabicText}
                        </p>
                        <p className="line-clamp-2 text-xs leading-relaxed text-muted-foreground">
                          {hadith.translation}
                        </p>
                        <span className="mt-1 inline-flex items-center gap-0.5 text-[10px] text-primary opacity-0 transition-opacity group-hover:opacity-100">
                          Open record <ChevronRight className="h-3 w-3" />
                        </span>
                      </div>
                    </Link>
                  ))}
                </div>
              )}

              {totalPages > 1 && (
                <div className="mt-3 flex items-center justify-between text-xs text-muted-foreground">
                  <button
                    onClick={() => setPage((value) => Math.max(1, value - 1))}
                    disabled={page <= 1}
                    className="rounded-lg border border-border px-2.5 py-1 disabled:opacity-40"
                  >
                    Previous
                  </button>
                  <span>
                    Page {page} of {totalPages}
                  </span>
                  <button
                    onClick={() => setPage((value) => Math.min(totalPages, value + 1))}
                    disabled={page >= totalPages}
                    className="rounded-lg border border-border px-2.5 py-1 disabled:opacity-40"
                  >
                    Next
                  </button>
                </div>
              )}
            </>
          )}
        </ProfileSection>
      </div>

      <p className="mt-6 text-[10px] leading-relaxed text-muted-foreground/80">
        {data.source.name}: {data.source.description} Every critic statement names
        its author; no grade is presented without attribution. This page is not a
        substitute for the full published rijāl works.
      </p>
    </div>
  );
}
