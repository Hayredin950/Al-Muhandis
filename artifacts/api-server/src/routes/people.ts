import { Router, type IRouter } from "express";
import {
  NARRATOR_DB,
  findNarratorById,
  findNarratorByName,
  type NarratorEntry,
} from "../data/narrators.js";
import {
  PEOPLE_META,
  EXTRA_PEOPLE,
  COMPANION_GROUPS,
  SUCCESSOR_GROUPS,
  COMPANION_REPORTS,
  HEARING_DISPUTES,
  EDGE_EVIDENCE,
  PERSON_DATES,
  PLACES,
  TIMELINE_EVENTS,
  SEERAH,
  ISRAILIYYAT_ARTICLE,
  type PersonRole,
  type PersonTier,
  type ExtraPerson,
} from "../data/people.js";

const router: IRouter = Router();

const TIER_LABELS: Record<PersonTier, string> = {
  companion: "Companions",
  tabii: "Successors (Tabi'in)",
  tabi_tabiin: "Successors of the Successors",
  madhhab_imam: "Imams of the schools",
  hadith_compiler: "Hadith imams and compilers",
  hadith_critic: "Hadith critics",
  grader: "Graders",
  narrator: "All narrators",
};

const TIER_ORDER: PersonTier[] = [
  "companion",
  "tabii",
  "tabi_tabiin",
  "madhhab_imam",
  "hadith_compiler",
  "hadith_critic",
  "grader",
  "narrator",
];

const TIER_DESCRIPTIONS: Record<PersonTier, string> = {
  companion:
    "Those who met the Prophet ﷺ believing in him and died upon that belief. Their uprightness is a principle, not a personal reliability grade, so no thiqa/saduq/da'if chip is shown for them.",
  tabii:
    "The generation after the Companions. Entries show only sourced roles and dates; no verdict is invented.",
  tabi_tabiin:
    "The generation after the Successors, including the early compilers and teachers of the hadith tradition.",
  madhhab_imam:
    "The eponyms of the four Sunni schools of law, with their works and roles. This directory does not derive rulings.",
  hadith_compiler:
    "The compilers of the major hadith collections. Per-hadith grades in this app come from the published editions, not from this directory record.",
  hadith_critic:
    "Scholars whose works record narrator verdicts and hadith criticism. Each assessment is attributed to its author.",
  grader:
    "Contemporary or later graders whose published verdicts are named in this app. Every grade chip links to the grader.",
  narrator:
    "Narrators in the curated study set who are not assigned to a more specific tier.",
};

interface PersonSummary {
  key: string;
  name: string;
  nameArabic: string;
  tier: PersonTier;
  roles: PersonRole[];
  honorific: string | null;
  honorificEnglish: string | null;
  diedAH: number | null;
  region: string | null;
  female: boolean;
  groups: string[];
  href: string;
  kind: "curated" | "directory";
  seerahUrl?: string;
}

function tierFor(entry: NarratorEntry): PersonTier {
  const tier = entry.tier;
  if (tier && tier !== "prophet") return tier;
  return "narrator";
}

function summarizeEntry(entry: NarratorEntry): PersonSummary {
  const meta = PEOPLE_META[entry.id];
  return {
    key: entry.id,
    name: entry.name,
    nameArabic: entry.nameArabic,
    tier: tierFor(entry),
    roles: entry.roles ?? meta?.roles ?? ["narrator"],
    honorific: entry.honorific ?? meta?.honorific ?? null,
    honorificEnglish: meta?.honorificEnglish ?? null,
    diedAH: entry.diedAH ?? null,
    region: entry.region ?? null,
    female: meta?.female ?? false,
    groups: entry.groups ?? meta?.groups ?? [],
    href: `/narrators/${entry.id}`,
    kind: "curated",
  };
}

