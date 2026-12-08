import { useState, useRef, useEffect, useCallback, useMemo, Fragment } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Link, useParams, useLocation } from "wouter";
import {
  ChevronLeft, ChevronRight, Search, BookOpen, Volume2,
  X, Play, ExternalLink, Palette, Share2, Copy, Repeat,
  ChevronsUp, Target, BookText, FileText, Loader2, Info,
} from "lucide-react";
import { useListSurahs, useListAyahs, useGetAyahWords, getGetAyahWordsQueryKey } from "@workspace/api-client-react";
import { cn } from "@/lib/utils";
import { useAudioPlayer } from "@/contexts/audio-player";
import { useSettings } from "@/hooks/use-settings";
import { applyTajweed, TAJWEED_COLORS, TAJWEED_LABELS, type TajweedCategory } from "@/lib/tajweed";
import { shareVerse, copyVerseImage } from "@/lib/verse-share";
import { recordReading } from "@/lib/reading-tracker";
import { quranHref } from "@/lib/refs";
import { stripFootnoteMarkers } from "@/components/quran-footnotes";

const BASE_URL = import.meta.env.BASE_URL.replace(/\/$/, "");

const JUZ_STARTS: Record<number, string> = {
  1: "Al-Fatihah 1", 2: "Al-Baqarah 142", 3: "Al-Baqarah 253",
  4: "Al Imran 92", 5: "An-Nisa 24", 6: "An-Nisa 148",
  7: "Al-Ma'idah 82", 8: "Al-An'am 111", 9: "Al-A'raf 88",
  10: "Al-Anfal 41", 11: "At-Tawbah 93", 12: "Hud 6",
  13: "Yusuf 53", 14: "Al-Hijr 1", 15: "Al-Isra 1",
  16: "Al-Kahf 75", 17: "Al-Anbiya 1", 18: "Al-Mu'minun 1",
  19: "Al-Furqan 21", 20: "An-Naml 56", 21: "Al-Ankabut 46",
  22: "Al-Ahzab 31", 23: "Ya-Sin 28", 24: "Az-Zumar 32",
  25: "Fussilat 47", 26: "Al-Ahqaf 1", 27: "Adh-Dhariyat 31",
  28: "Al-Mujadila 1", 29: "Al-Mulk 1", 30: "An-Naba 1",
};

const SURAHS_WITH_KNOWN_JUZ: Record<number, number> = {
  1: 1, 2: 1, 3: 3, 4: 4, 5: 6, 6: 7, 7: 8, 8: 9, 9: 10,
  10: 11, 11: 11, 12: 12, 13: 13, 14: 13, 15: 14, 16: 14, 17: 15, 18: 15,
  19: 16, 20: 16, 21: 17, 22: 17, 23: 18, 24: 18, 25: 18, 26: 19, 27: 19,
  28: 20, 29: 20, 30: 21, 31: 21, 32: 21, 33: 21, 34: 22, 35: 22, 36: 22,
  37: 23, 38: 23, 39: 23, 40: 24, 41: 24, 42: 25, 43: 25, 44: 25, 45: 25,
  46: 26, 47: 26, 48: 26, 49: 26, 50: 26, 51: 26, 52: 27, 53: 27, 54: 27,
  55: 27, 56: 27, 57: 27, 58: 28, 59: 28, 60: 28, 61: 28, 62: 28, 63: 28,
  64: 28, 65: 28, 66: 28, 67: 29, 68: 29, 69: 29, 70: 29, 71: 29, 72: 29,
  73: 29, 74: 29, 75: 29, 76: 29, 77: 29, 78: 30, 79: 30, 80: 30, 81: 30,
  82: 30, 83: 30, 84: 30, 85: 30, 86: 30, 87: 30, 88: 30, 89: 30, 90: 30,
  91: 30, 92: 30, 93: 30, 94: 30, 95: 30, 96: 30, 97: 30, 98: 30, 99: 30,
  100: 30, 101: 30, 102: 30, 103: 30, 104: 30, 105: 30, 106: 30, 107: 30, 108: 30,
  109: 30, 110: 30, 111: 30, 112: 30, 113: 30, 114: 30,
};

const MUSHAF_STYLES = [
  { id: "amiri", label: "Madinah", sublabel: "Hafs · Amiri Quran", family: "'Amiri Quran', serif" },
  { id: "scheherazade", label: "Naskh", sublabel: "Hafs · Scheherazade", family: "'Scheherazade New', serif" },
  { id: "noto-naskh", label: "IndoPak", sublabel: "Hafs · Noto Naskh", family: "'Noto Naskh Arabic', serif" },
] as const;

interface SelectedAyah {
  id: number;
  ayahNumber: number;
  arabicText: string;
  translation: string;
  surahId: number;
  surahNumber: number;
  surahName: string;
  totalAyahs: number;
  transliteration?: string;
}

interface PageWord {
  position: number;
  lineNumber: number;
  arabicText: string;
  textUthmani: string;
  text: string;
  translation: string;
  transliteration: string;
  charType: string;
}

interface PageVerse {
  id: number;
  verseKey: string;
  surahNumber: number;
  ayahNumber: number;
  surahName: string;
  surahNameArabic?: string;
  surahAyahCount?: number;
  translation: string;
  juzNumber: number;
  pageNumber: number;
  hizbNumber: number;
  rukuNumber?: number;
  rubElHizbNumber?: number;
  sajdahNumber?: number | null;
  words: PageWord[];
}

interface PageMeta {
  firstVerseKey: string;
  lastVerseKey: string;
  surahNumber: number;
  surahName: string;
  surahNameArabic: string;
  juzNumber: number;
  hizbNumber: number;
  startsSurah: boolean;
  endsSurah: boolean;
}

interface PageData {
  page: number;
  totalPages: number;
  mushaf: number;
  pageMeta?: PageMeta;
  verses: PageVerse[];
  source: { id: string; name: string; url: string; note: string };
}

interface TafsirRow {
  arabicText?: string;
  englishText?: string;
  scholarName?: string;
  source?: string;
  attribution?: { name?: string; note?: string };
}

function TajweedText({ text, style, className }: { text: string; style?: React.CSSProperties; className?: string }) {
  const tokens = applyTajweed(text);
  return (
    <span className={className} style={style}>
      {tokens.map((token, i) => (
        <span
          key={i}
          style={{ color: TAJWEED_COLORS[token.category] !== "inherit" ? TAJWEED_COLORS[token.category] : undefined }}
          title={TAJWEED_LABELS[token.category] || undefined}
        >
          {token.text}
        </span>
      ))}
    </span>
  );
}

function toArabicNumeral(n: number): string {
  const arabicDigits = ["٠", "١", "٢", "٣", "٤", "٥", "٦", "٧", "٨", "٩"];
  return String(n).split("").map((d) => arabicDigits[parseInt(d)] ?? d).join("");
}

const PAPER_THEMES = {
  paper: {
    bg: "#fbf6e7",
    ink: "#2b2417",
    muted: "#7a6a4f",
    rule: "#c9b98f",
    accent: "#8a6d1f",
    green: "#1f5c45",
    gold: "#b08a2e",
  },
  sepia: {
    bg: "#f3e5cc",
    ink: "#3a2a18",
    muted: "#7d6549",
    rule: "#c6ab7d",
    accent: "#7a4b16",
    green: "#3d5a3a",
    gold: "#a9762a",
  },
  night: {
    bg: "#12130f",
    ink: "#efe7d2",
    muted: "#9b937f",
    rule: "#3c3a2d",
    accent: "#d9b45a",
    green: "#7fbfa0",
    gold: "#d9b45a",
  },
} as const;

type PaperTheme = keyof typeof PAPER_THEMES;

const BISMILLAH = "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ";

/**
 * Original ornamental shell for the opening spread (pages 1–2).
 *
 * The KFGQPC vector file carries the text ink only; it intentionally omits the
 * printed border and running header. Rather than copy a copyrighted scan, this
 * frame is drawn from scratch with geometric motifs (interlaced corner rules
 * and a central lozenge) and is licensed with the rest of Al-Muhandis. It sits
 * behind the page content and never intercepts a tap.
 */
function MushafFrame({ palette }: { palette: (typeof PAPER_THEMES)[PaperTheme] }) {
  const corner = (rotation: number, key: string) => (
    <svg
      key={key}
      viewBox="0 0 48 48"
      className="absolute h-9 w-9"
      style={{ transform: `rotate(${rotation}deg)` }}
      aria-hidden="true"
    >
      <path
        d="M3 45V17C3 9 9 3 17 3h28"
        fill="none"
        stroke={palette.gold}
        strokeWidth="1.4"
        opacity="0.9"
      />
      <path
        d="M9 39V20c0-6 5-11 11-11h19"
        fill="none"
        stroke={palette.gold}
        strokeWidth="0.9"
        opacity="0.6"
      />
      <path
        d="M20 20l5-7 5 7-5 7z"
        fill="none"
        stroke={palette.gold}
        strokeWidth="1"
      />
      <circle cx="25" cy="20" r="1.6" fill={palette.gold} opacity="0.85" />
    </svg>
  );

  return (
    <div
      className="pointer-events-none absolute inset-1.5 z-0"
      aria-hidden="true"
      data-testid="mushaf-frame"
    >
      <div
        className="absolute inset-0 rounded-lg border"
        style={{ borderColor: palette.gold, opacity: 0.85 }}
      />
      <div className="absolute left-0 top-0">{corner(0, "tl")}</div>
      <div className="absolute right-0 top-0">{corner(90, "tr")}</div>
      <div className="absolute bottom-0 right-0">{corner(180, "br")}</div>
      <div className="absolute bottom-0 left-0">{corner(270, "bl")}</div>
      <svg
        viewBox="0 0 60 16"
        className="absolute left-1/2 top-0 h-3 w-14 -translate-x-1/2 -translate-y-1/2"
        aria-hidden="true"
      >
        <path d="M2 8h14M44 8h14" stroke={palette.gold} strokeWidth="1" />
        <path d="M30 1l7 7-7 7-7-7z" fill="none" stroke={palette.gold} strokeWidth="1" />
        <circle cx="30" cy="8" r="1.5" fill={palette.gold} />
      </svg>
      <svg
        viewBox="0 0 60 16"
        className="absolute bottom-0 left-1/2 h-3 w-14 -translate-x-1/2 translate-y-1/2"
        aria-hidden="true"
      >
        <path d="M2 8h14M44 8h14" stroke={palette.gold} strokeWidth="1" />
        <path d="M30 1l7 7-7 7-7-7z" fill="none" stroke={palette.gold} strokeWidth="1" />
        <circle cx="30" cy="8" r="1.5" fill={palette.gold} />
      </svg>
    </div>
  );
}

