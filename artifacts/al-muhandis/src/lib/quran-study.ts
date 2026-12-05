const basePath = import.meta.env.BASE_URL.replace(/\/$/, "");

export interface TafsirSourceRef {
  id: string;
  name: string;
  url: string;
}

export interface ClassicalTafsir {
  id: number;
  name: string;
  author: string;
  language: string;
  direction: "ltr" | "rtl";
  text: string;
  source: TafsirSourceRef;
}

export interface ClassicalTafsirsResponse {
  verseKey: string;
  tafsirs: ClassicalTafsir[];
  note: string;
}

export interface RelatedAyah {
  id: number;
  surahId: number;
  surahName: string;
  ayahNumber: number;
  arabicText: string;
  translation: string;
  score: number;
}

export interface RelatedAyahsResponse {
  ayahId: number;
  verseKey: string;
  related: RelatedAyah[];
  method: string;
  note: string;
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

export function fetchClassicalTafsirs(
  ayahId: number,
): Promise<ClassicalTafsirsResponse> {
  return getJson<ClassicalTafsirsResponse>(`/quran/ayahs/${ayahId}/tafsirs`);
}

export function fetchRelatedAyahs(
  ayahId: number,
): Promise<RelatedAyahsResponse> {
  return getJson<RelatedAyahsResponse>(`/quran/ayahs/${ayahId}/related`);
}