function summarizeExtra(person: ExtraPerson): PersonSummary {
  return {
    key: person.key,
    name: person.name,
    nameArabic: person.nameArabic,
    tier: person.tier,
    roles: person.roles,
    honorific: person.honorific,
    honorificEnglish: null,
    diedAH: person.diedAH ?? null,
    region: person.region ?? null,
    female: false,
    groups: person.groups ?? [],
    href: `/people/${person.key}`,
    kind: "directory",
  };
}

function allPeople(): PersonSummary[] {
  return [
    ...NARRATOR_DB.map(summarizeEntry),
    ...EXTRA_PEOPLE.map(summarizeExtra),
  ];
}

function peopleByTier(): Array<{
  key: PersonTier;
  label: string;
  description: string;
  count: number;
  people: PersonSummary[];
}> {
  const people = allPeople();
  return TIER_ORDER.map((tier) => {
    // The "Narrators" tab is a complete view of the curated narrator corpus,
    // not the three directory-only people whose primary tier happens to be
    // `narrator`. Its count therefore equals the real list length.
    const group = (tier === "narrator"
      ? NARRATOR_DB.map(summarizeEntry)
      : people.filter((person) => person.tier === tier)
    ).sort((a, b) => (a.diedAH ?? 9999) - (b.diedAH ?? 9999) || a.name.localeCompare(b.name));
    return {
      key: tier,
      label: TIER_LABELS[tier],
      description: TIER_DESCRIPTIONS[tier],
      count: group.length,
      people: group,
    };
  });
}

/** AH → approximate Gregorian year. The AH year straddles two CE years. */
function ahToCe(ah: number): number {
  return Math.floor(622 + ah - ah / 33.7);
}

function ceLabel(interval: { from: number; to: number } | undefined): string | null {
  if (!interval) return null;
  const from = ahToCe(interval.from);
  const to = ahToCe(interval.to);
  return from === to ? `c. ${from} CE` : `c. ${from}–${to} CE`;
}

interface Interval {
  from: number;
  to: number;
  source: string;
  confidence: "high" | "medium" | "low";
}

function resolveDates(key: string): {
  birth?: Interval;
  death?: Interval;
  places: Array<{ place: string; role: string; from?: number; to?: number; source: string }>;
  conversionAH?: number;
} {
  const record = PERSON_DATES[key];
  const entry = key === "prophet" ? findNarratorById("prophet") : findNarratorById(key);
  const extra = EXTRA_PEOPLE.find((person) => person.key === key);

  let birth = record?.birth;
  if (!birth && entry?.bornAH != null) {
    birth = {
      from: entry.bornAH,
      to: entry.bornAH,
      source: "Curated narrator entry (single reported year)",
      confidence: "medium",
    };
  }
  let death = record?.death;
  if (!death && entry?.diedAH != null) {
    death = {
      from: entry.diedAH,
      to: entry.diedAH,
      source: "Curated narrator entry (single reported year)",
      confidence: "medium",
    };
  }
  if (!death && extra?.diedAH != null) {
    death = {
      from: extra.diedAH,
      to: extra.diedAH,
      source: extra.source,
      confidence: "medium",
    };
  }

  return {
    birth,
    death,
    places: record?.places ?? [],
    conversionAH: record?.conversionAH ?? PEOPLE_META[key]?.conversionAH,
  };
}

function resolveName(key: string): string {
  const entry = findNarratorById(key);
  if (entry) return entry.name;
  const extra = EXTRA_PEOPLE.find((person) => person.key === key);
  if (extra) return extra.name;
  return key;
}

function teachesName(entry: NarratorEntry | undefined, personKey: string, name: string): boolean {
  if (!entry) return false;
  const target = personKey.toLowerCase();
  const wanted = name.toLowerCase();
  const matches = (value: string) => {
    if (!value) return false;
    const lower = value.toLowerCase();
    if (lower === wanted) return true;
    const resolved = findNarratorByName(value);
    return resolved?.id.toLowerCase() === target;
  };
  return entry.teachers.some(matches) || entry.students.some(matches);
}

