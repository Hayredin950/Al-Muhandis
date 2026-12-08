const basePath = import.meta.env.BASE_URL.replace(/\/$/, "");

export interface ScholarOpinion {
  scholar: string;
  opinion: string;
  grade: string;
}

export interface NarratorCountBreakdown {
  total: number;
  field: number;
  translation: number;
  arabic: number;
  graph: number;
}

export interface SharedKunya {
  id: string;
  name: string;
  generation: string;
  diedAH: number | null;
  region: string;
}

export interface NarratorSummary {
  id: string;
  name: string;
  nameArabic: string;
  kunya?: string;
  /** Other curated narrators who use the same kunya. */
  kunyaSharedWith?: SharedKunya[];
  laqab?: string;
  generation: string;
  bornAH?: number;
  diedAH?: number;
  region: string;
  reliability: string;
  reliabilityArabic: string;
  bio: string;
  weaknessReason?: string;
  notableFor?: string;
  transmissionMethod?: string;
  teachers: string[];
  students: string[];
  scholarsOpinions: ScholarOpinion[];
  hadithCount: number;
  hadithCountBreakdown?: NarratorCountBreakdown;
  isStub?: boolean;
  tier?: string | null;
  roles?: string[] | null;
  honorific?: string | null;
  groups?: string[];
  /** Present on a corpus-backed (hadith-kg) record. */
  nameTransliterated?: boolean;
  isCorpusRecord?: boolean;
  corpusRank?: string;
  chainCount?: number;
  recordedName?: string;
  recordedNickname?: string;
  recordedLaqab?: string;
}

export interface NarratorSource {
  id: string;
  name: string;
  description: string;
  url: string;
  count: number;
}

export interface NarratorListResponse {
  total: number;
  narrators: NarratorSummary[];
  generations: string[];
  reliabilities: string[];
  source: NarratorSource;
}

export interface ResolvedPerson {
  name: string;
  requestedName?: string;
  id: string | null;
  generation: string | null;
  reliability: string | null;
  diedAH: number | null;
  isStub?: boolean;
}

export interface NarratorDetail extends NarratorSummary {
  teachersResolved: ResolvedPerson[];
  studentsResolved: ResolvedPerson[];
  verifiedChainLinks: number;
  isStub?: boolean;
  source: NarratorSource;
}

export interface NarratorHadith {
  id: string;
  collectionId: string;
  collectionName: string;
  hadithNumber: string;
  arabicText: string;
  translation: string;
  grade: string;
  gradeReason: string;
  narrator: string;
  topics: string[];
}

export interface NarratorHadithsResponse {
  narratorId: string;
  narratorName: string;
  matchMethod: "narrator_union" | "unavailable";
  matchNote: string;
  total: number;
  totalAll?: number;
  page: number;
  limit: number;
  hadiths: NarratorHadith[];
  source: NarratorSource;
}

async function getJson<T>(path: string): Promise<T> {
  const response = await fetch(`${basePath}/api${path}`, {
    credentials: "include",
  });
  if (!response.ok) {
    throw new Error(`Request failed (${response.status})`);
  }
  return (await response.json()) as T;
}

export function fetchNarrators(params: {
  q?: string;
  generation?: string;
  reliability?: string;
} = {}): Promise<NarratorListResponse> {
  const search = new URLSearchParams();
  if (params.q) search.set("q", params.q);
  if (params.generation) search.set("generation", params.generation);
  if (params.reliability) search.set("reliability", params.reliability);
  const suffix = search.toString() ? `?${search.toString()}` : "";
  return getJson<NarratorListResponse>(`/narrators${suffix}`);
}

export function fetchNarrator(id: string): Promise<NarratorDetail> {
  return getJson<NarratorDetail>(`/narrators/${encodeURIComponent(id)}`);
}

export interface HadithCollectionOption {
  id: string;
  name: string;
}

export function fetchHadithCollections(): Promise<HadithCollectionOption[]> {
  return getJson<HadithCollectionOption[]>("/hadith/collections");
}

export function fetchNarratorHadiths(
  id: string,
  page = 1,
  limit = 20,
  filters: { collection?: string; grade?: string } = {},
): Promise<NarratorHadithsResponse> {
  const search = new URLSearchParams({
    page: String(page),
    limit: String(limit),
  });
  if (filters.collection) search.set("collection", filters.collection);
  if (filters.grade) search.set("grade", filters.grade);
  return getJson<NarratorHadithsResponse>(
    `/narrators/${encodeURIComponent(id)}/hadiths?${search.toString()}`,
  );
}

export function reliabilityTone(reliability: string): {
  text: string;
  bg: string;
  border: string;
} {
  const value = reliability.toLowerCase();
  if (value === "prophet") {
    return { text: "text-amber-300", bg: "bg-amber-400/10", border: "border-amber-400/30" };
  }
  if (value === "companion") {
    return { text: "text-amber-400", bg: "bg-amber-500/10", border: "border-amber-500/25" };
  }
  if (value.includes("thiqa")) {
    return { text: "text-emerald-400", bg: "bg-emerald-500/10", border: "border-emerald-500/25" };
  }
  if (value.includes("saduq")) {
    return { text: "text-blue-400", bg: "bg-blue-500/10", border: "border-blue-500/25" };
  }
  if (value.includes("layyin")) {
    return { text: "text-yellow-400", bg: "bg-yellow-500/10", border: "border-yellow-500/25" };
  }
  if (value.includes("da'if") || value.includes("daif") || value.includes("weak")) {
    return { text: "text-amber-500", bg: "bg-amber-500/10", border: "border-amber-500/25" };
  }
  if (value.includes("matruk") || value.includes("kadhdhab")) {
    return { text: "text-red-500", bg: "bg-red-500/10", border: "border-red-500/25" };
  }
  return { text: "text-muted-foreground", bg: "bg-muted/30", border: "border-border" };
}
