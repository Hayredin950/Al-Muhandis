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
  UserRound,
  Network,
  SlidersHorizontal,
} from "lucide-react";
import { cn } from "@/lib/utils";
import {
  fetchNarrator,
  fetchNarratorHadiths,
  fetchHadithCollections,
  reliabilityTone,
  type ResolvedPerson,
} from "@/lib/narrators";
import { fetchPerson } from "@/lib/people";
import { narratorHref, hadithHref } from "@/lib/refs";

type Tab = "profile" | "network" | "hadiths";

const GRADE_FILTERS = [
  "Sahih",
  "Hasan",
  "Hasan Sahih",
  "Da'if",
  "Da'if Jiddan",
  "Munkar",
  "Mawdu'",
];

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
  return person.id ? <Link href={narratorHref(person.id)}>{content}</Link> : content;
}

function ProfileSection({
  title,
  icon: Icon,
  children,
  actions,
}: {
  title: string;
  icon: typeof Users;
  children: React.ReactNode;
  actions?: React.ReactNode;
}) {
  return (
    <section className="rounded-xl border border-border bg-card p-5">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="h-4 w-1 rounded-full bg-primary" />
          <Icon className="h-3.5 w-3.5 text-primary" />
          <h2 className="text-xs font-semibold uppercase tracking-wide text-primary">
            {title}
          </h2>
        </div>
        {actions}
      </div>
      {children}
    </section>
  );
}