const EARLIEST_HEARING = {
  value: 5,
  source:
    "Advisory default: five lunar years, the age at which a child can distinguish and report what he heard. This follows the practice of the hadith scholars in accepting the reports of young Companions; it is a configurable heuristic, not a hadith grade. See Ibn al-Salah, Muqaddimat Ibn al-Salah (on the reports of young Companions) and Ibn Hajar, Tahdhib al-Tahdhib.",
};

function meetingVerdictLabel(verdict: string): string {
  switch (verdict) {
    case "attested":
      return "Attested hearing";
    case "listed":
      return "Listed teacher/student";
    case "likely":
      return "Likely meeting";
    case "possible":
      return "Possible meeting";
    case "impossible":
      return "Impossible";
    case "disputed":
      return "Disputed";
    default:
      return "Insufficient data";
  }
}

function analyzeMeeting(studentKey: string, teacherKey: string, minAge: number) {
  const studentEntry = findNarratorById(studentKey);
  const teacherEntry = findNarratorById(teacherKey);
  const extraStudent = EXTRA_PEOPLE.find((person) => person.key === studentKey);
  const extraTeacher = EXTRA_PEOPLE.find((person) => person.key === teacherKey);

  if ((!studentEntry && !extraStudent) || (!teacherEntry && !extraTeacher)) {
    return null;
  }

  const student = resolveDates(studentKey);
  const teacher = resolveDates(teacherKey);
  const studentName = resolveName(studentKey);
  const teacherName = resolveName(teacherKey);

  const reasons: string[] = [];
  const sources = new Set<string>();
  const addSource = (value?: string | null) => {
    if (value) sources.add(value);
  };

  if (student.birth) addSource(student.birth.source);
  if (student.death) addSource(student.death.source);
  if (teacher.birth) addSource(teacher.birth.source);
  if (teacher.death) addSource(teacher.death.source);

  const edgeKey = `${studentKey}>${teacherKey}`;
  const edge = EDGE_EVIDENCE[edgeKey];
  const dispute = HEARING_DISPUTES.find(
    (item) => item.student === studentKey && item.teacher === teacherKey,
  );
  if (dispute) {
    for (const position of dispute.positions) addSource(position.source);
  }
  if (edge) addSource(edge.source);

  const base = {
    student: {
      key: studentKey,
      name: studentName,
      tier: studentEntry?.tier ?? (extraStudent?.tier as PersonTier | undefined) ?? null,
      birth: student.birth ?? null,
      death: student.death ?? null,
      birthCe: student.birth ? ceLabel(student.birth) : null,
      deathCe: student.death ? ceLabel(student.death) : null,
      conversionAH: student.conversionAH ?? null,
    },
    teacher: {
      key: teacherKey,
      name: teacherName,
      tier: teacherEntry?.tier ?? (extraTeacher?.tier as PersonTier | undefined) ?? null,
      birth: teacher.birth ?? null,
      death: teacher.death ?? null,
      birthCe: teacher.birth ? ceLabel(teacher.birth) : null,
      deathCe: teacher.death ? ceLabel(teacher.death) : null,
    },
    earliestHearingAge: { value: minAge, source: EARLIEST_HEARING.source },
  };

  // A meeting cannot even be considered without the student's birth and the
  // teacher's death. Missing data is reported as such — never guessed.
  if (!student.birth || !teacher.death) {
    const missing: string[] = [];
    if (!student.birth) missing.push(`the birth year of ${studentName}`);
    if (!teacher.death) missing.push(`the death year of ${teacherName}`);
    reasons.push(
      `Insufficient data: the sourced record is missing ${missing.join(" and ")}. A verdict is not asserted.`,
    );
    return {
      ...base,
      verdict: "insufficient",
      verdictLabel: meetingVerdictLabel("insufficient"),
      window: null,
      reasons,
      sources: [...sources],
      edge: edge ?? null,
      dispute: dispute ?? null,
      positions: {
        contemporaneity: "Cannot be assessed from the current sourced dates.",
        provenMeeting:
          "No verdict. Missing dates are not replaced with assumptions; import a sourced birth/death record to enable the analysis.",
      },
    };
  }

  const studentDeath = student.death;
  const teacherBirth = teacher.birth;

  const optimisticStart = student.birth.from + minAge;
  const pessimisticStart = student.birth.to + minAge;
  // A Companion cannot hear from the Prophet ﷺ before accepting Islam. When the
  // sourced conversion year is recorded, it sets the later bound of the window.
  const conversionStart =
    teacherKey === "prophet" && student.conversionAH != null ? student.conversionAH : null;
  const effectiveStart = Math.max(optimisticStart, conversionStart ?? Number.NEGATIVE_INFINITY);
  const effectivePessimisticStart = Math.max(
    pessimisticStart,
    conversionStart ?? Number.NEGATIVE_INFINITY,
  );
  const teacherLatestDeath = teacher.death.to;
  const teacherEarliestDeath = teacher.death.from;
  const studentEarliestDeath = studentDeath?.from ?? Infinity;
  const studentLatestDeath = studentDeath?.to ?? Infinity;

  const noChronologicalOverlap =
    effectiveStart > teacherLatestDeath ||
    (teacherBirth != null && studentEarliestDeath < teacherBirth.from);

  const windowStart = Math.max(effectiveStart, teacherBirth?.from ?? Number.NEGATIVE_INFINITY);
  const windowEnd = Math.min(studentLatestDeath, teacherLatestDeath);
  const conservativeStart = Math.max(
    effectivePessimisticStart,
    teacherBirth?.from ?? Number.NEGATIVE_INFINITY,
  );
  const conservativeEnd = Math.min(studentEarliestDeath, teacherEarliestDeath);

  const window =
    windowStart <= windowEnd
      ? {
          fromAH: windowStart,
          toAH: windowEnd,
          fromCE: ahToCe(windowStart),
          toCE: ahToCe(windowEnd),
          conservative: conservativeStart <= conservativeEnd,
        }
      : null;

  const listed =
    (studentEntry && teachesName(studentEntry, teacherKey, teacherName)) ||
    (teacherEntry && teachesName(teacherEntry, studentKey, studentName));

  const sharedPlace = student.places.find((studentPlace) =>
    teacher.places.some(
      (teacherPlace) => teacherPlace.place.toLowerCase() === studentPlace.place.toLowerCase(),
    ),
  );

  let verdict: "attested" | "listed" | "likely" | "possible" | "impossible" | "disputed" | "insufficient" =
    "possible";

  if (dispute) {
    verdict = "disputed";
    reasons.push(dispute.summary);
  } else if (edge) {
    verdict = edge.tier;
    reasons.push(`Edge evidence: ${edge.tier}. ${edge.source}`);
  } else if (noChronologicalOverlap) {
    verdict = "impossible";
  } else if (listed) {
    verdict = "listed";
  } else if (window) {
    const span = window.toAH - window.fromAH;
    verdict = sharedPlace && span >= 10 ? "likely" : "possible";
  }

  if (verdict === "impossible") {
    reasons.push(
      `${studentName} could not have reached the age of ${minAge} before ${teacherName} died, or died before ${teacherName} was born. The sourced ranges do not overlap.`,
    );
  } else if (window) {
    reasons.push(
      `Their sourced lifespans allow a hearing window of ${window.fromAH}–${window.toAH} AH (c. ${window.fromCE}–${window.toCE} CE), after applying the minimum hearing age of ${minAge}.`,
    );
    if (conversionStart != null) {
      reasons.push(
        `${studentName} accepted Islam in ${conversionStart} AH, and the Prophet ﷺ died in ${teacherLatestDeath} AH; the recorded window is therefore ${conversionStart}–${teacherLatestDeath} AH.`,
      );
    }
    if (teacherBirth) {
      reasons.push(
        `${teacherName}'s birth is recorded as ${teacherBirth.from}${teacherBirth.to !== teacherBirth.from ? `–${teacherBirth.to}` : ""} AH; ${studentName}'s birth as ${student.birth.from}${student.birth.to !== student.birth.from ? `–${student.birth.to}` : ""} AH.`,
      );
    }
  }

  if (verdict !== "impossible" && verdict !== "attested" && verdict !== "disputed") {
    reasons.push(
      "Overlap only permits a meeting; it does not prove one. No direct hearing wording (sami'tu/haddathana) is recorded for this pair in the dataset.",
    );
  }

  return {
    ...base,
    verdict,
    verdictLabel: meetingVerdictLabel(verdict),
    window,
    reasons,
    sources: [...sources],
    edge: edge ?? null,
    dispute: dispute ?? null,
    positions: {
      contemporaneity:
        verdict === "impossible"
          ? "The sourced lifespans do not overlap after the minimum hearing age is applied."
          : "The sourced lifespans overlap; contemporaneity is possible.",
      provenMeeting:
        verdict === "attested"
          ? "A text witness in the cited source uses an explicit hearing wording for this pair, so the meeting is attested."
          : verdict === "disputed"
            ? "Scholars disagree: one position affirms the meeting, another treats the report as mursal. Both positions are shown with their sources."
            : verdict === "listed"
              ? "The teacher/student relationship is listed in the curated biography, but no explicit hearing wording is cited here."
              : verdict === "impossible"
                ? "No meeting is possible on the sourced dates; no text witness overrides them."
                : "No direct text witness is recorded, so the meeting is not proven from this data.",
    },
  };
}

