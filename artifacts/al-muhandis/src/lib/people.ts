const basePath = import.meta.env.BASE_URL.replace(/\/$/, "");

export type PersonTier =
  | "companion"
  | "tabii"
  | "tabi_tabiin"
  | "madhhab_imam"
  | "hadith_compiler"
  | "hadith_critic"
  | "grader"
  | "narrator";

export type PersonRole = PersonTier | "prophet";

export interface PersonSummary {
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

export interface TierGroup {
  key: PersonTier;
  label: string;
  description: string;
  count: number;
  people: PersonSummary[];
}

export interface PersonGroup {
  key: string;
  label: string;
  description: string;
  source: string;
}

export interface PeopleResponse {
  tiers: TierGroup[];
  total: number;
  uniqueTotal?: number;
  companionGroups: PersonGroup[];
  successorGroups?: PersonGroup[];
  seerah: { title: string; href: string; note: string };
  source: { id: string; name: string; description: string };
}

export interface DateInterval {
  from: number;
  to: number;
  source: string;
  confidence: "high" | "medium" | "low";
}

export interface DateConflict {
  kind: "birth" | "death";
  positions: DateInterval[];
}

export interface PersonPlace {
  place: string;
  role: string;
  from?: number;
  to?: number;
  source: string;
}

export interface PersonNote {
  text: string;
  source: string;
}

export interface ReportClassification {
  collectionId: string;
  hadithNumber: string;
  classification: "marfu'" | "mawquf" | "mursal sahabi";
  note: string;
  source: string;
  countedAsMarfu: boolean;
  israiliyyat?: { scholar: string; source: string; text: string };
}

export interface PersonDetail extends Omit<PersonSummary, "groups"> {
  bio: string | null;
  kunya: string | null;
  laqab: string | null;
  generation: string | null;
  reliability: string | null;
  reliabilityArabic: string | null;
  isCompanion: boolean;
  showsReliabilityChip: boolean;
  works: string[];
  summary: string | null;
  source: string | null;
  narratorProfileUrl: string | null;
  dates: {
    birth: DateInterval | null;
    death: DateInterval | null;
    birthCe: string | null;
    deathCe: string | null;
    conversionAH: number | null;
    places: PersonPlace[];
    conflicts: DateConflict[];
  };
  groups: PersonGroup[];
  notes: PersonNote[];
  corrections: PersonNote[];
  israiliyyatCaution: { scholar: string; source: string; text: string } | null;
  youngCompanion: boolean;
  yearsWithProphet: [number, number] | null;
  ageAtProphetDeath: number | null;
  reports: ReportClassification[];
  places: Array<{ key: string; name: string; lat: number; lng: number; aliases: string[] }>;
  israiliyyatUrl: string;
}

export interface SeerahSection {
  key: string;
  title: string;
  summary: string;
  references: Array<{
    label: string;
    kind: "quran" | "hadith" | "book";
    collectionId?: string;
    number?: string;
    surah?: number;
    ayah?: number;
  }>;
}

export interface SeerahResponse {
  entity: {
    key: string;
    name: string;
    nameArabic: string;
    honorific: string;
    bornAH: number;
    diedAH: number;
    bornCE: number;
    diedCE: number;
    isNarrator: boolean;
    hasGrade: boolean;
  };
  companionCount: number;
  companionsHref: string;
  sections: SeerahSection[];
  timeline: Array<{ yearAH: number; label: string; source: string }>;
  note: string;
  source: { id: string; name: string; description: string };
}

export interface IsrailiyyatArticle {
  title: string;
  summary: string;
  categories: Array<{ key: string; label: string; text: string; source: string }>;
  caution: string;
}

export interface MeetingPosition {
  position: string;
  scholar: string;
  source: string;
}

export interface MeetingResponse {
  student: {
    key: string;
    name: string;
    tier: PersonTier | null;
    birth: DateInterval | null;
    death: DateInterval | null;
    birthCe: string | null;
    deathCe: string | null;
    conversionAH: number | null;
  };
  teacher: {
    key: string;
    name: string;
    tier: PersonTier | null;
    birth: DateInterval | null;
    death: DateInterval | null;
    birthCe: string | null;
    deathCe: string | null;
  };
  verdict: "attested" | "listed" | "likely" | "possible" | "impossible" | "disputed" | "insufficient";
  verdictLabel: string;
  window: {
    fromAH: number;
    toAH: number;
    fromCE: number;
    toCE: number;
    conservative: boolean;
  } | null;
  reasons: string[];
  sources: string[];
  edge: { tier: string; source: string } | null;
  dispute: {
    summary: string;
    positions: MeetingPosition[];
    confidence: string;
  } | null;
  positions: { contemporaneity: string; provenMeeting: string };
  earliestHearingAge: { value: number; source: string };
  settings: {
    earliestHearingAge: number;
    defaultEarliestHearingAge: number;
    source: string;
    configurable: boolean;
  };
  advisory: string;
}

async function getJson<T>(path: string): Promise<T> {
  const response = await fetch(`${basePath}/api${path}`, {
    credentials: "include",
  });
  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new Error(body?.error ?? `Request failed (${response.status})`);
  }
  return (await response.json()) as T;
}

export function fetchPeople(): Promise<PeopleResponse> {
  return getJson<PeopleResponse>("/people");
}

export function fetchPerson(key: string): Promise<PersonDetail> {
  return getJson<PersonDetail>(`/people/${encodeURIComponent(key)}`);
}

export function fetchSeerah(): Promise<SeerahResponse> {
  return getJson<SeerahResponse>("/seerah");
}

export function fetchIsrailiyyat(): Promise<IsrailiyyatArticle> {
  return getJson<IsrailiyyatArticle>("/israiliyyat");
}

export function fetchMeeting(student: string, teacher: string, minAge?: number): Promise<MeetingResponse> {
  const search = new URLSearchParams({ student, teacher });
  if (minAge != null) search.set("minAge", String(minAge));
  return getJson<MeetingResponse>(`/people/meeting?${search.toString()}`);
}

/** Honored name for display; never truncates the honorific. */
export function displayName(name: string, honorific?: string | null): string {
  if (!honorific) return name;
  const trimmed = name.trim();
  if (trimmed.endsWith(honorific)) return trimmed;
  return `${trimmed} ${honorific}`;
}