export default function NarratorPage() {
  const { narratorId } = useParams<{ narratorId: string }>();
  const [page, setPage] = useState(1);
  const [tab, setTab] = useState<Tab>("profile");
  const [showMore, setShowMore] = useState(false);
  const [showAllTeachers, setShowAllTeachers] = useState(false);
  const [showAllStudents, setShowAllStudents] = useState(false);
  const [inspectEdge, setInspectEdge] = useState("");
  const [collection, setCollection] = useState("");
  const [grade, setGrade] = useState("");
  const id = narratorId ?? "";

  const { data, isLoading, isError } = useQuery({
    queryKey: ["narrator", id],
    queryFn: () => fetchNarrator(id),
    enabled: Boolean(id),
    staleTime: 10 * 60 * 1000,
  });

  const collections = useQuery({
    queryKey: ["hadith-collections"],
    queryFn: fetchHadithCollections,
    staleTime: 60 * 60 * 1000,
  });

  const hadiths = useQuery({
    queryKey: ["narrator-hadiths", id, page, collection, grade],
    queryFn: () => fetchNarratorHadiths(id, page, 20, { collection, grade }),
    enabled: Boolean(id),
    staleTime: 5 * 60 * 1000,
  });

  // Task K: Companion pages add the sourced uprightness note, groups and
  // narration classification from the people model.
  const personQuery = useQuery({
    queryKey: ["person", id],
    queryFn: () => fetchPerson(id),
    enabled: Boolean(id) && data?.tier === "companion",
    staleTime: 30 * 60 * 1000,
  });

  // The Messenger ﷺ is not a narrator row. Send anyone who lands on the
  // narrator URL to the separate Seerah entity instead of rendering a profile.
  if (id === "prophet") {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center sm:px-6">
        <p className="text-xs font-semibold uppercase tracking-wide text-primary">Separate entity</p>
        <h1 className="mt-2 text-2xl font-bold text-foreground">Messenger of Allah ﷺ</h1>
        <p
          className="mt-1 text-xl text-muted-foreground"
          dir="rtl"
          style={{ fontFamily: "'Amiri Quran', serif" }}
        >
          مُحَمَّدٌ رَسُولُ اللَّهِ ﷺ
        </p>
        <p className="mx-auto mt-4 max-w-xl text-sm leading-relaxed text-muted-foreground">
          The Prophet ﷺ is a separate entity with no narrator grade, teachers or
          students. He is never a row in the narrator explorer, filters or counts.
        </p>
        <Link href="/seerah">
          <button className="mt-5 rounded-lg border border-primary bg-primary px-4 py-2 text-sm font-medium text-primary-foreground">
            Open the Seerah
          </button>
        </Link>
      </div>
    );
  }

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
  const breakdown = data.hadithCountBreakdown;
  const totalPages = hadithData
    ? Math.max(1, Math.ceil(hadithData.total / hadithData.limit))
    : 1;
  const signals = breakdown
    ? [
        { label: "Narrator field", value: breakdown.field },
        { label: "Translation", value: breakdown.translation },
        { label: "Arabic chain", value: breakdown.arabic },
        { label: "Chain graph (ID)", value: breakdown.graph },
      ]
    : [];

  const resetPage = () => setPage(1);

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 pb-24 sm:px-6">
      <Link href="/narrators">
        <button className="group mb-5 flex items-center gap-1.5 text-sm text-muted-foreground transition-all hover:text-foreground">
          <ChevronLeft className="h-4 w-4 transition-transform group-hover:-translate-x-0.5" />
          Narrator Web
        </button>
      </Link>

      <header className="mb-4 rounded-2xl border border-border bg-card p-5">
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
            {data.nameTransliterated && (
              <p className="mt-1 text-[11px] leading-snug text-muted-foreground/80">
                English transliteration of the recorded Arabic — a display aid, not a
                sourced spelling.
                {data.chainCount != null && (
                  <> · {data.chainCount.toLocaleString()} chains in the corpus</>
                )}
              </p>
            )}
            {data.kunya && (
              <div className="mt-1 text-xs text-muted-foreground">
                <span>Kunya: {data.kunya}</span>
                {data.kunyaSharedWith && data.kunyaSharedWith.length > 0 && (
                  <div
                    className="mt-1 rounded-lg border border-amber-500/25 bg-amber-500/5 px-2.5 py-1.5 text-[11px] leading-snug text-amber-500/90"
                    data-testid="kunya-shared"
                  >
                    <span className="font-semibold">Shared kunya — not an identifier. </span>
                    This page is {data.name}
                    {data.diedAH != null ? ` (d. ${data.diedAH} AH)` : ""}. The same kunya is
                    also used by{" "}
                    {data.kunyaSharedWith.map((other, index) => (
                      <span key={other.id}>
                        {index > 0 && (index === data.kunyaSharedWith!.length - 1 ? " and " : ", ")}
                        <Link
                          href={narratorHref(other.id)}
                          className="font-medium text-primary hover:underline"
                        >
                          {other.name}
                        </Link>
                        {other.diedAH != null ? ` (d. ${other.diedAH} AH)` : ""}
                      </span>
                    ))}
                    .
                  </div>
                )}
              </div>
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
          <div className="rounded-lg border border-primary/30 bg-primary/5 px-3 py-2">
            <p className="text-[10px] uppercase tracking-wide text-muted-foreground">
              {(data as { countBasis?: string }).countBasis === "attribution"
                ? "Attribution matches"
                : "Chain-ID linked"}
            </p>
            <p className="mt-0.5 font-mono text-base font-semibold text-foreground" data-testid="linked-records">
              {data.hadithCount.toLocaleString()}
            </p>
          </div>
        </div>

        {signals.length > 0 && (
          <div className="mt-3 rounded-lg border border-border bg-muted/10 p-2.5">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] text-muted-foreground">
              <span className="font-semibold uppercase tracking-wide">Matched by</span>
              {signals.map((signal) => (
                <span key={signal.label}>
                  {signal.label}:{" "}
                  <span className="font-mono text-foreground">
                    {signal.value.toLocaleString()}
                  </span>
                </span>
              ))}
            </div>
            <p className="mt-1 text-[10px] leading-relaxed text-muted-foreground/80">
              The headline count comes from the imported chain graph only: every record
              contains this narrator&apos;s ID. The name, translation and Arabic-text
              signals are attribution hints and are never added to it. A shared kunya is
              a warning, not an identifier. The index, profile header and hadith list all
              use the same ID-only set.
            </p>
          </div>
        )}

        <p className="mt-4 text-sm leading-relaxed text-muted-foreground">{data.bio}</p>
        {data.notableFor && (
          <p className="mt-2 text-xs text-foreground">
            <span className="font-semibold text-primary">Notable for:</span>{" "}
            {data.notableFor}
          </p>
        )}
        {data.isStub && (
          <p className="mt-2 rounded-lg border border-dashed border-border bg-muted/20 px-3 py-2 text-[11px] text-muted-foreground">
            This profile is built from chain data only. No sourced biography has been
            reviewed for it yet.
          </p>
        )}
        <button
          onClick={() => setShowMore((value) => !value)}
          data-testid="details-toggle"
          className="mt-3 text-[11px] text-primary hover:underline sm:hidden"
        >
          {showMore ? "Hide details" : "More details"}
        </button>
        <div className={cn("sm:block", showMore ? "block" : "hidden")}>
          {data.transmissionMethod && (
            <p className="mt-2 rounded-lg border border-primary/20 bg-primary/5 px-3 py-2 text-[11px] text-muted-foreground">
              <span className="font-semibold text-primary">Transmission method: </span>
              {data.transmissionMethod}
            </p>
          )}
          {data.weaknessReason && (
            <p className="mt-2 rounded-lg border border-amber-500/25 bg-amber-500/5 px-3 py-2 text-[11px] text-amber-500/90">
              <span className="font-semibold">Critical assessment: </span>
              {data.weaknessReason}
            </p>
          )}
        </div>
      </header>

      <div className="mb-4 flex gap-1 rounded-xl border border-border bg-card p-1 sm:hidden">
        {(
          [
            { key: "profile", label: "Profile", icon: UserRound },
            { key: "network", label: "Network", icon: Network },
            { key: "hadiths", label: "Hadiths", icon: ScrollText },
          ] as const
        ).map(({ key, label, icon: Icon }) => (
          <button
            key={key}
            onClick={() => setTab(key)}
            data-testid={`tab-${key}`}
            className={cn(
              "flex flex-1 items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium transition-colors",
              tab === key
                ? "bg-primary/15 text-primary"
                : "text-muted-foreground hover:bg-muted/30",
            )}
          >
            <Icon className="h-3.5 w-3.5" />
            {label}
          </button>
        ))}
      </div>

      <div className="space-y-4">
        <div className={cn("space-y-4", tab !== "profile" && "hidden sm:block")}>
          {data.tier === "companion" ? (
            <>
              <ProfileSection title="Companion — honorific and uprightness" icon={UserRound}>
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-xs font-medium text-emerald-600 dark:text-emerald-400"
                    dir="rtl"
                    style={{ fontFamily: "'Amiri Quran', serif" }}
                  >
                    {data.honorific ?? "رضي الله عنه"}
                  </span>
                  <span
                    className="text-xs text-muted-foreground"
                    dir="rtl"
                    style={{ fontFamily: "'Amiri Quran', serif" }}
                  >
                    {data.reliabilityArabic}
                  </span>
                  {(data.groups ?? []).map((group) => (
                    <span
                      key={group}
                      className="rounded-full border border-border bg-muted/30 px-2 py-0.5 text-[10px] capitalize text-muted-foreground"
                    >
                      {group.replace(/-/g, " ")}
                    </span>
                  ))}
                </div>
                <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                  The Companions are praised as a generation in Quran 9:100 and 48:29.
                  Their uprightness (ʿadāla) is a principle, not a personal reliability
                  grade, so this page does not show a thiqa/saduq/da'if chip.{" "}
                  <Link href="/seerah">
                    <span className="text-primary hover:underline">Read the Seerah</span>
                  </Link>
                  .
                </p>
                {personQuery.data ? (
                  <>
                    <dl className="mt-3 grid grid-cols-2 gap-2 text-xs sm:grid-cols-4">
                      <div className="rounded-lg border border-border bg-muted/10 px-2.5 py-2">
                        <dt className="text-[10px] uppercase tracking-wide text-muted-foreground">Converted</dt>
                        <dd className="mt-0.5 font-medium text-foreground">
                          {personQuery.data.dates.conversionAH != null
                            ? `${personQuery.data.dates.conversionAH} AH`
                            : "Not recorded"}
                        </dd>
                      </div>
                      <div className="rounded-lg border border-border bg-muted/10 px-2.5 py-2">
                        <dt className="text-[10px] uppercase tracking-wide text-muted-foreground">With the Prophet ﷺ</dt>
                        <dd className="mt-0.5 font-medium text-foreground">
                          {personQuery.data.yearsWithProphet
                            ? `${personQuery.data.yearsWithProphet[0]}–${personQuery.data.yearsWithProphet[1]} AH`
                            : "Not recorded"}
                        </dd>
                      </div>
                      <div className="rounded-lg border border-border bg-muted/10 px-2.5 py-2">
                        <dt className="text-[10px] uppercase tracking-wide text-muted-foreground">Age at his death</dt>
                        <dd className="mt-0.5 font-medium text-foreground">
                          {personQuery.data.ageAtProphetDeath != null
                            ? `${personQuery.data.ageAtProphetDeath}`
                            : "Not recorded"}
                        </dd>
                      </div>
                      <div className="rounded-lg border border-border bg-muted/10 px-2.5 py-2">
                        <dt className="text-[10px] uppercase tracking-wide text-muted-foreground">Young Companion</dt>
                        <dd className="mt-0.5 font-medium text-foreground">
                          {personQuery.data.youngCompanion ? "Yes" : "—"}
                        </dd>
                      </div>
                    </dl>
                    <div className="mt-3">
                      <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                        Companions and the Quran
                      </p>
                      <div className="mt-1 flex flex-wrap gap-1.5">
                        {[
                          { label: "Quran 9:100", href: "/quran/9/100" },
                          { label: "Quran 48:29", href: "/quran/48/29" },
                          { label: "Quran 33:6", href: "/quran/33/6" },
                        ].map((reference) => (
                          <Link key={reference.label} href={reference.href}>
                            <span className="rounded-full border border-border bg-card px-2 py-0.5 text-[11px] text-primary hover:underline">
                              {reference.label}
                            </span>
                          </Link>
                        ))}
                      </div>
                    </div>
                  </>
                ) : null}
              </ProfileSection>

              {personQuery.data && personQuery.data.notes.length > 0 ? (
                <ProfileSection title="Sourced notes" icon={Info}>
                  <ul className="space-y-2">
                    {personQuery.data.notes.map((note, index) => (
                      <li key={index} className="rounded-lg border border-border bg-muted/10 p-2.5">
                        <p className="text-xs leading-relaxed text-muted-foreground">{note.text}</p>
                        <p className="mt-1 text-[10px] text-muted-foreground/70">Source: {note.source}</p>
                      </li>
                    ))}
                  </ul>
                </ProfileSection>
              ) : null}

              {personQuery.data && personQuery.data.reports.length > 0 ? (
                <ProfileSection title="Notes on narrations" icon={ScrollText}>
                  <ul className="space-y-2">
                    {personQuery.data.reports.map((report, index) => (
                      <li key={`${report.collectionId}-${report.hadithNumber}-${index}`}>
                        <Link href={hadithHref(report.collectionId, report.hadithNumber)}>
                          <div className="rounded-lg border border-border bg-muted/10 p-2.5 transition-colors hover:border-primary/40">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="rounded-full border border-primary/25 bg-primary/10 px-2 py-0.5 text-[10px] font-medium capitalize text-primary">
                                {report.classification}
                              </span>
                              <span className="font-mono text-[10px] text-muted-foreground">
                                {report.collectionId} #{report.hadithNumber}
                              </span>
                              {report.countedAsMarfu ? (
                                <span className="text-[10px] text-muted-foreground">counted as marfu'</span>
                              ) : null}
                            </div>
                            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{report.note}</p>
                            <p className="mt-1 text-[10px] text-muted-foreground/70">Source: {report.source}</p>
                          </div>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </ProfileSection>
              ) : null}

              {personQuery.data && personQuery.data.corrections.length > 0 ? (
                <ProfileSection title="Corrections" icon={Info}>
                  <ul className="space-y-2">
                    {personQuery.data.corrections.map((note, index) => (
                      <li key={index} className="rounded-lg border border-border bg-muted/10 p-2.5">
                        <p className="text-xs leading-relaxed text-muted-foreground">{note.text}</p>
                        <p className="mt-1 text-[10px] text-muted-foreground/70">Source: {note.source}</p>
                      </li>
                    ))}
                  </ul>
                </ProfileSection>
              ) : null}

              {personQuery.data?.israiliyyatCaution ? (
                <div className="rounded-lg border border-amber-500/25 bg-amber-500/5 p-3">
                  <p className="text-[11px] font-semibold text-amber-600 dark:text-amber-400">
                    Isra'iliyyat caution
                  </p>
                  <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">
                    {personQuery.data.israiliyyatCaution.text} — {personQuery.data.israiliyyatCaution.scholar} (
                    {personQuery.data.israiliyyatCaution.source})
                  </p>
                  <Link href="/israiliyyat">
                    <span className="mt-1 inline-block text-[11px] text-primary hover:underline">
                      Read the article on the three categories →
                    </span>
                  </Link>
                </div>
              ) : null}
            </>
          ) : (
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
          )}
        </div>

        <div className={cn("space-y-4", tab !== "network" && "hidden sm:block")}>
          <ProfileSection
            title="Chain inspector"
            icon={Network}
            actions={
              <span className="text-[10px] text-muted-foreground" data-testid="chain-edge-count">
                {data.teachersResolved.length + data.studentsResolved.length} recorded edges
              </span>
            }
          >
            {(() => {
              const edges = [
                ...data.teachersResolved.map((person, index) => ({
                  key: `teacher-${index}`,
                  relation: "teacher" as const,
                  person,
                })),
                ...data.studentsResolved.map((person, index) => ({
                  key: `student-${index}`,
                  relation: "student" as const,
                  person,
                })),
              ];
              if (edges.length === 0) {
                return (
                  <p className="text-xs text-muted-foreground">
                    No teacher or student edge is recorded for this narrator yet. The chain
                    graph only links IDs, so nothing is inferred from a similar name.
                  </p>
                );
              }
              const selected = edges.find((edge) => edge.key === inspectEdge) ?? edges[0];
              return (
                <div className="space-y-3">
                  <p className="text-xs leading-relaxed text-muted-foreground">
                    Pick one recorded edge. The inspector shows the direction (who heard from
                    whom), the person&apos;s reliability and dates, and links to the full
                    profile. A shared kunya or a similar name is never treated as an identity.
                  </p>
                  <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto]">
                    <select
                      data-testid="chain-inspector-select"
                      aria-label="Inspect a chain edge"
                      value={selected.key}
                      onChange={(event) => setInspectEdge(event.target.value)}
                      className="focus-ring w-full rounded-lg border border-border bg-background px-3 py-2 text-xs text-foreground"
                    >
                      {edges.map((edge) => (
                        <option key={edge.key} value={edge.key}>
                          {edge.relation === "teacher" ? "Heard from" : "Narrated to"}:{" "}
                          {edge.person.name}
                        </option>
                      ))}
                    </select>
                    <span className="self-center rounded-full border border-primary/20 bg-primary/10 px-2.5 py-1 text-[10px] font-medium text-primary">
                      {selected.relation === "teacher" ? "Teacher → narrator" : "Narrator → student"}
                    </span>
                  </div>
                  <div
                    data-testid="chain-inspector-detail"
                    className="rounded-xl border border-border bg-muted/20 p-3"
                  >
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <p className="text-sm font-semibold text-foreground">
                        {selected.person.id ? (
                          <Link href={narratorHref(selected.person.id)}>
                            <span className="text-primary hover:underline">
                              {selected.person.name}
                            </span>
                          </Link>
                        ) : (
                          selected.person.name
                        )}
                      </p>
                      <span className="text-[10px] text-muted-foreground">
                        {selected.person.reliability ?? "Reliability not recorded"}
                      </span>
                    </div>
                    <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-muted-foreground">
                      <span>d. {selected.person.diedAH != null ? `${selected.person.diedAH} AH` : "—"}</span>
                      <span>
                        {selected.relation === "teacher"
                          ? "This narrator heard from this person"
                          : "This person narrated from this narrator"}
                      </span>
                      {selected.person.id == null && (
                        <span className="text-amber-500">No linked profile (stub edge)</span>
                      )}
                    </div>
                  </div>
                </div>
              );
            })()}
          </ProfileSection>

          <ProfileSection
            title="Teachers — who he heard from"
            icon={GraduationCap}
            actions={
              data.teachersResolved.length > 12 && (
                <button
                  onClick={() => setShowAllTeachers((value) => !value)}
                  className="text-[10px] text-primary hover:underline"
                >
                  {showAllTeachers
                    ? "Show fewer"
                    : `Show all ${data.teachersResolved.length}`}
                </button>
              )
            }
          >
            {data.teachersResolved.length === 0 ? (
              <p className="text-xs text-muted-foreground">No teachers recorded.</p>
            ) : (
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {(showAllTeachers
                  ? data.teachersResolved
                  : data.teachersResolved.slice(0, 12)
                ).map((person) => (
                  <PersonChip key={`teacher-${person.name}`} person={person} relation="teacher" />
                ))}
              </div>
            )}
          </ProfileSection>

          <ProfileSection
            title="Students — who narrated from him"
            icon={Users}
            actions={
              data.studentsResolved.length > 12 && (
                <button
                  onClick={() => setShowAllStudents((value) => !value)}
                  className="text-[10px] text-primary hover:underline"
                >
                  {showAllStudents
                    ? "Show fewer"
                    : `Show all ${data.studentsResolved.length}`}
                </button>
              )
            }
          >
            {data.studentsResolved.length === 0 ? (
              <p className="text-xs text-muted-foreground">No students recorded.</p>
            ) : (
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {(showAllStudents
                  ? data.studentsResolved
                  : data.studentsResolved.slice(0, 12)
                ).map((person) => (
                  <PersonChip key={`student-${person.name}`} person={person} relation="student" />
                ))}
              </div>
            )}
          </ProfileSection>
        </div>

        <div className={cn(tab !== "hadiths" && "hidden sm:block")}>
          <ProfileSection
            title="Hadith associated with this narrator"
            icon={ScrollText}
            actions={
              <span className="text-[10px] text-muted-foreground" data-testid="hadiths-linked">
                {data.hadithCount.toLocaleString()} linked
              </span>
            }
          >
            <div className="mb-3 flex flex-wrap items-center gap-2">
              <SlidersHorizontal className="h-3.5 w-3.5 text-muted-foreground" />
              <select
                value={collection}
                onChange={(event) => {
                  setCollection(event.target.value);
                  resetPage();
                }}
                className="rounded-lg border border-border bg-background px-2 py-1 text-[11px] text-foreground"
              >
                <option value="">All collections</option>
                {(collections.data ?? []).map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name}
                  </option>
                ))}
              </select>
              <select
                value={grade}
                onChange={(event) => {
                  setGrade(event.target.value);
                  resetPage();
                }}
                className="rounded-lg border border-border bg-background px-2 py-1 text-[11px] text-foreground"
              >
                <option value="">All grades</option>
                {GRADE_FILTERS.map((value) => (
                  <option key={value} value={value}>
                    {value}
                  </option>
                ))}
              </select>
              {(collection || grade) && (
                <button
                  onClick={() => {
                    setCollection("");
                    setGrade("");
                    resetPage();
                  }}
                  className="text-[11px] text-primary hover:underline"
                >
                  Clear
                </button>
              )}
            </div>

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
                  <p className="text-[11px] leading-relaxed text-muted-foreground" data-testid="hadiths-note">
                    {hadithData.matchNote} {hadithData.total.toLocaleString()} record
                    {hadithData.total === 1 ? "" : "s"} matched
                    {collection || grade ? " with the current filters" : ""}.
                  </p>
                </div>

                {hadithData.hadiths.length === 0 ? (
                  <p className="text-xs text-muted-foreground">
                    No imported record matches these filters.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {hadithData.hadiths.map((hadith) => (
                      <Link
                        key={hadith.id}
                        href={hadithHref(hadith.collectionId, hadith.hadithNumber)}
                      >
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
      </div>

      <p className="mt-6 text-[10px] leading-relaxed text-muted-foreground/80">
        {data.source.name}: {data.source.description} Every critic statement names
        its author; no grade is presented without attribution. This page is not a
        substitute for the full published rijāl works.
      </p>
    </div>
  );
}