/** People hub: every tier, grouped, with directory links. */
router.get("/people", async (_req, res): Promise<void> => {
  const tiers = peopleByTier();
  res.json({
    tiers,
    total: tiers.reduce((sum, tier) => sum + tier.count, 0),
    uniqueTotal: allPeople().length,
    companionGroups: COMPANION_GROUPS,
    successorGroups: SUCCESSOR_GROUPS,
    seerah: {
      title: "The Seerah of the Messenger ﷺ",
      href: "/seerah",
      note: "The Prophet ﷺ is a separate entity, not a narrator row. His biography links only to the Quran, the hadith corpus and named classical works.",
    },
    source: {
      id: "al-muhandis-people",
      name: "Al-Muhandis people model",
      description:
        "One people model with multi-role tags and a primary tier. Curated narrators redirect to their sourced profiles; directory-only people keep their profile at the level of works and roles until a page-level source is imported.",
    },
  });
});

/** Seerah: sourced outline only, never free AI biography. */
router.get("/seerah", async (_req, res): Promise<void> => {
  const prophet = findNarratorById("prophet");
  const companions = NARRATOR_DB.filter((entry) => tierFor(entry) === "companion");
  res.json({
    entity: {
      key: "prophet",
      name: "Messenger of Allah ﷺ",
      nameArabic: prophet?.nameArabic ?? "مُحَمَّدٌ رَسُولُ اللَّهِ ﷺ",
      honorific: "ﷺ",
      bornAH: prophet?.bornAH ?? -53,
      diedAH: prophet?.diedAH ?? 11,
      bornCE: ahToCe(prophet?.bornAH ?? -53),
      diedCE: ahToCe(prophet?.diedAH ?? 11),
      isNarrator: false,
      hasGrade: false,
    },
    companionCount: companions.length,
    companionsHref: "/people?tier=companion",
    sections: SEERAH,
    timeline: TIMELINE_EVENTS,
    note:
      "Every paragraph is a short, neutral statement tied to a Quran verse, a hadith in this corpus, or a named classical work. No image of the Prophet ﷺ, the Companions or the angels is shown.",
    source: {
      id: "al-muhandis-seerah",
      name: "Al-Muhandis Seerah outline",
      description:
        "Quran verses, hadith records in this app, and named classical works. The page does not ask a model to write biography.",
    },
  });
});