/** Original green-and-gold surah banner, drawn as inline SVG. */
function SurahBanner({ verse, theme }: { verse: PageVerse; theme: PaperTheme }) {
  const palette = PAPER_THEMES[theme];
  const night = theme === "night";
  return (
    <div className="relative my-1 h-12 w-full" data-testid="surah-banner">
      <svg
        viewBox="0 0 800 58"
        preserveAspectRatio="none"
        className="absolute inset-0 h-full w-full"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={`banner-${theme}`} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor={night ? "#1d2b24" : "#e8f0e6"} />
            <stop offset="50%" stopColor={night ? "#16211c" : "#f7fbf3"} />
            <stop offset="100%" stopColor={night ? "#1d2b24" : "#e8f0e6"} />
          </linearGradient>
        </defs>
        <rect x="1" y="1" width="798" height="56" rx="10" fill={`url(#banner-${theme})`} stroke={palette.green} strokeWidth="2" />
        <rect x="6" y="6" width="788" height="46" rx="7" fill="none" stroke={palette.gold} strokeWidth="1" />
        <path d="M18 29h54M728 29h54" stroke={palette.gold} strokeWidth="1.5" />
        <path d="M30 22c10 0 14 7 14 7s-4 7-14 7-14-7-14-7 4-7 14-7Z" fill="none" stroke={palette.gold} strokeWidth="1.2" />
        <path d="M770 22c10 0 14 7 14 7s-4 7-14 7-14-7-14-7 4-7 14-7Z" fill="none" stroke={palette.gold} strokeWidth="1.2" />
        <circle cx="30" cy="29" r="2.5" fill={palette.gold} />
        <circle cx="770" cy="29" r="2.5" fill={palette.gold} />
      </svg>
      <div className="relative flex h-full items-center justify-between gap-2 px-4" dir="rtl">
        <span
          className="rounded-full border px-2 py-0.5 text-[10px] font-semibold"
          style={{ borderColor: palette.gold, color: palette.accent }}
        >
          {verse.surahAyahCount ? `${toArabicNumeral(verse.surahAyahCount)} آيات` : "سورة"}
        </span>
        <span className="min-w-0 text-center">
          <span
            className="block truncate text-xl leading-none"
            style={{ fontFamily: "'Amiri Quran', serif", color: palette.green }}
          >
            {verse.surahNameArabic || verse.surahName}
          </span>
          <span className="mt-0.5 block truncate text-[9px] uppercase tracking-[0.2em]" style={{ color: palette.muted }}>
            {verse.surahName}
          </span>
        </span>
        <span
          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border text-[11px] font-bold"
          style={{ borderColor: palette.gold, color: palette.accent }}
        >
          {toArabicNumeral(verse.surahNumber)}
        </span>
      </div>
    </div>
  );
}

interface ArtworkMap {
  page: number;
  viewBox: string;
  x: number;
  y: number;
  width: number;
  height: number;
  ink: { x: number; y: number; width: number; height: number } | null;
  polygons: Array<{ surahNumber: number; ayahNumber: number; path: string }>;
  source: { name: string; edition: string; licence: string; url: string };
}

/**
 * The printed page itself: KFGQPC Madinah vector artwork with the ayah hit
 * layer on top. The artwork is not re-typeset in the browser, so its line
 * breaks are exactly the printed page's. Tapping an ayah polygon opens the
 * same study panel as the text renderer.
 */
function MushafArtwork({
  page,
  data,
  paperTheme,
  onAyahClick,
  onUnavailable,
}: {
  page: number;
  data: PageData;
  paperTheme: PaperTheme;
  onAyahClick: (verse: PageVerse) => void;
  onUnavailable: () => void;
}) {
  const [map, setMap] = useState<ArtworkMap | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let alive = true;
    setMap(null);
    setFailed(false);
    fetch(`${BASE_URL}/api/quran/pages/${page}/ayah-map`)
      .then((response) => {
        if (!response.ok) throw new Error(`artwork map ${response.status}`);
        return response.json() as Promise<ArtworkMap>;
      })
      .then((json) => {
        if (alive) setMap(json);
      })
      .catch(() => {
        if (!alive) return;
        setFailed(true);
        onUnavailable();
      });
    return () => {
      alive = false;
    };
  }, [page, onUnavailable]);

  const verses = useMemo(() => {
    const byKey = new Map<string, PageVerse>();
    for (const verse of data.verses) {
      byKey.set(`${verse.surahNumber}:${verse.ayahNumber}`, verse);
    }
    return byKey;
  }, [data]);

  /**
   * The ornate opening spread (pages 1–2) declares the full 345×550 box but
   * its ink fills only about a fifth of it. quran-svg documents this and says
   * to measure the ink rather than trust the box. Reframe the page to the ink
   * (plus room for the surah title and basmala, which sit above the ayah
   * polygons) and fit it without distortion. Pages 3–604 already fill their
   * box and keep the exact printed geometry.
   */
  const framing = useMemo(() => {
    if (!map?.ink || map.ink.width <= 0 || map.ink.height <= 0) {
      return { viewBox: map?.viewBox ?? "0 0 345 550", fit: "none" as const };
    }
    const coverage = (map.ink.width * map.ink.height) / (map.width * map.height);
    if (coverage >= 0.5) {
      return { viewBox: map.viewBox, fit: "none" as const };
    }
    // The opening pages carry the surah title and basmala above the first
    // ayah, outside the ayah hit polygons.
    const side = 30;
    const top = 112;
    const bottom = 18;
    const x = map.ink.x - side;
    const y = map.ink.y - top;
    const width = map.ink.width + side * 2;
    const height = map.ink.height + top + bottom;
    return { viewBox: `${x} ${y} ${width} ${height}`, fit: "meet" as const };
  }, [map]);

  if (failed) return null;

  const filter =
    paperTheme === "night"
      ? "invert(1) hue-rotate(180deg) brightness(0.92)"
      : paperTheme === "sepia"
        ? "sepia(0.35) saturate(1.05)"
        : undefined;

  return (
    <div
      className="relative mx-auto w-full"
      style={{ aspectRatio: map ? `${map.width} / ${map.height}` : "345 / 550" }}
      data-testid={`mushaf-artwork-${page}`}
    >
      {!map ? (
        <div
          className="absolute inset-0 animate-pulse rounded-lg bg-current/5"
          aria-busy="true"
          data-testid="mushaf-artwork-loading"
        />
      ) : (
        <svg
          viewBox={framing.viewBox}
          preserveAspectRatio={framing.fit === "meet" ? "xMidYMid meet" : "none"}
          className="absolute inset-0 h-full w-full"
          style={{ filter }}
          role="img"
          aria-label={`Madinah mushaf page ${page}`}
        >
          <g>
            <image
              className="mushaf-artwork-image"
              href={`${BASE_URL}/api/quran/pages/${page}/artwork.svg`}
              x={map.x}
              y={map.y}
              width={map.width}
              height={map.height}
              preserveAspectRatio="none"
            />
            {map.polygons.map((polygon) => {
              const verse = verses.get(`${polygon.surahNumber}:${polygon.ayahNumber}`);
              return (
                <path
                  key={`${polygon.surahNumber}:${polygon.ayahNumber}`}
                  d={polygon.path}
                  className="mushaf-ayah-polygon"
                  data-testid={`mushaf-ayah-${polygon.surahNumber}-${polygon.ayahNumber}`}
                  onClick={() => verse && onAyahClick(verse)}
                >
                  <title>{`${polygon.surahNumber}:${polygon.ayahNumber}`}</title>
                </path>
              );
            })}
          </g>
        </svg>
      )}
    </div>
  );
}

/**
 * One printed mushaf page. In printed mode the KFGQPC artwork supplies the
 * exact line breaks; in text mode line breaks come from the QUL page data
 * (`line_number`) and each line is a single, non-wrapping, full-width row.
 * The page scales from its container width, and the source is labelled in the
 * footer and the info popover.
 */
