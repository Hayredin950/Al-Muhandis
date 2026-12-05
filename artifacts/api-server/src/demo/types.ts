/**
 * Offline demo snapshot types.
 *
 * The snapshot is a bounded, attributed subset of the official QuranEnc and
 * HadeethEnc editions. It exists so a deployment without a database can still
 * show real, sourced content instead of an empty shell.
 */
export interface DemoSurah {
  id: number;
  number: number;
  nameArabic: string;
  nameTransliterated: string;
  nameEnglish: string;
  revelation: string;
  ayahCount: number;
  juzNumber: number;
  description: string;
}

export interface DemoAyah {
  id: number;
  surahId: number;
  ayahNumber: number;
  arabicText: string;
  translation: string;
  transliteration: string;
  juzNumber: number;
  pageNumber: number;
  audioUrl: string | null;
}

export interface DemoHadith {
  id: number;
  collectionId: string;
  hadithNumber: string;
  arabicText: string;
  translation: string;
  grade: string;
  gradeReason: string;
  narrator: string;
  topics: string[];
  sharh: string;
}

export interface DemoSource {
  id: string;
  name: string;
  publisher: string;
  url: string;
  content: string;
  edition?: string;
}

export interface DemoMeta {
  mode: "demo";
  label: string;
  generatedAt: string;
  coverage: {
    surahs: number;
    surahsWithText: number;
    ayahs: number;
    hadiths: number;
    coveredSurahs: number[];
  };
  sources: DemoSource[];
  notes: string[];
}