/** Isra'iliyyat article used by Companion and narrator pages. */
router.get("/israiliyyat", async (_req, res): Promise<void> => {
  res.json(ISRAILIYYAT_ARTICLE);
});

/** Meeting engine: any (student, teacher) pair. */
router.get("/people/meeting", async (req, res): Promise<void> => {
  const studentKey = String(req.query.student ?? "").trim();
  const teacherKey = String(req.query.teacher ?? "").trim();
  const requestedMinAge = Number.parseInt(String(req.query.minAge ?? ""), 10);
  const minAge =
    Number.isFinite(requestedMinAge) && requestedMinAge >= 1 && requestedMinAge <= 25
      ? requestedMinAge
      : EARLIEST_HEARING.value;

  if (!studentKey || !teacherKey) {
    res.status(400).json({
      error: "Both student and teacher keys are required.",
      example: "/api/people/meeting?student=hasan-basri&teacher=abu-huraira",
    });
    return;
  }

  const analysis = analyzeMeeting(studentKey, teacherKey, minAge);
  if (!analysis) {
    res.status(404).json({ error: "One or both people are not in the people model." });
    return;
  }

  res.json({
    ...analysis,
    settings: {
      earliestHearingAge: minAge,
      defaultEarliestHearingAge: EARLIEST_HEARING.value,
      source: EARLIEST_HEARING.source,
      configurable: true,
    },
    advisory:
      "This analysis uses sourced date ranges and evidence tiers. It is an advisory reading, not a hadith grade; a mudallis flag or a possible meeting never changes a hadith's grade.",
  });
});