function MushafSheet({
  page,
  data,
  arabicFontFamily,
  pageTajweed,
  paperTheme,
  onAyahClick,
  artwork = false,
  compact = false,
}: {
  page: number;
  data: PageData;
  arabicFontFamily: string;
  pageTajweed: boolean;
  paperTheme: PaperTheme;
  onAyahClick: (verse: PageVerse) => void;
  artwork?: boolean;
  compact?: boolean;
}) {
  const palette = PAPER_THEMES[paperTheme];
  const night = paperTheme === "night";
  const [artworkFailed, setArtworkFailed] = useState(false);
  const handleArtworkUnavailable = useCallback(() => setArtworkFailed(true), []);
  const showArtwork = artwork && !artworkFailed;
  type LineToken = {
    key: string;
    text: string;
    translation: string;
    verse: PageVerse;
    isEnd?: boolean;
  };
  const lineFont = compact
    ? "clamp(0.70rem, 2.1cqw, 1.1rem)"
    : "clamp(0.80rem, 2.4cqw, 1.42rem)";

  /**
   * Build the printed page: group words by their source line number, then
   * reserve the blank lines around a new surah for its banner and bismillah.
   * A Madani page is 15 lines; every slot is rendered so the page keeps the
   * printed rhythm and a surah header never pushes the text out of position.
   */
  const layout = useMemo(() => {
    const lineMap = new Map<number, LineToken[]>();
    const firstLineBySurah = new Map<number, number>();
    for (const verse of data.verses) {
      const words = [...verse.words].sort((a, b) => a.position - b.position);
      if (words.length === 0) continue;
      if (!firstLineBySurah.has(verse.surahNumber)) {
        firstLineBySurah.set(verse.surahNumber, words[0].lineNumber || 1);
      }
      words.forEach((word, index) => {
        const line = word.lineNumber || 1;
        const tokens = lineMap.get(line) ?? [];
        tokens.push({
          key: `${verse.verseKey}-${word.position}-${index}`,
          text: word.textUthmani || word.text,
          translation: word.translation,
          verse,
        });
        if (index === words.length - 1) {
          tokens.push({
            key: `end-${verse.verseKey}`,
            text: `\u06dd${toArabicNumeral(verse.ayahNumber)}`,
            translation: "",
            verse,
            isEnd: true,
          });
        }
        lineMap.set(line, tokens);
      });
    }

    const bannerSlots = new Map<number, PageVerse>();
    const bismillahSlots = new Map<number, PageVerse>();
    const inlineBanners = new Map<number, PageVerse>();
    const seen = new Set<number>();
    for (const verse of data.verses) {
      if (seen.has(verse.surahNumber)) continue;
      seen.add(verse.surahNumber);
      // A surah that began on an earlier page has no banner or basmala here.
      if (verse.ayahNumber !== 1) continue;
      const startLine = firstLineBySurah.get(verse.surahNumber) ?? 1;
      const wantsBismillah = verse.surahNumber !== 1 && verse.surahNumber !== 9;
      const empties: number[] = [];
      for (let slot = startLine - 1; slot >= 1 && !lineMap.has(slot) && empties.length < 2; slot -= 1) {
        empties.push(slot);
      }
      if (wantsBismillah && empties.length >= 2) {
        bismillahSlots.set(empties[0]!, verse);
        bannerSlots.set(empties[1]!, verse);
      } else if (empties.length >= 1) {
        bannerSlots.set(empties[empties.length - 1]!, verse);
        if (wantsBismillah) inlineBanners.set(startLine, verse);
      } else {
        inlineBanners.set(startLine, verse);
      }
    }

    const wordLines = [...lineMap.keys()].sort((a, b) => a - b);
    const maxLine = Math.max(15, ...wordLines);
    return { lineMap, bannerSlots, bismillahSlots, inlineBanners, wordLines, maxLine };
  }, [data]);

  const juz = data.pageMeta?.juzNumber || data.verses[0]?.juzNumber || 0;
  const hizb = data.pageMeta?.hizbNumber || data.verses[0]?.hizbNumber || 0;
  const ruku = data.verses[0]?.rukuNumber || 0;
  let previousHizb = -1;

  return (
    <div
      className={cn(
        "relative mx-auto w-full overflow-hidden shadow-[0_18px_50px_-24px_rgba(0,0,0,0.55)]",
        compact ? "max-w-[560px] rounded-xl" : "max-w-[720px] rounded-2xl",
        page <= 2 && "ring-2 ring-offset-2",
      )}
      style={{
        backgroundColor: palette.bg,
        color: palette.ink,
        border: `1px solid ${palette.rule}`,
        ...(page <= 2 ? { outline: `1px solid ${palette.gold}`, outlineOffset: "-6px" } : {}),
      }}
      data-testid={`mushaf-sheet-${page}`}
      data-paper-theme={paperTheme}
    >
      {/* Original ornamental frame on the opening spread (pages 1–2). */}
      {page <= 2 && <MushafFrame palette={palette} />}

      {/* Slim running header: surah + juz, exactly matching this page. */}
      <div
        className="relative z-10 flex items-center justify-between gap-2 border-b px-4 py-1.5 text-[10px]"
        style={{ borderColor: palette.rule, color: palette.muted }}
      >
        <span className="truncate font-medium" style={{ color: palette.ink }}>
          {data.pageMeta?.surahNameArabic || data.pageMeta?.surahName || ""}
        </span>
        <span>Juz {toArabicNumeral(juz)} · Hizb {toArabicNumeral(hizb)}</span>
      </div>

      {/* Margin markers sit in the page's left padding, never over the text. */}
      <div
        className="pointer-events-none absolute bottom-16 left-0.5 top-16 flex flex-col items-center justify-center gap-2 text-[7px] opacity-70"
        style={{ color: palette.muted, writingMode: "vertical-rl" }}
      >
        {juz > 0 && (
          <span className="rounded-sm border px-0.5 py-1" style={{ borderColor: palette.rule }}>
            Juz {juz}
          </span>
        )}
        {hizb > 0 && (
          <span className="rounded-sm border px-0.5 py-1" style={{ borderColor: palette.rule }}>
            Hizb {hizb}
          </span>
        )}
        {ruku > 0 && (
          <span className="rounded-sm border px-0.5 py-1" style={{ borderColor: palette.rule }}>
            Ruku {ruku}
          </span>
        )}
      </div>

      <div
        className={cn(
          "mushaf-page-body relative z-10",
          showArtwork ? "px-1 py-1" : "px-4 pb-2 pt-2 md:px-6",
          compact && !showArtwork && "px-3",
        )}
        style={{ containerType: "inline-size" }}
      >
        {showArtwork ? (
          <MushafArtwork
            page={page}
            data={data}
            paperTheme={paperTheme}
            onAyahClick={onAyahClick}
            onUnavailable={handleArtworkUnavailable}
          />
        ) : (
        <div className="space-y-0.5">
          {Array.from({ length: layout.maxLine }, (_, index) => index + 1).map((line) => {
            const tokens = layout.lineMap.get(line);
            const bannerVerse = layout.bannerSlots.get(line);
            const bismillahVerse = layout.bismillahSlots.get(line);
            const inlineVerse = layout.inlineBanners.get(line);
            const firstVerse = tokens?.[0]?.verse;
            const hizbChanged =
              firstVerse != null && previousHizb !== -1 && firstVerse.hizbNumber !== previousHizb;
            if (firstVerse) previousHizb = firstVerse.hizbNumber;
            return (
              <Fragment key={line}>
                {bannerVerse && <SurahBanner verse={bannerVerse} theme={paperTheme} />}
                {bismillahVerse && (
                  <p
                    className="flex items-center justify-center"
                    dir="rtl"
                    style={{
                      fontFamily: arabicFontFamily,
                      fontSize: lineFont,
                      minHeight: `calc(${lineFont} * 1.95)`,
                      color: palette.ink,
                    }}
                    data-testid="bismillah-line"
                  >
                    {BISMILLAH}
                  </p>
                )}
                {inlineVerse && (
                  <>
                    <SurahBanner verse={inlineVerse} theme={paperTheme} />
                    {inlineVerse.ayahNumber === 1 &&
                      inlineVerse.surahNumber !== 1 &&
                      inlineVerse.surahNumber !== 9 && (
                        <p
                          className="flex items-center justify-center"
                          dir="rtl"
                          style={{
                            fontFamily: arabicFontFamily,
                            fontSize: lineFont,
                            minHeight: `calc(${lineFont} * 1.95)`,
                            color: palette.ink,
                          }}
                          data-testid="bismillah-line"
                        >
                          {BISMILLAH}
                        </p>
                      )}
                  </>
                )}
                {hizbChanged && (
                  <div
                    className="flex items-center gap-2 text-[8px] font-semibold uppercase tracking-wide"
                    style={{ color: palette.muted }}
                  >
                    <span className="h-px flex-1" style={{ backgroundColor: palette.rule }} />
                    Hizb {firstVerse?.hizbNumber}
                    <span className="h-px flex-1" style={{ backgroundColor: palette.rule }} />
                  </div>
                )}
                {tokens ? (
                  <div
                    className="mushaf-line w-full whitespace-nowrap"
                    dir="rtl"
                    data-line={line}
                    data-testid={`mushaf-line-${line}`}
                    style={{
                      fontFamily: arabicFontFamily,
                      fontSize: lineFont,
                      lineHeight: 1.95,
                      color: palette.ink,
                      textAlign: "justify",
                      textAlignLast: "justify",
                    }}
                  >
                    {tokens.map((token, tokenIndex) => (
                      <Fragment key={token.key}>
                        {tokenIndex > 0 && !token.isEnd ? " " : null}
                        {token.isEnd ? (
                          <span
                            className="mushaf-ayah-end"
                            style={{ color: palette.accent, whiteSpace: "nowrap" }}
                          >
                            <span
                              className="inline-flex h-[1.35em] min-w-[1.35em] items-center justify-center rounded-full border px-0.5 text-[0.62em]"
                              style={{ borderColor: palette.gold }}
                            >
                              {token.text}
                            </span>
                            {token.verse.sajdahNumber ? (
                              <span
                                className="ml-0.5 align-super text-[0.7em]"
                                title="Sajdah verse"
                                style={{ color: palette.green }}
                              >
                                \u06e9
                              </span>
                            ) : null}
                          </span>
                        ) : (
                          <button
                            onClick={() => onAyahClick(token.verse)}
                            title={token.translation || `${token.verse.verseKey}`}
                            className="mushaf-word rounded px-0.5 transition-colors hover:bg-amber-500/15"
                            style={{ color: palette.ink }}
                          >
                            {pageTajweed ? <TajweedText text={token.text} /> : token.text}
                          </button>
                        )}
                      </Fragment>
                    ))}
                  </div>
                ) : (
                  <div
                    aria-hidden="true"
                    className="mushaf-blank-line"
                    style={{ height: `calc(${lineFont} * 1.95)` }}
                  />
                )}
              </Fragment>
            );
          })}
        </div>
        )}
      </div>

      {/* Page-1 tajweed legend at the foot of the page (text mode only). */}
      {page === 1 && !showArtwork && (
        <div
          className="mx-4 mb-1 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 rounded-md border px-2 py-1 text-[8px]"
          style={{ borderColor: palette.rule, color: palette.muted }}
        >
          <span className="font-semibold">Tajweed</span>
          {(["qalqalah", "ghunna", "madd", "ikhfa", "idgham", "iqlab"] as TajweedCategory[]).map((cat) => (
            <span key={cat} className="inline-flex items-center gap-1">
              <span className="inline-block h-1.5 w-1.5 rounded-full" style={{ backgroundColor: TAJWEED_COLORS[cat] }} />
              {TAJWEED_LABELS[cat]}
            </span>
          ))}
        </div>
      )}

      {/* Footer page number inside an ornament, plus honest attribution. */}
      <div
        className="flex items-center justify-between gap-2 border-t px-4 py-1.5 text-[9px]"
        style={{ borderColor: palette.rule, color: palette.muted }}
      >
        <span className="truncate">{data.pageMeta?.surahName || ""}</span>
        <span
          className="inline-flex h-7 w-10 items-center justify-center rounded-full border text-[11px] font-semibold"
          style={{ borderColor: palette.gold, color: palette.accent }}
          data-testid="mushaf-page-number"
        >
          {toArabicNumeral(page)}
        </span>
        <span className="truncate">
          {showArtwork ? "KFGQPC Madinah" : night ? "Night" : "Madani page"} · {page}/604
        </span>
      </div>
    </div>
  );
}

/** The page the reader last left in page mode, or 0 when there is none. */
function storedPageModePage(): number {
  if (typeof window === "undefined") return 0;
  if (window.localStorage.getItem("alm-mushaf-mode") !== "page") return 0;
  const saved = parseInt(window.localStorage.getItem("alm-mushaf-last-page") ?? "", 10);
  return Number.isFinite(saved) && saved >= 1 && saved <= 604 ? saved : 0;
}

export default function MushafPage() {
  const params = useParams<{ pageNumber?: string }>();
  const [, setLocation] = useLocation();
  // 0 means "no page in the URL"; clamping must not turn that into page 1.
  const parsedPage = parseInt(params.pageNumber ?? "", 10);
  const deepPage = Number.isFinite(parsedPage) ? Math.min(604, Math.max(1, parsedPage)) : 0;
  // Resolve the opening page once, before the first paint. Reading it in an
  // effect raced with the "remember the page" effect, which wrote "surah" and
  // erased the saved mode on a bare `/mushaf` load.
  const openingPage = useMemo(() => deepPage || storedPageModePage(), [deepPage]);
  const [selectedSurah, setSelectedSurah] = useState(1);
  const [showSidebar, setShowSidebar] = useState(() => typeof window !== "undefined" && window.innerWidth >= 768);
  const [search, setSearch] = useState("");
  const [selectedAyah, setSelectedAyah] = useState<SelectedAyah | null>(null);
  const [showLoopPanel, setShowLoopPanel] = useState(false);
  const [loopStart, setLoopStart] = useState(1);
  const [loopEnd, setLoopEnd] = useState(7);
  const [isSharing, setIsSharing] = useState(false);
  const [viewMode, setViewMode] = useState<"surah" | "page">(openingPage ? "page" : "surah");
  const [page, setPage] = useState(openingPage || 1);
  const [pageJump, setPageJump] = useState(String(openingPage || 1));
  const [pageData, setPageData] = useState<PageData | null>(null);
  const [pageLoading, setPageLoading] = useState(false);
  const [pageError, setPageError] = useState<string | null>(null);
  const [selectedPageWords, setSelectedPageWords] = useState<PageWord[] | null>(null);
  const [tafsir, setTafsir] = useState<TafsirRow | null>(null);
  const [tafsirLoading, setTafsirLoading] = useState(false);
  const [tafsirError, setTafsirError] = useState<string | null>(null);
  // Page mode owns these toggles so they can default to off without changing
  // the reader-wide settings.
  const [pageTranslation, setPageTranslation] = useState(false);
  const [pageTajweed, setPageTajweed] = useState(false);
  // Printed mode is the default: the KFGQPC artwork supplies the exact page.
  const [renderMode, setRenderMode] = useState<"artwork" | "text">("artwork");
  const [paperTheme, setPaperTheme] = useState<PaperTheme>("paper");
  const [showPageInfo, setShowPageInfo] = useState(false);
  const [spread, setSpread] = useState(
    () => typeof window !== "undefined" && window.innerWidth >= 1280,
  );
  const [facingData, setFacingData] = useState<PageData | null>(null);
  const touchStartX = useRef<number | null>(null);

  // Reading mode is immersive: the surah index starts collapsed so the page
  // controls are never pushed off-screen.
  useEffect(() => {
    if (viewMode === "page") setShowSidebar(false);
  }, [viewMode]);

  const contentRef = useRef<HTMLDivElement>(null);
  const ayahRefs = useRef<Map<number, HTMLSpanElement>>(new Map());
  const { settings, updateSetting } = useSettings();
  const { play, isPlaying, isCurrentAyah, current, loopRange, setLoopRange } = useAudioPlayer();

  const { data: surahs } = useListSurahs();
  const { data: ayahs, isLoading } = useListAyahs(selectedSurah);

  const activeSurah = surahs?.find((s) => s.number === selectedSurah);
  // In page mode the header must describe the page, not the last surah picked
  // in the sidebar. The page payload's first verse is the source of truth.
  const pageMeta = pageData?.pageMeta;
  const pageSurah = surahs?.find((s) => s.number === pageMeta?.surahNumber);
  const headerSurah = viewMode === "page" ? pageSurah : activeSurah;
  // The page's first verse is the most accurate juz source; fall back to the
  // surah's opening juz when the page payload is not loaded yet.
  const displayJuz =
    pageMeta?.juzNumber ||
    pageData?.verses?.[0]?.juzNumber ||
    SURAHS_WITH_KNOWN_JUZ[activeSurah?.number ?? 0] ||
    activeSurah?.juzNumber ||
    1;
  const displayHizb = pageMeta?.hizbNumber || pageData?.verses?.[0]?.hizbNumber || 0;
  // In a spread the odd page sits on the right. Fetch the facing page so the
  // opening is a real two-page spread, not a stretched single page.
  const facingPage = page % 2 === 0 ? (page > 1 ? page - 1 : null) : page < 604 ? page + 1 : null;
  const spreadPages =
    spread && facingPage && facingData
      ? page % 2 === 0
        ? [facingPage, page]
        : [page, facingPage]
      : [page];

  const arabicFontFamily =
    settings.mushafFont === "scheherazade" ? "'Scheherazade New', serif" :
    settings.mushafFont === "noto-naskh" ? "'Noto Naskh Arabic', serif" :
    "'Amiri Quran', serif";

  const filteredSurahs = surahs?.filter((s) =>
    !search ||
    s.nameTransliterated.toLowerCase().includes(search.toLowerCase()) ||
    s.nameEnglish.toLowerCase().includes(search.toLowerCase()) ||
    String(s.number).includes(search)
  );

  useEffect(() => {
    if (contentRef.current) contentRef.current.scrollTop = 0;
    setSelectedAyah(null);
    ayahRefs.current.clear();
  }, [selectedSurah]);

  useEffect(() => {
    if (!settings.autoScroll || !current) return;
    if (current.surahId !== activeSurah?.id) return;
    const el = ayahRefs.current.get(current.ayahNumber);
    if (el && contentRef.current) {
      el.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }, [current?.ayahNumber, settings.autoScroll, activeSurah?.id]);

  useEffect(() => {
    if (ayahs && activeSurah) {
      recordReading(activeSurah.id, 0);
    }
  }, [activeSurah?.id]);

  // Real mushaf page mode: 604 pages from Quran.com, with the local
  // translation merged by verse key on the API. On a wide screen the facing
  // page is fetched too so the spread is a real two-page opening.
  useEffect(() => {
    if (viewMode !== "page") return;
    let cancelled = false;
    setPageLoading(true);
    setPageError(null);
    setFacingData(null);
    const load = (target: number) =>
      fetch(`${BASE_URL}/api/quran/pages/${target}`).then((r) =>
        r.ok ? (r.json() as Promise<PageData>) : Promise.reject(new Error("page request failed")),
      );
    const requests: Array<Promise<unknown>> = [
      load(page).then((data) => {
        if (!cancelled) setPageData(data as PageData);
      }),
    ];
    if (spread && facingPage) {
      requests.push(
        load(facingPage)
          .then((data) => {
            if (!cancelled) setFacingData(data as PageData);
          })
          .catch(() => {
            if (!cancelled) setFacingData(null);
          }),
      );
    } else {
      setFacingData(null);
    }
    Promise.all(requests)
      .catch(() => {
        if (!cancelled) setPageError("Could not load this mushaf page.");
      })
      .finally(() => {
        if (!cancelled) setPageLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [viewMode, page, spread, facingPage]);

  // Remember the last page and mode so `/mushaf` can resume where the reader
  // stopped. The URL stays the source of truth when a page is explicit.
  useEffect(() => {
    if (typeof window === "undefined") return;
    if (viewMode === "page") {
      window.localStorage.setItem("alm-mushaf-last-page", String(page));
      window.localStorage.setItem("alm-mushaf-mode", "page");
    } else {
      window.localStorage.setItem("alm-mushaf-mode", "surah");
    }
  }, [viewMode, page]);

  // Verse-level tafsir for the selected ayah. Always the official QuranEnc
  // As-Sa'di Arabic text; no AI is used for this panel.
  useEffect(() => {
    if (!selectedAyah?.id) {
      setTafsir(null);
      setTafsirError(null);
      return;
    }
    let cancelled = false;
    setTafsir(null);
    setTafsirError(null);
    setTafsirLoading(true);
    fetch(`${BASE_URL}/api/quran/ayahs/${selectedAyah.id}/tafseer?source=ar.saadi`)
      .then((r) => (r.ok ? (r.json() as Promise<TafsirRow>) : Promise.reject(new Error("tafsir request failed"))))
      .then((data) => {
        if (!cancelled) setTafsir(data);
      })
      .catch(() => {
        if (!cancelled) setTafsirError("Tafsir is unavailable for this verse right now.");
      })
      .finally(() => {
        if (!cancelled) setTafsirLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedAyah?.id]);

  const handlePlaySurah = () => {
    if (!ayahs || ayahs.length === 0 || !activeSurah) return;
    play({
      surahId: activeSurah.id,
      surahNumber: activeSurah.number,
      surahName: activeSurah.nameTransliterated,
      ayahNumber: 1,
      arabicText: ayahs[0]?.arabicText ?? "",
      totalAyahs: activeSurah.ayahCount,
    });
  };

  const selectedAyahId = selectedAyah?.id ?? 0;
  const { data: ayahWords, isLoading: wordsLoading } = useGetAyahWords(selectedAyahId, {
    query: { enabled: selectedAyahId > 0, queryKey: getGetAyahWordsQueryKey(selectedAyahId) },
  });
  const displayWords = selectedPageWords ?? ayahWords ?? [];

  const handleAyahClick = (ayah: { id: number; ayahNumber: number; arabicText: string; translation: string; transliteration?: string; surahId: number }) => {
    if (!activeSurah) return;
    setSelectedPageWords(null);
    setSelectedAyah({
      id: ayah.id,
      ayahNumber: ayah.ayahNumber,
      arabicText: ayah.arabicText,
      translation: ayah.translation,
      transliteration: ayah.transliteration,
      surahId: ayah.surahId,
      surahNumber: activeSurah.number,
      surahName: activeSurah.nameTransliterated,
      totalAyahs: activeSurah.ayahCount,
    });
    recordReading(ayah.surahId, 1);
  };

  const handlePageAyahClick = (verse: PageVerse) => {
    setSelectedPageWords(verse.words);
    setSelectedAyah({
      id: verse.id,
      ayahNumber: verse.ayahNumber,
      arabicText: verse.words.map((w) => w.textUthmani || w.text).join(" "),
      translation: verse.translation,
      surahId: verse.surahNumber,
      surahNumber: verse.surahNumber,
      surahName: verse.surahName || activeSurah?.nameTransliterated || "",
      totalAyahs: 0,
    });
  };

  const handlePlayAyah = (ayah: SelectedAyah) => {
    play({
      surahId: ayah.surahId,
      surahNumber: ayah.surahNumber,
      surahName: ayah.surahName,
      ayahNumber: ayah.ayahNumber,
      arabicText: ayah.arabicText,
      totalAyahs: ayah.totalAyahs,
    });
  };

  const goToPage = (next: number) => {
    const clamped = Math.min(604, Math.max(1, next));
    setPage(clamped);
    setPageJump(String(clamped));
    setLocation(`/mushaf/page/${clamped}`, { replace: true });
  };

  const handleTouchStart = (event: React.TouchEvent<HTMLDivElement>) => {
    touchStartX.current = event.touches[0]?.clientX ?? null;
  };

  // RTL page turn: swiping left advances, swiping right goes back. In a spread
  // the turn moves a full opening.
  const handleTouchEnd = (event: React.TouchEvent<HTMLDivElement>) => {
    if (viewMode !== "page" || touchStartX.current == null) return;
    const endX = event.changedTouches[0]?.clientX ?? touchStartX.current;
    const delta = endX - touchStartX.current;
    touchStartX.current = null;
    if (Math.abs(delta) < 60) return;
    const step = spread ? 2 : 1;
    goToPage(delta < 0 ? page + step : page - step);
  };

  // `/mushaf/page/:n` is the canonical page URL; changing the page updates it.
  useEffect(() => {
    const parsed = parseInt(params.pageNumber ?? "", 10);
    if (!Number.isFinite(parsed)) return;
    const clamped = Math.min(604, Math.max(1, parsed));
    setViewMode("page");
    setPage(clamped);
    setPageJump(String(clamped));
  }, [params.pageNumber]);

  // Bare `/mushaf` resumes the last page only when the reader left in page
  // mode; an explicit `/mushaf/page/N` always wins.
  useEffect(() => {
    if (params.pageNumber || !openingPage) return;
    setLocation(`/mushaf/page/${openingPage}`, { replace: true });
    // Mount only: the opening page is resolved once.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const setReadingMode = (mode: "surah" | "page") => {
    setViewMode(mode);
    if (typeof window !== "undefined") {
      // Persist the choice before the route changes so a remount cannot read a
      // stale mode and bounce the reader back into page mode.
      window.localStorage.setItem("alm-mushaf-mode", mode);
      if (mode === "page") {
        window.localStorage.setItem("alm-mushaf-last-page", String(page));
      }
    }
    if (mode === "page") {
      setLocation(`/mushaf/page/${page}`, { replace: true });
    } else {
      setLocation("/mushaf", { replace: true });
    }
  };

  const handleSetLoop = () => {
    if (!activeSurah) return;
    setLoopRange({ start: loopStart, end: loopEnd });
    if (activeSurah) {
      play({
        surahId: activeSurah.id,
        surahNumber: activeSurah.number,
        surahName: activeSurah.nameTransliterated,
        ayahNumber: loopStart,
        arabicText: ayahs?.find(a => a.ayahNumber === loopStart)?.arabicText ?? "",
        totalAyahs: activeSurah.ayahCount,
      });
    }
    setShowLoopPanel(false);
  };

  const handleShareAyah = async (ayah: SelectedAyah, mode: "download" | "copy") => {
    setIsSharing(true);
    try {
      const opts = {
        arabicText: ayah.arabicText,
        translation: ayah.translation,
        surahName: ayah.surahName,
        ayahNumber: ayah.ayahNumber,
        surahNumber: ayah.surahNumber,
        arabicFont: arabicFontFamily.split(",")[0]!.replace(/'/g, ""),
      };
      if (mode === "copy") {
        await copyVerseImage(opts);
      } else {
        await shareVerse(opts);
      }
    } catch {
    } finally {
      setIsSharing(false);
    }
  };

  return (
    <div className="relative flex h-[calc(100dvh-7rem)] overflow-hidden md:h-[calc(100dvh-3.5rem)]">
      {/* Sidebar overlay backdrop */}
      <AnimatePresence>
        {showSidebar && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="absolute inset-0 z-20 bg-black/30 backdrop-blur-[2px] md:hidden"
            onClick={() => setShowSidebar(false)}
          />
        )}
      </AnimatePresence>

      {/* Sidebar — overlay, never pushes content */}
      <AnimatePresence>
        {showSidebar && (
          <motion.div
            initial={{ x: -290 }}
            animate={{ x: 0 }}
            exit={{ x: -290 }}
            transition={{ type: "spring", damping: 28, stiffness: 260 }}
            className="absolute left-0 top-0 bottom-0 z-30 w-[280px] border-r border-border bg-sidebar shadow-2xl flex flex-col"
          >
        <div className="w-[280px] h-full flex flex-col">
          <div className="px-4 py-3 border-b border-border">
            <div className="flex items-center justify-between mb-2">
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Surah Index</p>
              <button
                onClick={() => setShowSidebar(false)}
                className="p-1 rounded-lg text-muted-foreground hover:text-foreground hover:bg-accent/30 transition-all"
                title="Close index"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="relative">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search surah..."
                className="w-full pl-8 pr-3 py-1.5 rounded-lg text-xs bg-background border border-border focus:outline-none focus:ring-1 focus:ring-ring text-foreground placeholder:text-muted-foreground"
              />
            </div>
          </div>
          <div className="flex-1 overflow-y-auto premium-scroll">
            {filteredSurahs?.map((s) => (
              <button
                key={s.number}
                onClick={() => {
                  setSelectedSurah(s.number);
                  if (viewMode === "page") {
                    const start = (s as { startPage?: number }).startPage ?? 1;
                    goToPage(start);
                    setShowSidebar(false);
                  }
                }}
                className={cn(
                  "w-full flex items-center gap-2.5 px-3 py-2.5 text-left hover:bg-accent/30 transition-all border-b border-border/40",
                  selectedSurah === s.number && "bg-primary/10 border-l-2 border-l-primary"
                )}
              >
                <div className="w-7 h-7 rounded-full bg-primary/10 text-primary text-xs font-bold flex items-center justify-center shrink-0">
                  {s.number}
                </div>
                <div className="flex-1 min-w-0">
                  <p className={cn("text-xs font-semibold truncate", selectedSurah === s.number ? "text-primary" : "text-foreground")}>
                    {s.nameTransliterated}
                  </p>
                  <p className="text-[10px] text-muted-foreground">{s.nameEnglish} · {s.ayahCount} verses</p>
                </div>
                <p className="text-sm shrink-0" style={{ fontFamily: arabicFontFamily }} dir="rtl">{s.nameArabic}</p>
              </button>
            ))}
          </div>
        </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Reader — shifted on desktop so the open index does not cover it. */}
      <div className={cn("flex-1 flex flex-col min-w-0 transition-[padding] duration-200", showSidebar && "md:pl-[280px]")}>
        {/* Top bar */}
        <div className="border-b border-border bg-sidebar/50 backdrop-blur-sm px-3 py-2.5 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2">
            <button
              onClick={() => setShowSidebar((v) => !v)}
              title={showSidebar ? "Collapse index" : "Expand index"}
              className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-accent/30 transition-all"
            >
              {showSidebar ? <ChevronLeft className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
            </button>
            {headerSurah && (
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-foreground">
                  {headerSurah.nameTransliterated}
                  {viewMode === "page" && pageMeta?.startsSurah === false && (
                    <span className="ml-2 text-[10px] font-normal text-muted-foreground">
                      page starts mid-surah
                    </span>
                  )}
                </p>
                <p className="text-xs text-muted-foreground hidden sm:block">
                  {viewMode === "page"
                    ? `Juz ${displayJuz}${displayHizb ? ` · Hizb ${displayHizb}` : ""} · Page ${page} of 604`
                    : `${headerSurah.nameEnglish} · ${headerSurah.ayahCount} verses`}
                </p>
              </div>
            )}
          </div>

          <div className="flex items-center gap-1">
            {/* Font style pills */}
            <div className="hidden lg:flex items-center gap-1 bg-muted/40 rounded-lg p-0.5 border border-border">
              {MUSHAF_STYLES.map((style) => (
                <button
                  key={style.id}
                  onClick={() => updateSetting("mushafFont", style.id)}
                  title={style.sublabel}
                  className={cn(
                    "px-2 py-1 rounded-md text-xs font-medium transition-all",
                    settings.mushafFont === style.id
                      ? "bg-card text-foreground shadow-sm border border-border"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  {style.label}
                </button>
              ))}
            </div>

            {/* Reading mode: continuous surah or real 604-page mushaf */}
            <div className="flex items-center gap-1 rounded-lg border border-border bg-muted/40 p-0.5">
              <button
                onClick={() => setReadingMode("surah")}
                title="Continuous surah view"
                className={cn(
                  "flex items-center gap-1 px-2 py-1 rounded-md text-xs font-medium transition-all",
                  viewMode === "surah"
                    ? "bg-card text-foreground shadow-sm border border-border"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                <BookOpen className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Surah</span>
              </button>
              <button
                onClick={() => setReadingMode("page")}
                title="Page-by-page mushaf (604 pages)"
                className={cn(
                  "flex items-center gap-1 px-2 py-1 rounded-md text-xs font-medium transition-all",
                  viewMode === "page"
                    ? "bg-card text-foreground shadow-sm border border-border"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                <FileText className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Page</span>
              </button>
            </div>

            {/* Tajweed toggle */}
            <button
              onClick={() => updateSetting("tajweedColoring", !settings.tajweedColoring)}
              title="Toggle Tajweed colors"
              className={cn(
                "hidden sm:flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-all border",
                settings.tajweedColoring
                  ? "bg-emerald-500/15 text-emerald-400 border-emerald-500/30"
                  : "border-border text-muted-foreground hover:text-foreground hover:border-primary/30"
              )}
            >
              <Palette className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Tajweed</span>
            </button>

            {/* Auto-scroll toggle */}
            <button
              onClick={() => updateSetting("autoScroll", !settings.autoScroll)}
              title="Auto-scroll with audio"
              className={cn(
                "hidden sm:flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-all border",
                settings.autoScroll
                  ? "bg-blue-500/15 text-blue-400 border-blue-500/30"
                  : "border-border text-muted-foreground hover:text-foreground hover:border-primary/30"
              )}
            >
              <ChevronsUp className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Auto-scroll</span>
            </button>

            {/* Loop range */}
            <button
              onClick={() => setShowLoopPanel((v) => !v)}
              title="Loop verse range"
              className={cn(
                "hidden sm:flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-all border",
                loopRange
                  ? "bg-amber-500/15 text-amber-400 border-amber-500/30"
                  : "border-border text-muted-foreground hover:text-foreground hover:border-primary/30"
              )}
            >
              <Repeat className="w-3.5 h-3.5" />
              {loopRange ? <span className="hidden sm:inline">{loopRange.start}–{loopRange.end}</span> : <span className="hidden sm:inline">Loop</span>}
            </button>

            {headerSurah && (
              <>
                <span className="text-xs text-muted-foreground hidden md:block px-1">
                  Juz {displayJuz}
                  {displayHizb ? ` · Hizb ${displayHizb}` : ""}
                </span>
                {viewMode === "surah" && (
                  <button
                    onClick={handlePlaySurah}
                    className={cn(
                      "flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-all",
                      isPlaying && current?.surahId === activeSurah?.id
                        ? "bg-primary/15 text-primary"
                        : "bg-primary/10 text-primary hover:bg-primary/20"
                    )}
                  >
                    <Volume2 className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Listen</span>
                  </button>
                )}
              </>
            )}

            {viewMode === "surah" && (
              <>
                <button disabled={selectedSurah <= 1} onClick={() => setSelectedSurah((v) => Math.max(1, v - 1))} className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground disabled:opacity-30 transition-all">
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button disabled={selectedSurah >= 114} onClick={() => setSelectedSurah((v) => Math.min(114, v + 1))} className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground disabled:opacity-30 transition-all">
                  <ChevronRight className="w-4 h-4" />
                </button>
              </>
            )}
          </div>
        </div>

        {/* Loop panel */}
        <AnimatePresence>
          {showLoopPanel && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="overflow-hidden border-b border-amber-500/30 bg-amber-500/5"
            >
              <div className="px-4 py-3 flex items-center gap-3 flex-wrap">
                <span className="text-xs font-semibold text-amber-400 flex items-center gap-1.5"><Repeat className="w-3.5 h-3.5" />Loop Range</span>
                <div className="flex items-center gap-2">
                  <label className="text-xs text-muted-foreground">From</label>
                  <input type="number" min={1} max={activeSurah?.ayahCount ?? 286} value={loopStart} onChange={(e) => setLoopStart(Math.max(1, parseInt(e.target.value) || 1))}
                    className="w-16 px-2 py-1 rounded-lg border border-border bg-background text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-amber-500/50" />
                  <label className="text-xs text-muted-foreground">To</label>
                  <input type="number" min={loopStart} max={activeSurah?.ayahCount ?? 286} value={loopEnd} onChange={(e) => setLoopEnd(Math.max(loopStart, parseInt(e.target.value) || loopStart))}
                    className="w-16 px-2 py-1 rounded-lg border border-border bg-background text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-amber-500/50" />
                </div>
                <button onClick={handleSetLoop} className="px-3 py-1.5 rounded-lg bg-amber-500/20 text-amber-400 text-xs font-medium hover:bg-amber-500/30 transition-all">
                  Start Loop
                </button>
                {loopRange && (
                  <button onClick={() => setLoopRange(null)} className="px-3 py-1.5 rounded-lg border border-border text-xs text-muted-foreground hover:text-foreground transition-all">
                    Clear Loop
                  </button>
                )}
                <button onClick={() => setShowLoopPanel(false)} className="ml-auto p-1 rounded text-muted-foreground hover:text-foreground">
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Tajweed legend */}
        {settings.tajweedColoring && (
          <div className="px-4 py-2 border-b border-border bg-card/50 flex items-center gap-3 flex-wrap text-xs overflow-x-auto no-scrollbar shrink-0">
            <span className="text-muted-foreground font-medium shrink-0">Tajweed:</span>
            {(["qalqalah", "ghunna", "madd", "ikhfa", "idgham", "iqlab"] as TajweedCategory[]).map((cat) => (
              <span key={cat} className="flex items-center gap-1 shrink-0">
                <span className="w-2 h-2 rounded-full inline-block" style={{ backgroundColor: TAJWEED_COLORS[cat] }} />
                <span style={{ color: TAJWEED_COLORS[cat] }}>{TAJWEED_LABELS[cat]}</span>
              </span>
            ))}
          </div>
        )}

        {/* Quran Text */}
        <div
          ref={contentRef}
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
          className="flex-1 overflow-y-auto premium-scroll px-4 md:px-8 lg:px-16 py-8"
        >
          <div className={cn("mx-auto", viewMode === "page" ? "max-w-5xl" : "max-w-3xl")}>
            {viewMode === "surah" && activeSurah && (
              <motion.div
                key={selectedSurah}
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                className="text-center mb-8"
              >
                <div className="inline-flex flex-col items-center gap-2 px-8 py-5 rounded-2xl bg-card border border-border">
                  <p className="text-xs font-medium text-primary uppercase tracking-widest">سُورَة</p>
                  <p className="text-4xl text-foreground" style={{ fontFamily: arabicFontFamily }} dir="rtl">{activeSurah.nameArabic}</p>
                  <p className="text-base font-semibold text-foreground">{activeSurah.nameTransliterated}</p>
                  <p className="text-sm text-muted-foreground">{activeSurah.nameEnglish}</p>
                  <div className="flex items-center gap-3 text-xs text-muted-foreground mt-1">
                    <span>{activeSurah.revelation}</span>
                    <span>·</span>
                    <span>{activeSurah.ayahCount} Verses</span>
                    <span>·</span>
                    <span>Juz {displayJuz}</span>
                  </div>
                  <Link href={`/hifz/${activeSurah.number}`}>
                    <button className="mt-2 flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-violet-500/10 text-violet-400 text-xs font-medium hover:bg-violet-500/20 transition-all border border-violet-500/20">
                      <Target className="w-3.5 h-3.5" />
                      Practice Hifz
                    </button>
                  </Link>
                </div>

                {activeSurah.number !== 1 && activeSurah.number !== 9 && (
                  <div className="mt-6 text-center">
                    <p className="text-foreground/80" style={{ fontFamily: arabicFontFamily, fontSize: "1.8rem", lineHeight: 2.2 }} dir="rtl">
                      بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ
                    </p>
                  </div>
                )}
              </motion.div>
            )}

            {viewMode === "page" ? (
              <div className="space-y-4">
                <div className="flex flex-nowrap items-center justify-between gap-2 overflow-x-auto rounded-xl border border-border bg-card px-3 py-2 premium-scroll">
                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      onClick={() => goToPage(page - (spread ? 2 : 1))}
                      disabled={page <= 1}
                      className="flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-muted-foreground hover:text-foreground hover:bg-accent/30 disabled:opacity-30 transition-all"
                    >
                      <ChevronLeft className="w-3.5 h-3.5" /> <span className="hidden sm:inline">{spread ? "Previous spread" : "Previous page"}</span>
                    </button>
                    <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                      <input
                        value={pageJump}
                        onChange={(e) => setPageJump(e.target.value.replace(/[^0-9]/g, ""))}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") goToPage(parseInt(pageJump, 10) || page);
                        }}
                        inputMode="numeric"
                        aria-label="Mushaf page number"
                        className="w-14 rounded-lg border border-border bg-background px-2 py-1 text-center text-sm font-semibold text-foreground focus:outline-none focus:ring-1 focus:ring-ring"
                      />
                      <span className="whitespace-nowrap">/ 604</span>
                    </div>
                    <button
                      onClick={() => goToPage(page + (spread ? 2 : 1))}
                      disabled={page >= 604}
                      className="flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-muted-foreground hover:text-foreground hover:bg-accent/30 disabled:opacity-30 transition-all"
                    >
                      <span className="hidden sm:inline">Next page</span> <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="flex shrink-0 items-center gap-1.5">
                    <div className="flex items-center gap-0.5 rounded-lg border border-border bg-muted/40 p-0.5" role="group" aria-label="Paper theme">
                      {([
                        ["paper", "Paper", "#fbf6e7"],
                        ["sepia", "Sepia", "#f3e5cc"],
                        ["night", "Night", "#12130f"],
                      ] as const).map(([id, label, swatch]) => (
                        <button
                          key={id}
                          onClick={() => setPaperTheme(id)}
                          aria-pressed={paperTheme === id}
                          className={cn(
                            "flex items-center gap-1 rounded-md px-1.5 py-1 text-[11px] font-medium transition-all",
                            paperTheme === id
                              ? "bg-card text-foreground shadow-sm"
                              : "text-muted-foreground hover:text-foreground",
                          )}
                        >
                          <span className="h-2.5 w-2.5 rounded-full border border-border" style={{ backgroundColor: swatch }} />
                          <span className="hidden md:inline">{label}</span>
                        </button>
                      ))}
                    </div>
                    <div
                      className="flex items-center gap-0.5 rounded-lg border border-border bg-muted/40 p-0.5"
                      role="group"
                      aria-label="Page rendering"
                    >
                      {([
                        ["artwork", "Printed"],
                        ["text", "Text"],
                      ] as const).map(([id, label]) => (
                        <button
                          key={id}
                          onClick={() => setRenderMode(id)}
                          aria-pressed={renderMode === id}
                          className={cn(
                            "rounded-md px-2 py-1 text-[11px] font-medium transition-all",
                            renderMode === id
                              ? "bg-card text-foreground shadow-sm"
                              : "text-muted-foreground hover:text-foreground",
                          )}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                    <button
                      onClick={() => setPageTranslation((value) => !value)}
                      className={cn(
                        "rounded-lg border px-2.5 py-1.5 text-[11px] font-medium transition-all",
                        pageTranslation
                          ? "border-primary/30 bg-primary/10 text-primary"
                          : "border-border text-muted-foreground hover:text-foreground",
                      )}
                    >
                      Translation
                    </button>
                    <button
                      onClick={() => {
                        // Tajweed colours only exist in the text renderer.
                        setRenderMode("text");
                        setPageTajweed((value) => !value);
                      }}
                      aria-pressed={renderMode === "text" && pageTajweed}
                      className={cn(
                        "rounded-lg border px-2.5 py-1.5 text-[11px] font-medium transition-all",
                        renderMode === "text" && pageTajweed
                          ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-500"
                          : "border-border text-muted-foreground hover:text-foreground",
                      )}
                    >
                      Tajweed
                    </button>
                    <button
                      onClick={() => setSpread((value) => !value)}
                      className={cn(
                        "hidden rounded-lg border px-2.5 py-1.5 text-[11px] font-medium transition-all xl:block",
                        spread
                          ? "border-primary/30 bg-primary/10 text-primary"
                          : "border-border text-muted-foreground hover:text-foreground",
                      )}
                    >
                      Spread
                    </button>
                    <div className="relative">
                      <button
                        onClick={() => setShowPageInfo((value) => !value)}
                        aria-label="Page layout source"
                        aria-expanded={showPageInfo}
                        className="rounded-lg border border-border px-2 py-1.5 text-muted-foreground hover:text-foreground"
                      >
                        <Info className="h-3.5 w-3.5" />
                      </button>
                      <AnimatePresence>
                        {showPageInfo && (
                          <motion.div
                            initial={{ opacity: 0, y: -4 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -4 }}
                            className="absolute right-0 top-full z-50 mt-1 w-72 rounded-xl border border-border bg-popover p-3 text-[11px] leading-relaxed text-popover-foreground shadow-xl"
                            role="dialog"
                            aria-label="Page layout details"
                          >
                            <p className="mb-1 font-semibold text-foreground">
                              King Fahd Glorious Qur'an Printing Complex
                            </p>
                            <p className="text-muted-foreground">
                              Madinah muṣḥaf, Ḥafṣ, 1441 AH. Printed mode shows the
                              KFGQPC vector page artwork, so its line breaks are the
                              printed page's own.
                            </p>
                            <p className="mt-2 text-muted-foreground">
                              KFGQPC permits free use in websites and software
                              worldwide. The ayah hit layer is CC BY 4.0 with
                              attribution waived inside a product. Text mode uses the
                              QUL page line data and the selected Naskh font.
                            </p>
                            <p className="mt-2 text-muted-foreground">
                              Pages 1–2 use an original Al-Muhandis ornament drawn
                              for this project (the vector file carries the text ink
                              only). It is not a copied scan of the printed border
                              and is licensed with this repository.
                            </p>
                            <a
                              href="https://github.com/quran-ws/quran-svg"
                              target="_blank"
                              rel="noreferrer"
                              className="mt-2 inline-flex items-center gap-1 text-primary hover:underline"
                            >
                              Page artwork source <ExternalLink className="h-3 w-3" />
                            </a>
                            {pageData?.source.url && (
                              <a
                                href={pageData.source.url}
                                target="_blank"
                                rel="noreferrer"
                                className="mt-1 flex items-center gap-1 text-muted-foreground hover:text-foreground"
                              >
                                Page line data <ExternalLink className="h-3 w-3" />
                              </a>
                            )}
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                  </div>
                </div>

                {pageError && (
                  <div className="rounded-xl border border-amber-500/30 bg-amber-500/5 px-4 py-3 text-xs text-amber-600 dark:text-amber-400">
                    {pageError}
                  </div>
                )}

                {pageLoading ? (
                  <div className="flex items-center justify-center gap-2 py-16 text-muted-foreground">
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span className="text-sm">Loading page {page}…</span>
                  </div>
                ) : pageData ? (
                  <>
                    <div
                      className={cn(
                        "gap-4",
                        spreadPages.length > 1 ? "grid grid-cols-1 xl:grid-cols-2" : "",
                      )}
                      dir="rtl"
                    >
                      {spreadPages.map((sheetPage) => {
                        const sheetData =
                          sheetPage === page ? pageData : facingData;
                        if (!sheetData) return null;
                        return (
                          <MushafSheet
                            key={sheetPage}
                            page={sheetPage}
                            data={sheetData}
                            arabicFontFamily={arabicFontFamily}
                            pageTajweed={pageTajweed}
                            paperTheme={paperTheme}
                            onAyahClick={handlePageAyahClick}
                            artwork={renderMode === "artwork"}
                            compact={spreadPages.length > 1}
                          />
                        );
                      })}
                    </div>

                    {pageTranslation && (
                      <div className="rounded-xl border border-border bg-card p-4">
                        <div className="mb-2 flex items-center justify-between gap-2">
                          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                            Translation · Page {page}
                          </p>
                          <span className="text-[10px] text-muted-foreground">{pageData.source.name}</span>
                        </div>
                        <div className="premium-scroll max-h-72 space-y-2 overflow-y-auto pr-1">
                          {pageData.verses.map((verse) => (
                            <button
                              key={verse.verseKey}
                              onClick={() => handlePageAyahClick(verse)}
                              className="flex w-full gap-3 rounded-lg px-2 py-1.5 text-left transition-all hover:bg-accent/20"
                            >
                              <span className="mt-0.5 w-10 shrink-0 text-right text-xs font-bold text-primary/70">
                                {verse.surahNumber}:{verse.ayahNumber}
                              </span>
                              <span className="text-sm leading-relaxed text-muted-foreground">
                                {stripFootnoteMarkers(verse.translation)}
                              </span>
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    <p className="text-center text-[10px] text-muted-foreground">
                      Layout source and licence: see the “i” button above the page.
                    </p>
                  </>
                ) : null}
              </div>
            ) : isLoading ? (
              <div className="text-center py-16">
                <div className="inline-flex items-center gap-2 text-muted-foreground">
                  <div className="w-4 h-4 border-2 border-primary/30 border-t-primary rounded-full animate-spin" />
                  <span className="text-sm">Loading ayahs...</span>
                </div>
              </div>
            ) : ayahs && ayahs.length > 0 ? (
              <motion.div key={`ayahs-${selectedSurah}`} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.3 }}>
                {/* Continuous Arabic flow */}
                <div
                  className="text-right leading-[3.2] mb-8"
                  dir="rtl"
                  style={{ fontFamily: arabicFontFamily, fontSize: `${Math.max(settings.arabicFontSize, 22)}px` }}
                >
                  {ayahs.map((ayah) => (
                    <span
                      key={ayah.id}
                      ref={(el) => { if (el) ayahRefs.current.set(ayah.ayahNumber, el); else ayahRefs.current.delete(ayah.ayahNumber); }}
                    >
                      <span
                        onClick={() => handleAyahClick(ayah)}
                        className={cn(
                          "transition-all cursor-pointer rounded px-0.5",
                          isCurrentAyah(ayah.surahId, ayah.ayahNumber)
                            ? "bg-primary/20 text-primary"
                            : selectedAyah?.ayahNumber === ayah.ayahNumber
                            ? "bg-amber-500/20 text-amber-200"
                            : loopRange && ayah.ayahNumber >= loopRange.start && ayah.ayahNumber <= loopRange.end
                            ? "bg-amber-500/10"
                            : "hover:bg-primary/10"
                        )}
                      >
                        {settings.tajweedColoring ? (
                          <TajweedText text={ayah.arabicText} />
                        ) : (
                          ayah.arabicText
                        )}
                      </span>
                      {" "}
                      <span
                        onClick={() => handleAyahClick(ayah)}
                        className="inline-flex items-center justify-center text-primary text-sm mx-1 cursor-pointer select-none hover:text-primary/70 transition-colors"
                        style={{ fontFamily: "'Amiri Quran', serif", fontSize: "1rem" }}
                      >
                        ۝{toArabicNumeral(ayah.ayahNumber)}
                      </span>
                      {" "}
                    </span>
                  ))}
                </div>

                {/* Translation block */}
                {settings.showMushafTranslation && (
                  <div className="border-t border-border pt-6 mt-4 space-y-3">
                    <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-4">Translation</p>
                    {ayahs.map((ayah) => (
                      <div
                        key={ayah.id}
                        onClick={() => handleAyahClick(ayah)}
                        className={cn(
                          "flex gap-3 cursor-pointer rounded-lg px-2 py-1.5 transition-all group",
                          selectedAyah?.ayahNumber === ayah.ayahNumber
                            ? "bg-amber-500/10 border border-amber-500/20"
                            : "hover:bg-accent/20"
                        )}
                      >
                        <span className="text-xs font-bold text-primary/70 mt-0.5 shrink-0 w-8 text-right">{ayah.ayahNumber}</span>
                        <div className="flex-1">
                          {settings.showMushafTransliteration && (ayah as { transliteration?: string }).transliteration && (
                            <p className="text-xs text-primary/70 mb-1 italic">
                              {(ayah as { transliteration?: string }).transliteration}
                            </p>
                          )}
                          <p className="text-sm text-muted-foreground leading-relaxed group-hover:text-foreground transition-colors" style={{ fontSize: `${settings.translationFontSize}px` }}>
                            {stripFootnoteMarkers(ayah.translation)}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </motion.div>
            ) : (
              <div className="text-center py-16 text-muted-foreground">
                <BookOpen className="w-10 h-10 mx-auto mb-3 opacity-30" />
                <p className="text-sm">No ayahs available for this surah yet.</p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Ayah detail panel */}
      <AnimatePresence>
        {selectedAyah && (
          <>
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setSelectedAyah(null)} className="fixed inset-0 bg-black/40 z-40" />
            <motion.div
              initial={{ y: "100%" }}
              animate={{ y: 0 }}
              exit={{ y: "100%" }}
              transition={{ type: "spring", damping: 30, stiffness: 300 }}
              className="fixed bottom-0 left-0 right-0 z-50 max-h-[80vh] overflow-y-auto rounded-t-2xl border-t border-border bg-card shadow-2xl md:bottom-0 md:left-auto md:right-0 md:top-0 md:max-h-none md:w-[420px] md:rounded-none md:border-l md:border-t-0"
              data-testid="ayah-study-panel"
            >
              <div className="px-5 py-4">
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold uppercase tracking-wide text-primary">{selectedAyah.surahName || activeSurah?.nameTransliterated}</span>
                    <span className="text-xs text-muted-foreground">·</span>
                    <span className="font-mono text-xs text-muted-foreground">{selectedAyah.surahNumber}:{selectedAyah.ayahNumber}</span>
                  </div>
                  <button onClick={() => setSelectedAyah(null)} className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-accent/30 transition-all">
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {/* Arabic */}
                <div className="p-4 rounded-xl bg-muted/20 border border-border mb-4 text-right" dir="rtl">
                  <p className="text-foreground leading-loose" style={{ fontFamily: arabicFontFamily, fontSize: `${Math.max(settings.arabicFontSize, 24)}px`, lineHeight: 2.2 }}>
                    {settings.tajweedColoring ? (
                      <TajweedText text={selectedAyah.arabicText} />
                    ) : selectedAyah.arabicText}
                    {" "}
                    <span className="text-primary" style={{ fontFamily: "'Amiri Quran', serif", fontSize: "1rem" }}>
                      ۝{toArabicNumeral(selectedAyah.ayahNumber)}
                    </span>
                  </p>
                </div>

                {selectedAyah.transliteration && (
                  <p className="text-sm text-primary/70 italic mb-2">{selectedAyah.transliteration}</p>
                )}

                <p className="text-sm text-foreground leading-relaxed mb-5" style={{ fontSize: `${settings.translationFontSize}px` }}>
                  {stripFootnoteMarkers(selectedAyah.translation)}
                </p>

                {/* Word by Word */}
                {wordsLoading && (
                  <div className="border-t border-border pt-4 mb-5 flex items-center gap-2 text-muted-foreground">
                    <div className="w-3.5 h-3.5 border-2 border-primary/30 border-t-primary rounded-full animate-spin" />
                    <span className="text-xs">Loading word analysis…</span>
                  </div>
                )}
                {!wordsLoading && displayWords.length > 0 && (
                  <div className="border-t border-border pt-4 mb-5">
                    <div className="flex items-center justify-between gap-2 mb-3">
                      <div className="flex items-center gap-2">
                        <BookText className="w-3.5 h-3.5 text-primary" />
                        <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Word by Word</p>
                      </div>
                      <span className="text-[10px] text-muted-foreground">
                        {selectedPageWords ? "Quran.com word data" : "Database word data"}
                      </span>
                    </div>
                    <div className="premium-scroll max-h-64 space-y-1.5 overflow-y-auto pr-1">
                      {displayWords.map((word, index) => (
                        <div
                          key={`${word.position}-${index}`}
                          className="flex items-center justify-between gap-3 rounded-lg border border-border bg-muted/20 px-3 py-2 transition-all hover:border-primary/40 hover:bg-primary/5"
                        >
                          <span
                            style={{ fontFamily: arabicFontFamily, fontSize: "1.2rem", lineHeight: 1.7 }}
                            dir="rtl"
                            className="text-foreground"
                          >
                            {word.arabicText}
                          </span>
                          <div className="min-w-0 text-left" dir="ltr">
                            <span className="block text-[10px] font-medium italic text-primary/70">
                              {word.transliteration}
                            </span>
                            <span className="block text-[11px] leading-tight text-muted-foreground">
                              {word.translation}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Verse tafsir — official QuranEnc As-Sa'di, never AI */}
                <div className="mb-5 rounded-xl border border-border bg-muted/10 p-4">
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <BookOpen className="w-3.5 h-3.5 text-primary" />
                      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                        Tafsir — As-Sa'dī
                      </p>
                    </div>
                    <span className="text-[10px] text-muted-foreground">
                      {tafsir?.attribution?.name ?? tafsir?.scholarName ?? "QuranEnc"}
                    </span>
                  </div>
                  {tafsirLoading ? (
                    <div className="flex items-center gap-2 py-2 text-xs text-muted-foreground">
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      Loading tafsir…
                    </div>
                  ) : tafsir?.arabicText || tafsir?.englishText ? (
                    <>
                      {tafsir.arabicText && (
                        <p
                          className="text-sm leading-loose text-foreground"
                          dir="rtl"
                          style={{ fontFamily: "'Amiri Quran', serif", lineHeight: 2.1 }}
                        >
                          {tafsir.arabicText}
                        </p>
                      )}
                      {tafsir.englishText && (
                        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                          {tafsir.englishText}
                        </p>
                      )}
                    </>
                  ) : (
                    <p className="text-xs leading-relaxed text-muted-foreground">
                      {tafsirError ??
                        "Official Arabic tafsir is not available for this verse yet. The Quran reader can request another tafsir source."}
                    </p>
                  )}
                </div>

                {/* Actions */}
                <div className="flex items-center gap-2 flex-wrap">
                  <button
                    onClick={() => handlePlayAyah(selectedAyah)}
                    className={cn(
                      "flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium transition-all",
                      isPlaying && isCurrentAyah(selectedAyah.surahId, selectedAyah.ayahNumber)
                        ? "bg-primary text-primary-foreground"
                        : "bg-primary/10 text-primary hover:bg-primary/20"
                    )}
                  >
                    <Play className="w-3.5 h-3.5" fill="currentColor" />
                    {isPlaying && isCurrentAyah(selectedAyah.surahId, selectedAyah.ayahNumber) ? "Playing…" : "Play"}
                  </button>

                  <button
                    onClick={() => handleShareAyah(selectedAyah, "download")}
                    disabled={isSharing}
                    className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium border border-border text-muted-foreground hover:text-foreground hover:border-primary/40 transition-all disabled:opacity-50"
                  >
                    <Share2 className="w-3.5 h-3.5" />
                    {isSharing ? "Generating…" : "Share Image"}
                  </button>

                  <button
                    onClick={() => handleShareAyah(selectedAyah, "copy")}
                    disabled={isSharing}
                    className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium border border-border text-muted-foreground hover:text-foreground hover:border-primary/40 transition-all disabled:opacity-50"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    Copy Image
                  </button>

                  <Link href={quranHref(selectedSurah)} onClick={() => setSelectedAyah(null)}>
                    <button className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium border border-border text-muted-foreground hover:text-foreground hover:border-primary/40 transition-all">
                      <ExternalLink className="w-3.5 h-3.5" />
                      Quran Reader
                    </button>
                  </Link>

                  <Link href={`/hifz/${selectedSurah}`} onClick={() => setSelectedAyah(null)}>
                    <button className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium border border-violet-500/20 bg-violet-500/10 text-violet-400 hover:bg-violet-500/20 transition-all">
                      <Target className="w-3.5 h-3.5" />
                      Memorize
                    </button>
                  </Link>
                </div>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}