/** Person profile: curated metadata + directory records + dates + groups. */
router.get("/people/:key", async (req, res): Promise<void> => {
  const key = String(req.params.key);

  if (key === "prophet") {
    res.status(404).json({
      error: "The Messenger ﷺ is a separate entity, not a people-directory narrator.",
      code: "prophet",
      seerahUrl: "/seerah",
    });
    return;
  }

  const entry = findNarratorById(key);
  const extra = EXTRA_PEOPLE.find((person) => person.key === key);
  if (!entry && !extra) {
    res.status(404).json({ error: "Person not found" });
    return;
  }

  const summary = entry ? summarizeEntry(entry) : summarizeExtra(extra!);
  const meta = PEOPLE_META[key];
  const dates = resolveDates(key);

  const groups = (summary.groups ?? [])
    .map((groupKey) => COMPANION_GROUPS.find((group) => group.key === groupKey))
    .filter((group): group is (typeof COMPANION_GROUPS)[number] => Boolean(group));

  res.json({
    ...summary,
    nameArabic: entry?.nameArabic ?? extra?.nameArabic ?? "",
    bio: entry?.bio ?? extra?.summary ?? null,
    kunya: entry?.kunya ?? null,
    laqab: entry?.laqab ?? null,
    generation: entry?.generation ?? null,
    reliability: entry?.reliability ?? null,
    reliabilityArabic: entry?.reliabilityArabic ?? null,
    isCompanion: summary.tier === "companion",
    showsReliabilityChip: summary.tier !== "companion",
    works: extra?.works ?? [],
    summary: extra?.summary ?? null,
    source: extra?.source ?? null,
    narratorProfileUrl: entry ? `/narrators/${entry.id}` : null,
    seerahUrl: summary.tier === "companion" ? "/seerah" : null,
    dates: {
      birth: dates.birth ?? null,
      death: dates.death ?? null,
      birthCe: dates.birth ? ceLabel(dates.birth) : null,
      deathCe: dates.death ? ceLabel(dates.death) : null,
      conversionAH: dates.conversionAH ?? null,
      places: dates.places,
      conflicts: PERSON_DATES[key]?.conflicts ?? [],
    },
    groups,
    notes: meta?.notes ?? [],
    corrections: meta?.corrections ?? [],
    israiliyyatCaution: meta?.israiliyyatCaution ?? extra?.israiliyyatCaution ?? null,
    youngCompanion: meta?.youngCompanion ?? false,
    yearsWithProphet: meta?.yearsWithProphet ?? null,
    ageAtProphetDeath: meta?.ageAtProphetDeath ?? null,
    reports: COMPANION_REPORTS[key] ?? [],
    places: PLACES,
    israiliyyatUrl: "/israiliyyat",
  });
});

export default router;
