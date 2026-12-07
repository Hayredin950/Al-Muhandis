import { useState, useEffect, useMemo } from "react";
import { useParams, useLocation, useSearch as useWouterSearch, Link } from "wouter";
import { motion, AnimatePresence } from "framer-motion";
import {
  ChevronLeft, ChevronRight, Bookmark, X, ChevronDown, ChevronUp,
  Play, Pause, Pencil, Check, Trash2, Volume2, Palette, Target,
  Loader2, RefreshCw, BookOpen, Maximize2, Minimize2, Link2, Languages,
} from "lucide-react";
import { applyTajweed, TAJWEED_COLORS } from "@/lib/tajweed";
import {
  useGetSurah,
  useListAyahs,
  useGetAyahWords,
  useGetAyahTafseer,
  useGetAyahRelatedHadiths,
  useCreateBookmark,
  useDeleteBookmark,
  useListBookmarks,
  getListBookmarksQueryKey,
  getGetAyahWordsQueryKey,
  getGetAyahTafseerQueryKey,
} from "@workspace/api-client-react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { cn } from "@/lib/utils";
import { TranslationWithFootnotes, stripFootnoteMarkers } from "@/components/quran-footnotes";
import {
  fetchClassicalTafsirs,
  fetchRelatedAyahs,
  fetchSurahTranslation,
  type ClassicalTafsir,
} from "@/lib/quran-study";
import { useAudioPlayer } from "@/contexts/audio-player";
import { useSettings, TRANSLATIONS } from "@/hooks/use-settings";
import { useNote } from "@/hooks/use-notes";
import { ReferenceNotFound } from "@/components/reference-not-found";
import { parseRef, refToUrl, quranHref, hadithHref, parseAyahRange } from "@/lib/refs";

type WordData = {
  id: number;
  position: number;
  arabicText: string;
  transliteration: string;
  translation: string;
  rootWord: string;
  grammar: string;
};

function WordPopup({ word, onClose }: { word: WordData; onClose: () => void }) {
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95, y: 6 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.95, y: 6 }}
      className="relative z-10 mb-3"
    >
      <div className="bg-card border border-primary/30 rounded-2xl p-5 shadow-xl">
        <div className="flex items-start justify-between mb-3">
          <p style={{ fontFamily: "'Amiri Quran', serif", fontSize: "1.6rem", lineHeight: 1.8 }} dir="rtl" className="text-foreground">{word.arabicText}</p>
          <button onClick={onClose} className="p-1 rounded-lg hover:bg-muted transition-all ml-2 shrink-0">
            <X className="w-4 h-4 text-muted-foreground" />
          </button>
        </div>
        <p className="text-sm font-medium text-primary mb-1">{word.transliteration}</p>
        <p className="text-sm text-foreground mb-3">"{word.translation}"</p>
        <div className="space-y-1.5 pt-3 border-t border-border">
          <div className="flex justify-between text-xs">
            <span className="text-muted-foreground">Root</span>
            <span className="text-foreground font-medium" style={{ fontFamily: "'Amiri Quran', serif" }}>{word.rootWord}</span>
          </div>
          <div className="flex justify-between text-xs">
            <span className="text-muted-foreground">Grammar</span>
            <span className="text-foreground font-medium">{word.grammar}</span>
          </div>
        </div>
      </div>
    </motion.div>
  );
}

function NoteEditor({
  ayahId,
  onClose,
}: {
  ayahId: number;
  onClose: () => void;
}) {
  const { note, saveNote, deleteNote } = useNote("ayah", ayahId);
  const [draft, setDraft] = useState(note?.text ?? "");

  const handleSave = () => {
    saveNote(draft);
    onClose();
  };

  return (
    <motion.div
      initial={{ opacity: 0, height: 0 }}
      animate={{ opacity: 1, height: "auto" }}
      exit={{ opacity: 0, height: 0 }}
      className="overflow-hidden"
    >
      <div className="mt-3 p-3 rounded-xl border border-primary/30 bg-primary/5">
        <p className="text-xs font-semibold text-primary mb-2">Your Note</p>
        <textarea
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="Add a personal note or reflection…"
          className="w-full text-sm text-foreground bg-transparent resize-none outline-none placeholder:text-muted-foreground leading-relaxed min-h-[72px]"
          autoFocus
        />
        <div className="flex items-center justify-between mt-2 pt-2 border-t border-border">
          <button
            onClick={() => { deleteNote(); onClose(); }}
            className="flex items-center gap-1 text-xs text-muted-foreground hover:text-destructive transition-all"
          >
            <Trash2 className="w-3 h-3" />
            Clear
          </button>
          <div className="flex items-center gap-2">
            <button onClick={onClose} className="text-xs text-muted-foreground hover:text-foreground transition-all px-2 py-1 rounded">
              Cancel
            </button>
            <button
              onClick={handleSave}
              className="flex items-center gap-1 text-xs font-medium text-primary-foreground bg-primary px-3 py-1.5 rounded-lg hover:opacity-90 transition-all"
            >
              <Check className="w-3 h-3" />
              Save
            </button>
          </div>
        </div>
      </div>
    </motion.div>
  );
}

const TAFSEER_SOURCES = [
  {
    id: "ai-generated",
    label: "AI",
    labelAr: "الذكاء الاصطناعي",
    scholar: "Al-Muhandis AI",
    scholarAr: "نظام الذكاء الاصطناعي",
    era: "Contemporary",
    known: "AI-assisted synthesis — not a fatwa",
    color: "text-primary",
    activeBg: "bg-primary/15",
    border: "border-primary/40",
    dot: "bg-primary",
    isArabic: false,
  },
  {
    id: "ar.saadi",
    label: "السعدي",
    labelAr: "تفسير السعدي",
    scholar: "Imam Abd al-Rahman al-Sa'di",
    scholarAr: "الإمام عبد الرحمن السعدي",
    era: "1376 AH (1956 CE)",
    known: "Official QuranEnc tafsir edition · v1.0.0",
    color: "text-amber-400",
    activeBg: "bg-amber-500/15",
    border: "border-amber-400/40",
    dot: "bg-amber-400",
    isArabic: true,
  },
  {
    id: "en.saadi-ai",
    label: "Sa'di (EN)",
    labelAr: "السعدي بالإنجليزية",
    scholar: "Imam al-Sa'di · AI-assisted English",
    scholarAr: "الإمام السعدي",
    era: "AI-assisted rendering",
    known: "Official Arabic tafsir · AI-assisted English translation",
    color: "text-sky-400",
    activeBg: "bg-sky-500/15",
    border: "border-sky-400/40",
    dot: "bg-sky-400",
    isArabic: false,
  },
] as const;

type TafseerSourceId = (typeof TAFSEER_SOURCES)[number]["id"];

// Detects if a string is predominantly Arabic script
function isArabicText(text: string): boolean {
  const arabicChars = (text.match(/[\u0600-\u06FF]/g) ?? []).length;
  return arabicChars / text.length > 0.35;
}

// Parse Ibn Kathir HTML into structured segments for rich rendering
type TafseerSegment =
  | { type: "heading"; text: string }
  | { type: "arabic"; text: string }
  | { type: "para"; text: string };

function parseIbnKathirHtml(html: string): TafseerSegment[] {
  const segments: TafseerSegment[] = [];
  // Extract tags sequentially
  const tagRe = /<(h2|p)>([\s\S]*?)<\/(h2|p)>/g;
  let match: RegExpExecArray | null;
  while ((match = tagRe.exec(html)) !== null) {
    const tag = match[1];
    const rawContent = match[2] ?? "";
    // Strip any inner HTML tags (e.g. <b>, <i>, <strong>)
    const text = rawContent.replace(/<[^>]+>/g, "").trim();
    if (!text) continue;
    if (tag === "h2") {
      segments.push({ type: "heading", text });
    } else {
      segments.push({ type: isArabicText(text) ? "arabic" : "para", text });
    }
  }
  return segments;
}

// Smart paragraph splitter for plain Arabic classical tafseer text
function ArabicTafseerContent({
  text,
  color,
  scholarAr,
  known,
}: {
  text: string;
  color: string;
  scholarAr: string;
  known: string;
}) {
  // Split on natural Arabic sentence boundaries: period, semicolon, colon-preceded headers
  // Detect section labels like "الأولى :", "المسألة الأولى :" etc.
  const sectionRe = /(?:المسألة\s+)?(?:الأول[ىة]|الثانية|الثالثة|الرابعة|الخامسة)\s*:/g;

  // First tag section headings
  const withMarkers = text.replace(sectionRe, (match) => `\n\n§HEADING§${match}`);

  // Split into raw chunks by double-space-period or double newlines
  const rawParts = withMarkers.split(/\n\n/);

  const paragraphs: { heading?: string; body: string }[] = [];
  let currentBody = "";

  for (const part of rawParts) {
    const trimmed = part.trim();
    if (!trimmed) continue;

    if (trimmed.startsWith("§HEADING§")) {
      if (currentBody.trim()) {
        paragraphs.push({ body: currentBody.trim() });
        currentBody = "";
      }
      const headingText = trimmed.replace("§HEADING§", "").trim();
      // Separate heading label from the rest
      const colonIdx = headingText.indexOf(":");
      const heading = colonIdx >= 0 ? headingText.slice(0, colonIdx + 1) : headingText;
      const rest = colonIdx >= 0 ? headingText.slice(colonIdx + 1).trim() : "";
      paragraphs.push({ heading, body: rest });
    } else {
      // Accumulate — split long chunks by ". " every ~250 chars
      const sentences = trimmed.split(/(?<=[.؟!])\s+/);
      let chunk = "";
      for (const s of sentences) {
        chunk += (chunk ? " " : "") + s;
        if (chunk.length >= 250) {
          paragraphs.push({ body: chunk.trim() });
          chunk = "";
        }
      }
      if (chunk.trim()) currentBody += (currentBody ? " " : "") + chunk;
    }
  }
  if (currentBody.trim()) paragraphs.push({ body: currentBody.trim() });

  // If splitting produced nothing useful, just display as one block
  const display = paragraphs.length > 0 ? paragraphs : [{ body: text }];

  return (
    <div className="space-y-5" dir="rtl">
      {display.map((p, i) => (
        <div key={i}>
          {p.heading && (
            <div className={cn("flex items-center gap-2 mb-2")}>
              <div className={cn("h-px flex-1 opacity-20", color.replace("text-", "bg-"))} />
              <span className={cn("text-[11px] font-bold tracking-wide shrink-0", color)} style={{ fontFamily: "'Scheherazade New', serif" }}>
                {p.heading}
              </span>
              <div className={cn("h-px w-4 opacity-20", color.replace("text-", "bg-"))} />
            </div>
          )}
          {p.body && (
            <p
              className="text-[17px] leading-[2.15] text-foreground/90 text-right"
              style={{ fontFamily: "'Scheherazade New', 'Amiri', serif" }}
            >
              {p.body}
            </p>
          )}
        </div>
      ))}
      <div className={cn("pt-3 border-t border-border/20 flex items-center justify-between gap-3")}>
        <p className="text-[10px] text-muted-foreground leading-relaxed">{known}</p>
        <p className={cn("text-xs font-semibold shrink-0", color)} dir="rtl" style={{ fontFamily: "'Scheherazade New', serif" }}>
          {scholarAr}
        </p>
      </div>
    </div>
  );
}

function IbnKathirContent({ html }: { html: string }) {
  const segments = parseIbnKathirHtml(html);

  if (segments.length === 0) {
    return (
      <p className="text-sm text-foreground/90 leading-relaxed">{html.replace(/<[^>]+>/g, " ").trim()}</p>
    );
  }

  return (
    <div className="space-y-4">
      {segments.map((seg, i) => {
        if (seg.type === "heading") {
          return (
            <div key={i} className="flex items-center gap-3 pt-2">
              <div className="h-px flex-1 bg-sky-400/20" />
              <h3 className="text-xs font-bold uppercase tracking-widest text-sky-400/80 shrink-0">
                {seg.text}
              </h3>
              <div className="h-px flex-1 bg-sky-400/20" />
            </div>
          );
        }
        if (seg.type === "arabic") {
          return (
            <p
              key={i}
              dir="rtl"
              className="text-[17px] leading-[2.1] text-amber-100/90 bg-amber-500/5 border border-amber-500/15 rounded-xl px-4 py-3 text-right"
              style={{ fontFamily: "'Scheherazade New', 'Amiri', serif" }}
            >
              {seg.text}
            </p>
          );
        }
        return (
          <p key={i} className="text-[14px] text-foreground/85 leading-[1.9]">
            {seg.text}
          </p>
        );
      })}
    </div>
  );
}

/**
 * Published classical tafsir editions served by the Quran.com API. Each tab is
 * a real edition with a named author; Al-Muhandis only presents and attributes
 * the text and never rewrites it. The English editions are labelled
 * translations, not originals.
 */
function ClassicalTafsirPanel({ ayahId }: { ayahId: number }) {
  const [activeId, setActiveId] = useState<number | null>(null);
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["classical-tafsirs", ayahId],
    queryFn: () => fetchClassicalTafsirs(ayahId),
    staleTime: 1000 * 60 * 60 * 24,
    gcTime: 1000 * 60 * 60 * 24,
    retry: 1,
  });

  if (isLoading) {
    return (
      <div className="mt-3 rounded-xl border border-border bg-card px-4 py-4 space-y-2">
        <div className="h-3 rounded-full bg-muted/50 animate-pulse w-2/5" />
        <div className="h-3 rounded-full bg-muted/50 animate-pulse w-full" />
        <div className="h-3 rounded-full bg-muted/50 animate-pulse w-5/6" />
        <p className="text-[11px] text-muted-foreground pt-1">Loading classical editions…</p>
      </div>
    );
  }

  if (isError || !data) {
    return (
      <div className="mt-3 flex items-center justify-between gap-3 rounded-xl border border-border bg-card px-4 py-3">
        <p className="text-xs text-muted-foreground">
          Classical tafsir editions are unavailable right now.
        </p>
        <button
          onClick={() => refetch()}
          className="inline-flex items-center gap-1.5 rounded-lg bg-primary/10 px-2.5 py-1 text-[11px] font-medium text-primary hover:bg-primary/20"
        >
          <RefreshCw className="w-3 h-3" />
          Retry
        </button>
      </div>
    );
  }

  if (data.tafsirs.length === 0) return null;
  const active: ClassicalTafsir =
    data.tafsirs.find((tafsir) => tafsir.id === activeId) ?? data.tafsirs[0];

  return (
    <div className="mt-3 rounded-xl border border-border overflow-hidden">
      <div className="flex items-center gap-2 px-4 py-2.5 bg-muted/20 border-b border-border">
        <BookOpen className="w-3.5 h-3.5 text-primary" />
        <p className="text-xs font-semibold uppercase tracking-wide text-primary">
          Classical tafsir · published editions
        </p>
      </div>

      <div className="flex gap-1 p-2 bg-muted/10 border-b border-border overflow-x-auto scrollbar-none">
        {data.tafsirs.map((tafsir) => (
          <button
            key={tafsir.id}
            onClick={() => setActiveId(tafsir.id)}
            className={cn(
              "flex-shrink-0 whitespace-nowrap rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-all",
              active.id === tafsir.id
                ? "border-primary/40 bg-primary/15 text-primary"
                : "border-transparent text-muted-foreground hover:bg-muted/30 hover:text-foreground",
            )}
          >
            {tafsir.name}
            <span className="ml-1 text-[9px] uppercase opacity-70">
              {tafsir.language.slice(0, 2)}
            </span>
          </button>
        ))}
      </div>

      <div className="px-4 py-3">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-1.5">
          <p className="text-xs font-semibold text-foreground">{active.name}</p>
          <p className="text-[10px] text-muted-foreground">{active.author}</p>
        </div>
        <div
          data-testid="classical-tafsir-body"
          dir={active.direction}
          className={cn(
            "whitespace-pre-line text-[14px] leading-[1.95] text-foreground/90",
            active.direction === "rtl" && "text-right",
          )}
          style={
            active.direction === "rtl"
              ? { fontFamily: "'Scheherazade New', 'Amiri', serif" }
              : undefined
          }
        >
          {active.text}
        </div>
        <p className="mt-3 border-t border-border/40 pt-2 text-[10px] leading-relaxed text-muted-foreground">
          {data.note} Source:{" "}
          <a
            href={active.source.url}
            target="_blank"
            rel="noreferrer"
            className="text-primary hover:underline"
          >
            {active.source.name}
          </a>
        </p>
      </div>
    </div>
  );
}

function RelatedAyahsPanel({ ayahId }: { ayahId: number }) {
  const { data, isLoading } = useQuery({
    queryKey: ["related-ayahs", ayahId],
    queryFn: () => fetchRelatedAyahs(ayahId),
    staleTime: 1000 * 60 * 60,
    retry: 1,
  });

  if (isLoading) {
    return (
      <div className="mt-3 rounded-xl border border-border bg-card px-4 py-3">
        <div className="h-3 w-1/3 animate-pulse rounded-full bg-muted/50" />
      </div>
    );
  }
  if (!data || data.related.length === 0) return null;

  return (
    <div className="mt-3 rounded-xl border border-border overflow-hidden">
      <div className="flex items-center gap-2 px-4 py-2.5 bg-muted/20 border-b border-border">
        <Link2 className="w-3.5 h-3.5 text-primary" />
        <p className="text-xs font-semibold uppercase tracking-wide text-primary">
          Tafsir cross-references &amp; similar verses
        </p>
      </div>
      <div className="divide-y divide-border">
        {data.related.map((ayah) => (
          <Link key={ayah.id} href={quranHref(ayah.surahId, ayah.ayahNumber)}>
            <div className="cursor-pointer px-4 py-2.5 transition-all hover:bg-accent/10">
              <div className="mb-0.5 flex items-center justify-between gap-2">
                <span className="text-[10px] font-medium text-primary">
                  {ayah.surahName} {ayah.surahId}:{ayah.ayahNumber}
                </span>
                <span className="flex items-center gap-1">
                  {ayah.signals.includes("tafsir-cross-reference") && (
                    <span className="rounded-full border border-amber-500/30 bg-amber-500/10 px-1.5 py-0.5 text-[9px] font-medium text-amber-400">
                      Tafsir
                    </span>
                  )}
                  {ayah.signals.includes("embedding") && typeof ayah.score === "number" && (
                    <span className="rounded-full border border-sky-500/30 bg-sky-500/10 px-1.5 py-0.5 text-[9px] font-medium text-sky-400">
                      Similar · {ayah.score.toFixed(2)}
                    </span>
                  )}
                </span>
              </div>
              <p className="line-clamp-2 text-xs leading-relaxed text-muted-foreground">
                {stripFootnoteMarkers(ayah.translation)}
              </p>
            </div>
          </Link>
        ))}
      </div>
      <p className="border-t border-border/40 px-4 py-2 text-[10px] leading-relaxed text-muted-foreground">
        {data.note}
      </p>
    </div>
  );
}

function AyahRow({
  ayah,
  surahName,
  surahNumber,
  totalAyahs,
  isSelected,
  onSelect,
  highlighted = false,
  presetTafsirSource,
  translationOverride,
  translationLabel,
  translationPending = false,
  showTranslation = true,
}: {
  ayah: { id: number; ayahNumber: number; arabicText: string; translation: string; footnotes?: string | null; surahId: number };
  surahName: string;
  surahNumber: number;
  totalAyahs: number;
  isSelected: boolean;
  onSelect: () => void;
  highlighted?: boolean;
  presetTafsirSource?: TafseerSourceId;
  translationOverride?: { text: string; footnotes?: string | null } | null;
  translationLabel: string;
  translationPending?: boolean;
  showTranslation?: boolean;
}) {
  const [selectedWordPos, setSelectedWordPos] = useState<number | null>(null);
  const [showNote, setShowNote] = useState(false);
  const [tafseerSource, setTafseerSource] = useState<TafseerSourceId>(() => {
    if (presetTafsirSource) return presetTafsirSource;
    const stored = localStorage.getItem("al-muhandis-tafseer-source");
    // Older builds offered Amharic as a tafsir tab; it is now a translation.
    return TAFSEER_SOURCES.some((source) => source.id === stored)
      ? (stored as TafseerSourceId)
      : "ai-generated";
  });

  useEffect(() => {
    if (presetTafsirSource) setTafseerSource(presetTafsirSource);
  }, [presetTafsirSource]);
  const activeSourceMeta = TAFSEER_SOURCES.find((s) => s.id === tafseerSource) ?? TAFSEER_SOURCES[0];
  const queryClient = useQueryClient();
  const { settings } = useSettings();
  const { play, pause, isPlaying, isCurrentAyah } = useAudioPlayer();
  const { note } = useNote("ayah", ayah.id);

  const isThisAyahPlaying = isCurrentAyah(ayah.surahId, ayah.ayahNumber) && isPlaying;
  const isThisAyahActive = isCurrentAyah(ayah.surahId, ayah.ayahNumber);

  const { data: words } = useGetAyahWords(ayah.id, {
    query: { enabled: isSelected && settings.showWordByWord, queryKey: getGetAyahWordsQueryKey(ayah.id) },
  });
  const {
    data: tafseer,
    isLoading: tafseerLoading,
    isError: tafseerError,
    refetch: refetchTafseer,
  } = useGetAyahTafseer(
    ayah.id,
    tafseerSource !== "ai-generated" ? { source: tafseerSource } : undefined,
    {
      query: {
        enabled: isSelected,
        queryKey: getGetAyahTafseerQueryKey(ayah.id, tafseerSource !== "ai-generated" ? { source: tafseerSource } : undefined),
        retry: 1,
        staleTime: 1000 * 60 * 60 * 24,
        gcTime: 1000 * 60 * 60 * 24,
      },
    }
  );
  const { data: relatedHadiths } = useGetAyahRelatedHadiths(ayah.id);
  const { mutate: createBookmark } = useCreateBookmark({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListBookmarksQueryKey() });
      },
    },
  });
  const { mutate: deleteBookmark } = useDeleteBookmark({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListBookmarksQueryKey() });
      },
    },
  });
  const { data: bookmarks } = useListBookmarks();

  const existingBookmark = bookmarks?.find((b) => b.type === "ayah" && b.referenceId === ayah.id);
  const isBookmarked = !!existingBookmark;
  const selectedWordData = words?.find((w) => w.position === selectedWordPos);

  const arabicFontFamily = settings.mushafFont === "scheherazade"
    ? "'Scheherazade New', serif"
    : "'Amiri Quran', serif";

  const handleBookmark = () => {
    if (isBookmarked && existingBookmark) {
      deleteBookmark({ bookmarkId: existingBookmark.id });
    } else {
      createBookmark({
        data: {
          type: "ayah",
          referenceId: ayah.id,
          title: `${surahName} ${ayah.ayahNumber}`,
          note: JSON.stringify({
            _meta: true,
            surahId: ayah.surahId,
            ayahNumber: ayah.ayahNumber,
            surahName,
            translationSnippet: ayah.translation.slice(0, 160),
          }),
        },
      });
    }
  };

  useEffect(() => {
    if (showNote) {
      try {
        localStorage.setItem(
          `al-muhandis-meta:ayah:${ayah.id}`,
          JSON.stringify({ surahId: ayah.surahId, ayahNumber: ayah.ayahNumber, surahName })
        );
      } catch {}
    }
  }, [showNote]);

  const handleAudioToggle = () => {
    if (isThisAyahActive) {
      if (isThisAyahPlaying) {
        pause();
      } else {
        play({
          surahId: ayah.surahId,
          surahNumber,
          surahName,
          ayahNumber: ayah.ayahNumber,
          arabicText: ayah.arabicText,
          totalAyahs,
        });
      }
    } else {
      play({
        surahId: ayah.surahId,
        surahNumber,
        surahName,
        ayahNumber: ayah.ayahNumber,
        arabicText: ayah.arabicText,
        totalAyahs,
      });
    }
  };

  return (
    <div
      id={`ayah-${ayah.ayahNumber}`}
      data-ayah={ayah.ayahNumber}
      aria-current={highlighted ? "true" : undefined}
      className={cn(
        "border-b border-border last:border-0 transition-all scroll-mt-24",
        highlighted && "bg-primary/10 ring-2 ring-inset ring-primary/40",
        isSelected && "bg-accent/10",
        isThisAyahActive && "bg-primary/5 border-l-2 border-l-primary"
      )}
    >
      <div className="px-4 py-5 md:px-6">
        <div className="flex items-start justify-between gap-4 mb-4">
          <div className="w-8 h-8 rounded-full bg-primary/10 text-primary text-xs font-bold flex items-center justify-center shrink-0">
            {ayah.ayahNumber}
          </div>
          <div className="flex items-center gap-1">
            {/* Note indicator */}
            {note && !showNote && (
              <div className="w-1.5 h-1.5 rounded-full bg-primary/60 mr-1" title="Has note" />
            )}
            {/* Audio button */}
            <button
              onClick={handleAudioToggle}
              className={cn(
                "p-1.5 rounded-lg transition-all",
                isThisAyahActive ? "text-primary bg-primary/10" : "text-muted-foreground hover:text-foreground"
              )}
              title="Play ayah"
            >
              {isThisAyahPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
            </button>
            {/* Note button */}
            <button
              onClick={() => setShowNote((v) => !v)}
              className={cn(
                "p-1.5 rounded-lg transition-all",
                note ? "text-primary" : showNote ? "text-foreground bg-muted" : "text-muted-foreground hover:text-foreground"
              )}
              title="Add note"
            >
              <Pencil className="w-4 h-4" />
            </button>
            <button
              onClick={handleBookmark}
              className={cn("p-1.5 rounded-lg transition-all", isBookmarked ? "text-primary" : "text-muted-foreground hover:text-foreground")}
            >
              <Bookmark className="w-4 h-4" fill={isBookmarked ? "currentColor" : "none"} />
            </button>
            <button
              onClick={onSelect}
              className={cn(
                "flex items-center gap-1 px-2 py-1.5 rounded-lg text-xs font-medium transition-all",
                isSelected
                  ? "bg-primary/10 text-primary"
                  : "text-muted-foreground hover:text-foreground hover:bg-accent/20"
              )}
              title={isSelected ? "Collapse" : "Show Tafseer & more"}
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{isSelected ? "Close" : "Tafseer"}</span>
              {isSelected ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
            </button>
          </div>
        </div>

        {/* Arabic text */}
        <div className="text-right mb-4" dir="rtl">
          {isSelected && words && words.length > 0 && settings.showWordByWord ? (
            <p style={{ fontFamily: arabicFontFamily, fontSize: `${settings.arabicFontSize}px`, lineHeight: 2.2 }}>
              {words.map((w) => (
                <span
                  key={w.id}
                  onClick={() => setSelectedWordPos(selectedWordPos === w.position ? null : w.position)}
                  className={cn(
                    "cursor-pointer px-0.5 rounded transition-all",
                    selectedWordPos === w.position ? "bg-primary/20 text-primary" : "hover:bg-primary/10"
                  )}
                >
                  {settings.tajweedColoring
                    ? applyTajweed(w.arabicText).map((t, i) => (
                        <span key={i} style={{ color: TAJWEED_COLORS[t.category] !== "inherit" ? TAJWEED_COLORS[t.category] : undefined }}>
                          {t.text}
                        </span>
                      ))
                    : w.arabicText
                  }{" "}
                </span>
              ))}
            </p>
          ) : (
            <p style={{ fontFamily: arabicFontFamily, fontSize: `${settings.arabicFontSize}px`, lineHeight: 2.2 }} className="text-foreground">
              {settings.tajweedColoring
                ? applyTajweed(ayah.arabicText).map((t, i) => (
                    <span key={i} style={{ color: TAJWEED_COLORS[t.category] !== "inherit" ? TAJWEED_COLORS[t.category] : undefined }}>
                      {t.text}
                    </span>
                  ))
                : ayah.arabicText
              }
            </p>
          )}
        </div>

        {/* Word popup */}
        <AnimatePresence>
          {selectedWordData && (
            <WordPopup word={selectedWordData} onClose={() => setSelectedWordPos(null)} />
          )}
        </AnimatePresence>

        {/* Translation — the selector chooses the edition, never the tafsir. */}
        {!showTranslation ? null : translationPending ? (
          <div className="space-y-2" aria-label="Loading selected translation">
            <div className="h-3.5 w-full animate-pulse rounded-full bg-muted/50" />
            <div className="h-3.5 w-5/6 animate-pulse rounded-full bg-muted/50" />
          </div>
        ) : (
          <TranslationWithFootnotes
            text={translationOverride?.text ?? ayah.translation}
            footnotes={translationOverride?.footnotes ?? ayah.footnotes}
            className="text-foreground/85"
            style={{ fontSize: `${settings.translationFontSize}px` }}
          />
        )}
        {!translationPending && showTranslation && (
          <p className="text-[10px] text-muted-foreground/70 mt-1.5">
            Translation: {translationLabel} · QuranEnc v1.1.2
          </p>
        )}

        {/* Note display */}
        {note && !showNote && (
          <div className="mt-2 flex items-start gap-1.5">
            <Pencil className="w-3 h-3 text-primary/60 mt-0.5 shrink-0" />
            <p className="text-xs text-muted-foreground leading-relaxed italic">{note.text}</p>
          </div>
        )}

        {/* Note editor */}
        <AnimatePresence>
          {showNote && <NoteEditor ayahId={ayah.id} onClose={() => setShowNote(false)} />}
        </AnimatePresence>

        {/* Expanded tafseer + related hadiths */}
        <AnimatePresence>
          {isSelected && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              className="overflow-hidden"
            >
              {/* Tafseer panel */}
              <div className="mt-4 rounded-xl border border-border overflow-hidden">
                {/* Source selector tabs */}
                <div className="flex gap-1 p-2 bg-muted/10 border-b border-border overflow-x-auto scrollbar-none">
                  {TAFSEER_SOURCES.map((src) => (
                    <button
                      key={src.id}
                      onClick={() => { setTafseerSource(src.id); localStorage.setItem("al-muhandis-tafseer-source", src.id); }}
                      className={cn(
                        "flex-shrink-0 px-3 py-1.5 rounded-lg text-xs font-medium transition-all duration-200 whitespace-nowrap",
                        tafseerSource === src.id
                          ? `${src.activeBg} ${src.color} border ${src.border}`
                          : "text-muted-foreground hover:text-foreground hover:bg-muted/30"
                      )}
                    >
                      {src.isArabic ? (
                        <span className="font-arabic text-sm leading-none">{src.label}</span>
                      ) : (
                        src.label
                      )}
                    </button>
                  ))}
                </div>

                {/* Scholar info bar */}
                {activeSourceMeta && (
                  <div className={cn(
                    "flex items-center gap-3 px-4 py-2.5 border-b border-border/50",
                    activeSourceMeta.activeBg
                  )}>
                    <div className={cn("w-2 h-2 rounded-full shrink-0", activeSourceMeta.dot)} />
                    <div className="flex-1 min-w-0">
                      <p className={cn("text-xs font-semibold leading-none", activeSourceMeta.color)}>
                        {activeSourceMeta.labelAr}
                      </p>
                      <p className="text-[10px] text-muted-foreground mt-0.5 truncate">
                        {activeSourceMeta.scholar} · {activeSourceMeta.era}
                      </p>
                    </div>
                    <p className="text-[10px] text-muted-foreground text-right hidden sm:block max-w-[140px] leading-relaxed">
                      {activeSourceMeta.known}
                    </p>
                    {tafseerLoading && (
                      <Loader2 className={cn("w-3.5 h-3.5 animate-spin shrink-0", activeSourceMeta.color)} />
                    )}
                  </div>
                )}

                {/* Loading skeleton */}
                {tafseerLoading && (
                  <div className="px-4 py-5 space-y-2.5">
                    {activeSourceMeta?.isArabic ? (
                      <>
                        <div className="h-4 rounded-full bg-muted/50 animate-pulse w-full" />
                        <div className="h-4 rounded-full bg-muted/50 animate-pulse w-5/6 ml-auto" />
                        <div className="h-4 rounded-full bg-muted/50 animate-pulse w-full" />
                        <div className="h-4 rounded-full bg-muted/50 animate-pulse w-4/5 ml-auto" />
                        <div className="h-4 rounded-full bg-muted/50 animate-pulse w-full" />
                        <p className="text-xs text-muted-foreground pt-1 text-right" dir="rtl">
                          جاري تحميل التفسير…
                        </p>
                      </>
                    ) : (
                      <>
                        <div className="h-3 rounded-full bg-muted/50 animate-pulse w-full" />
                        <div className="h-3 rounded-full bg-muted/50 animate-pulse w-5/6" />
                        <div className="h-3 rounded-full bg-muted/50 animate-pulse w-4/6" />
                        <div className="h-3 rounded-full bg-muted/50 animate-pulse w-full" />
                        <div className="h-3 rounded-full bg-muted/50 animate-pulse w-3/4" />
                        <p className="text-xs text-muted-foreground pt-1">Loading classical commentary…</p>
                      </>
                    )}
                  </div>
                )}

                {/* Error state */}
                {tafseerError && !tafseerLoading && (
                  <div className="px-4 py-5 flex items-start gap-3">
                    <div className="w-8 h-8 rounded-lg bg-destructive/10 flex items-center justify-center shrink-0 mt-0.5">
                      <BookOpen className="w-4 h-4 text-destructive/60" />
                    </div>
                    <div className="flex-1">
                      <p className="text-sm text-foreground font-medium mb-0.5">
                        {activeSourceMeta?.id === "en.saadi-ai"
                          ? "AI-assisted English rendering unavailable"
                          : "Tafseer unavailable"}
                      </p>
                      <p className="text-xs text-muted-foreground mb-3">
                        {activeSourceMeta?.id === "en.saadi-ai"
                          ? "The AI translation service is not configured right now. The Arabic Sa'di edition is still available."
                          : "Could not load commentary for this verse. Please try again."}
                      </p>
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          onClick={() => refetchTafseer()}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-primary/10 text-primary text-xs font-medium hover:bg-primary/20 transition-all"
                        >
                          <RefreshCw className="w-3 h-3" />
                          Try again
                        </button>
                        {activeSourceMeta?.id === "en.saadi-ai" && (
                          <button
                            onClick={() => {
                              setTafseerSource("ar.saadi");
                              localStorage.setItem("al-muhandis-tafseer-source", "ar.saadi");
                            }}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-border text-xs font-medium text-muted-foreground hover:text-foreground transition-all"
                          >
                            Read the Arabic Sa'di edition
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                )}

                {/* Classical Arabic tafseer content */}
                {tafseer && !tafseerLoading && activeSourceMeta?.isArabic && tafseer.arabicText && (
                  <div className="px-5 py-5">
                    <ArabicTafseerContent
                      text={tafseer.arabicText}
                      color={activeSourceMeta.color}
                      scholarAr={activeSourceMeta.scholarAr}
                      known={activeSourceMeta.known}
                    />
                  </div>
                )}

                {/* English / Amharic content */}
                {tafseer && !tafseerLoading && !activeSourceMeta?.isArabic && tafseer.englishText && (
                  <div className="px-5 py-5">
                    {activeSourceMeta?.id === "en.saadi-ai" ? (
                      <>
                        <div className="mb-3 rounded-lg border border-amber-500/20 bg-amber-500/5 px-3 py-2">
                          <p className="text-[11px] text-amber-400/90">
                            AI-assisted answer. Not a fatwa. Verify with the cited sources.
                          </p>
                        </div>
                        <p className="text-[14px] text-foreground/90 leading-[1.9] whitespace-pre-line">{tafseer.englishText}</p>
                        <div className="mt-5 pt-3 border-t border-sky-400/15 flex items-center justify-between gap-3">
                          <p className="text-[11px] text-sky-400/60">As-Sa'di Tafsir · AI-assisted English rendering</p>
                          <p className="text-[11px] text-muted-foreground">Arabic source: QuranEnc v1.0.0</p>
                        </div>
                      </>
                    ) : (
                      <>
                        <div className="flex items-center gap-2 mb-4">
                          <div className={cn("w-5 h-5 rounded-full flex items-center justify-center", activeSourceMeta?.activeBg ?? "bg-primary/20")}>
                            <div className={cn("w-2 h-2 rounded-full", activeSourceMeta?.dot ?? "bg-primary")} />
                          </div>
                          <span className="text-xs text-muted-foreground">{activeSourceMeta?.known}</span>
                        </div>
                        <p className="text-[14px] text-foreground/90 leading-[1.9] whitespace-pre-line">{tafseer.englishText}</p>
                        <p className="mt-4 text-[11px] text-amber-400/80 border-t border-border/30 pt-2">
                          AI-assisted answer. Not a fatwa. Verify with the cited sources.
                        </p>
                      </>
                    )}
                  </div>
                )}

                {/* No content fallback */}
                {tafseer && !tafseerLoading && !tafseer.arabicText && !tafseer.englishText && (
                  <div className="px-4 py-4 text-center">
                    <p className="text-xs text-muted-foreground">No tafseer content available for this verse.</p>
                  </div>
                )}
              </div>

              {/* Related Hadiths */}
              {relatedHadiths && relatedHadiths.length > 0 && (
                <div className="mt-3 rounded-xl border border-border overflow-hidden">
                  <div className="flex items-center gap-2 px-4 py-2.5 bg-muted/20 border-b border-border">
                    <p className="text-xs font-semibold text-amber-400 uppercase tracking-wide">Related Hadiths</p>
                  </div>
                  <div className="px-4 py-3 space-y-3">
                    {relatedHadiths.slice(0, 2).map((h) => (
                      <div key={h.id}>
                        <p className="text-xs text-muted-foreground leading-relaxed">"{h.translation.slice(0, 180)}…"</p>
                        <Link href={hadithHref(h.collectionId, h.hadithNumber)}>
                          <span className="text-xs text-primary hover:underline cursor-pointer">{h.collectionName} · {h.hadithNumber}</span>
                        </Link>
                      </div>
                    ))}
                  </div>
                </div>
              )}
              {/* Classical tafsir editions — published text, named authors */}
              <ClassicalTafsirPanel ayahId={ayah.id} />

              {/* Related verses from the transparent lexical signal */}
              <RelatedAyahsPanel ayahId={ayah.id} />
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

export default function SurahPage() {
  const params = useParams<{ surahId?: string; range?: string; source?: string }>();
  const [, setLocation] = useLocation();
  const wouterSearch = useWouterSearch();
  const queryAyah = new URLSearchParams(wouterSearch).get("ayah") ?? undefined;

  const legacyRef = params.surahId?.includes(":") ? parseRef(params.surahId) : null;
  const parsedId =
    legacyRef?.kind === "quran" ? legacyRef.surah : parseInt(params.surahId ?? "1", 10);
  const id = Number.isFinite(parsedId) ? parsedId : NaN;
  const validSurah = Number.isFinite(id) && id >= 1 && id <= 114;
  const fetchId = validSurah ? id : 0;

  const {
    data: surah,
    isLoading: surahLoading,
    isError: surahError,
  } = useGetSurah(fetchId);
  const { data: ayahs, isLoading: ayahsLoading } = useListAyahs(fetchId);
  const [selectedAyah, setSelectedAyah] = useState<number | null>(null);
  // Three reading modes: Arabic only, Arabic + translation, and Study, which
  // docks the selected verse's tafsir beside the text instead of opening it
  // inline under every verse.
  const [readerMode, setReaderMode] = useState<"arabic" | "translation" | "study">("translation");
  const [highlight, setHighlight] = useState<{ from: number; to: number } | null>(null);
  const [outOfRange, setOutOfRange] = useState<{ requested: number; nearest: number } | null>(null);
  const [isFullScreen, setIsFullScreen] = useState(false);
  const { play, isPlaying, current, toggle } = useAudioPlayer();
  const { settings, updateSetting } = useSettings();

  const selectedTranslation =
    TRANSLATIONS.find((translation) => translation.id === settings.translationId) ??
    TRANSLATIONS[0];
  const isAmharic = selectedTranslation?.id === "amharic-sadiq";
  const {
    data: surahTranslation,
    isLoading: translationLoading,
    isError: translationError,
    refetch: refetchTranslation,
  } = useQuery({
    queryKey: ["surah-translation", surah?.number, selectedTranslation?.id],
    queryFn: () => fetchSurahTranslation(surah!.number, "amharic_sadiq"),
    enabled: isAmharic && typeof surah?.number === "number",
    staleTime: 1000 * 60 * 60 * 12,
    retry: 1,
  });
  const translationFor = (ayahNumber: number) => {
    if (!isAmharic) return null;
    const row = surahTranslation?.translations[String(ayahNumber)];
    return row?.text ? { text: row.text, footnotes: row.footnotes || null } : null;
  };
  // The label must follow the text actually shown. When the Amharic edition
  // fails, the English translation is rendered and labelled as English.
  const translationLabelFor = (ayahNumber: number) =>
    translationFor(ayahNumber) ? "Muhammad Sadiq (QuranEnc)" : "Noor International Center";

  const target = useMemo(
    () => parseAyahRange(params.range) ?? parseAyahRange(queryAyah),
    [params.range, queryAyah],
  );
  const presetSource = TAFSEER_SOURCES.find((s) => s.id === params.source)?.id;

  // Legacy `/quran/2:255` (and `/surah/...`) links land on the canonical path.
  useEffect(() => {
    if (!params.surahId?.includes(":")) return;
    const ref = parseRef(params.surahId);
    setLocation(ref ? refToUrl(ref) : "/quran", { replace: true });
  }, [params.surahId, setLocation]);

  // Upgrade the old `?ayah=` form to the canonical path.
  useEffect(() => {
    if (!validSurah || params.range || !queryAyah) return;
    const parsed = parseAyahRange(queryAyah);
    if (parsed) setLocation(quranHref(id, parsed.from, parsed.to), { replace: true });
  }, [validSurah, id, params.range, queryAyah, setLocation]);

  const isSurahPlaying = current?.surahId === surah?.id && isPlaying;

  useEffect(() => {
    if (!surah) return;
    try {
      localStorage.setItem(
        "al-muhandis-last-quran",
        JSON.stringify({
          surahId: surah.id,
          surahName: surah.nameTransliterated,
          updatedAt: Date.now(),
        }),
      );
    } catch {
      /* storage may be unavailable */
    }
  }, [surah]);

  // Deep-link: select the target ayah, open the study panel, scroll and
  // highlight it (and every ayah in a range) for a few seconds.
  useEffect(() => {
    if (!surah || !ayahs || ayahs.length === 0 || !target) return;
    const max = ayahs[ayahs.length - 1]?.ayahNumber ?? surah.ayahCount;
    const first = ayahs.find((a) => a.ayahNumber === target.from);
    if (!first) {
      setOutOfRange({ requested: target.from, nearest: max });
      return;
    }
    setOutOfRange(null);
    setSelectedAyah(first.id);
    setHighlight({ from: target.from, to: Math.min(target.to, max) });
    if (presetSource) {
      try {
        localStorage.setItem("al-muhandis-tafseer-source", presetSource);
      } catch {
        /* storage may be unavailable */
      }
    }
    const scrollTimer = window.setTimeout(() => {
      document
        .getElementById(`ayah-${target.from}`)
        ?.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 120);
    const clearTimer = window.setTimeout(() => setHighlight(null), 4500);
    return () => {
      window.clearTimeout(scrollTimer);
      window.clearTimeout(clearTimer);
    };
  }, [surah?.id, ayahs?.length, target?.from, target?.to, presetSource]);

  const arabicFontFamily = settings.mushafFont === "scheherazade"
    ? "'Scheherazade New', serif"
    : "'Amiri Quran', serif";

  if (surahLoading || ayahsLoading) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-8 space-y-4">
        {Array.from({ length: 8 }).map((_, i) => (
          <div key={i} className="h-24 rounded-xl bg-card border border-border animate-pulse" />
        ))}
      </div>
    );
  }

  if (!validSurah || surahError || !surah) {
    const nearest = Number.isFinite(id) ? Math.min(114, Math.max(1, id)) : 1;
    return (
      <ReferenceNotFound
        requested={params.surahId ?? "the Quran"}
        detail="That surah is outside the 114 imported surahs or is not a valid number."
        nearestHref={quranHref(nearest)}
        nearestLabel={`Surah ${nearest}`}
      />
    );
  }

  if (outOfRange) {
    return (
      <ReferenceNotFound
        requested={`${surah.nameTransliterated} ${surah.number}:${outOfRange.requested}`}
        detail={`${surah.nameTransliterated} has ${surah.ayahCount} verses in the imported corpus.`}
        nearestHref={quranHref(surah.number, outOfRange.nearest)}
        nearestLabel={`${surah.nameTransliterated} ${surah.number}:${outOfRange.nearest}`}
      />
    );
  }

  const handlePlaySurah = () => {
    if (!ayahs || ayahs.length === 0) return;
    if (isSurahPlaying) {
      toggle();
      return;
    }
    const first = ayahs[0];
    play({
      surahId: surah.id,
      surahNumber: surah.number,
      surahName: surah.nameTransliterated,
      ayahNumber: first.ayahNumber,
      arabicText: first.arabicText,
      totalAyahs: surah.ayahCount,
    });
  };

  const studyAyah = ayahs?.find((ayah) => ayah.id === selectedAyah) ?? null;

  const setMode = (mode: "arabic" | "translation" | "study") => {
    setReaderMode(mode);
    if (mode === "study" && selectedAyah == null) {
      setSelectedAyah(ayahs?.[0]?.id ?? null);
    }
  };

  return (
    <div
      className={cn(
        "mx-auto px-4 py-8 pb-32 transition-[max-width] duration-200",
        readerMode === "study" ? "max-w-3xl xl:max-w-5xl xl:pr-[400px]" : "max-w-3xl",
      )}
    >
      <Link href="/quran">
        <button className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-all mb-6 group">
          <ChevronLeft className="w-4 h-4 group-hover:-translate-x-0.5 transition-transform" />
          All Surahs
        </button>
      </Link>

      <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="mb-6">
        <div className="rounded-2xl border border-border bg-card p-6 text-center relative overflow-hidden">
          <div className="absolute top-0 right-0 w-40 h-40 bg-primary/5 rounded-full -translate-y-1/3 translate-x-1/3 pointer-events-none" />
          <p
            className="text-foreground mb-1"
            style={{ fontFamily: arabicFontFamily, fontSize: "2.4rem", lineHeight: 1.8 }}
            dir="rtl"
          >
            {surah.nameArabic}
          </p>
          <h1 className="text-xl font-bold text-foreground">{surah.nameTransliterated}</h1>
          <p className="text-sm text-muted-foreground mt-1">{surah.nameEnglish}</p>
          <div className="flex items-center justify-center gap-4 mt-3 text-xs text-muted-foreground">
            <span>{surah.revelation}</span>
            <span>·</span>
            <span>{surah.ayahCount} Verses</span>
            <span>·</span>
            <span>Juz {surah.juzNumber}</span>
          </div>
          {surah.description && (
            <p className="text-xs text-muted-foreground mt-3 leading-relaxed max-w-md mx-auto">{surah.description}</p>
          )}

          {/* Action buttons */}
          <div className="flex items-center justify-center gap-2 mt-4 flex-wrap">
            <div
              role="tablist"
              aria-label="Reading mode"
              data-testid="quran-mode-switch"
              className="inline-flex items-center gap-0.5 rounded-full border border-border bg-muted/40 p-0.5"
            >
              {([
                { id: "arabic", label: "Arabic" },
                { id: "translation", label: "Translation" },
                { id: "study", label: "Study" },
              ] as const).map((mode) => (
                <button
                  key={mode.id}
                  role="tab"
                  aria-selected={readerMode === mode.id}
                  onClick={() => setMode(mode.id)}
                  className={cn(
                    "rounded-full px-3 py-1.5 text-xs font-medium transition-all",
                    readerMode === mode.id
                      ? "bg-card text-foreground shadow-sm"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {mode.label}
                </button>
              ))}
            </div>
            <button
              onClick={handlePlaySurah}
              className={cn(
                "inline-flex items-center gap-2 px-5 py-2 rounded-full text-sm font-semibold transition-all",
                isSurahPlaying
                  ? "bg-primary/20 text-primary border border-primary/30"
                  : "bg-primary text-primary-foreground hover:opacity-90"
              )}
            >
              {isSurahPlaying ? (
                <><Pause className="w-4 h-4" />Pause</>
              ) : (
                <><Volume2 className="w-4 h-4" />Play Surah</>
              )}
            </button>
            <label className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-4 py-2 text-sm font-medium text-muted-foreground transition-all hover:border-primary/30 hover:text-foreground">
              <Languages className="w-3.5 h-3.5" />
              <span className="sr-only">Translation edition</span>
              <select
                data-testid="translation-selector"
                aria-label="Translation edition"
                value={selectedTranslation?.id ?? "english-noor"}
                onChange={(event) => updateSetting("translationId", event.target.value)}
                className="cursor-pointer bg-transparent text-sm font-medium text-inherit outline-none"
              >
                {TRANSLATIONS.map((translation) => (
                  <option key={translation.id} value={translation.id} className="bg-card text-foreground">
                    {translation.language}
                  </option>
                ))}
              </select>
            </label>
            <button
              onClick={() => updateSetting("tajweedColoring", !settings.tajweedColoring)}
              className={cn(
                "inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-sm font-medium transition-all border",
                settings.tajweedColoring
                  ? "bg-emerald-500/15 text-emerald-400 border-emerald-500/30"
                  : "border-border text-muted-foreground hover:text-foreground hover:border-primary/30"
              )}
            >
              <Palette className="w-3.5 h-3.5" />
              Tajweed
            </button>
            <Link href={`/hifz/${surah.number}`}>
              <button className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-sm font-medium border border-violet-500/20 bg-violet-500/10 text-violet-400 hover:bg-violet-500/20 transition-all">
                <Target className="w-3.5 h-3.5" />
                Memorize
              </button>
            </Link>
            <button
              onClick={() => setIsFullScreen(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-sm font-medium border border-border text-muted-foreground hover:text-foreground hover:border-primary/30 transition-all"
            >
              <Maximize2 className="w-3.5 h-3.5" />
              Full Screen
            </button>
          </div>

          {isAmharic && !translationLoading && (translationError || !surahTranslation) && (
            <p className="mt-3 text-xs text-amber-400">
              The Amharic edition is unavailable right now; the English translation is shown.{" "}
              <button
                onClick={() => refetchTranslation()}
                className="font-medium underline underline-offset-2 hover:text-amber-300"
              >
                Retry
              </button>
            </p>
          )}
        </div>

        {surah.number !== 1 && surah.number !== 9 && (
          <div className="text-center py-5">
            <p
              className="text-foreground/60"
              style={{ fontFamily: arabicFontFamily, fontSize: "1.5rem", lineHeight: 2 }}
              dir="rtl"
            >
              بِسْمِ اللَّهِ الرَّحْمَنِ الرَّحِيمِ
            </p>
          </div>
        )}
      </motion.div>

      <div className="rounded-2xl border border-border bg-card overflow-hidden">
        {ayahs?.map((ayah) => (
          <AyahRow
            key={ayah.id}
            ayah={ayah}
            surahName={surah.nameTransliterated}
            surahNumber={surah.number}
            totalAyahs={surah.ayahCount}
            isSelected={readerMode !== "study" && selectedAyah === ayah.id}
            onSelect={() =>
              setSelectedAyah(
                readerMode === "study" || selectedAyah !== ayah.id ? ayah.id : null,
              )
            }
            showTranslation={readerMode !== "arabic"}
            highlighted={
              (highlight !== null &&
                ayah.ayahNumber >= highlight.from &&
                ayah.ayahNumber <= highlight.to) ||
              (readerMode === "study" && selectedAyah === ayah.id)
            }
            presetTafsirSource={
              highlight && ayah.ayahNumber === highlight.from ? presetSource : undefined
            }
            translationOverride={translationFor(ayah.ayahNumber)}
            translationLabel={translationLabelFor(ayah.ayahNumber)}
            translationPending={isAmharic && translationLoading}
          />
        ))}
        {(!ayahs || ayahs.length === 0) && (
          <div className="text-center py-12 text-muted-foreground text-sm">
            No ayahs available yet for this surah.
          </div>
        )}
      </div>

      {/* Prev/Next Surah Navigation */}
      <div className="flex items-center justify-between gap-3 mt-6">
        {surah.number > 1 ? (
          <Link href={quranHref(surah.number - 1)}>
            <button className="flex items-center gap-2 px-4 py-2.5 rounded-xl border border-border bg-card text-sm text-muted-foreground hover:text-foreground hover:border-primary/40 transition-all group">
              <ChevronLeft className="w-4 h-4 group-hover:-translate-x-0.5 transition-transform" />
              <span>Previous Surah</span>
            </button>
          </Link>
        ) : <div />}
        {surah.number < 114 ? (
          <Link href={quranHref(surah.number + 1)}>
            <button className="flex items-center gap-2 px-4 py-2.5 rounded-xl border border-border bg-card text-sm text-muted-foreground hover:text-foreground hover:border-primary/40 transition-all group">
              <span>Next Surah</span>
              <ChevronRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
            </button>
          </Link>
        ) : <div />}
      </div>

      {/* Full-screen Quran Reading Overlay */}
      <AnimatePresence>
        {isFullScreen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-background overflow-y-auto"
          >
            {/* Toolbar */}
            <div className="sticky top-0 z-10 flex items-center justify-between px-6 py-3 bg-background/95 backdrop-blur border-b border-border">
              <div>
                <p className="font-bold text-foreground">{surah.nameTransliterated}</p>
                <p className="text-xs text-muted-foreground">{surah.nameEnglish} · {surah.ayahCount} Verses</p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => updateSetting("tajweedColoring", !settings.tajweedColoring)}
                  className={cn(
                    "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all border",
                    settings.tajweedColoring
                      ? "bg-emerald-500/15 text-emerald-400 border-emerald-500/30"
                      : "border-border text-muted-foreground hover:text-foreground"
                  )}
                >
                  <Palette className="w-3.5 h-3.5" />
                  Tajweed
                </button>
                <button
                  onClick={() => setIsFullScreen(false)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-border text-muted-foreground hover:text-foreground transition-all"
                >
                  <Minimize2 className="w-3.5 h-3.5" />
                  Exit
                </button>
              </div>
            </div>

            {/* Bismillah */}
            {surah.number !== 1 && surah.number !== 9 && (
              <div className="text-center py-6">
                <p
                  className="text-foreground/70"
                  style={{ fontFamily: arabicFontFamily, fontSize: "1.8rem", lineHeight: 2 }}
                  dir="rtl"
                >
                  بِسْمِ اللَّهِ الرَّحْمَنِ الرَّحِيمِ
                </p>
              </div>
            )}

            {/* Ayahs in full-screen */}
            <div className="max-w-3xl mx-auto px-6 pb-24 space-y-0">
              {ayahs?.map((ayah, idx) => (
                <div
                  key={ayah.id}
                  className={cn(
                    "py-5 border-b border-border/30 last:border-0 transition-colors",
                    idx % 2 === 0 ? "" : "bg-muted/10 rounded-xl px-4"
                  )}
                >
                  <div className="flex items-start gap-3 justify-end mb-3">
                    <p
                      className="text-right leading-loose text-foreground flex-1"
                      dir="rtl"
                      style={{ fontFamily: arabicFontFamily, fontSize: `${settings.arabicFontSize + 4}px`, lineHeight: 2.4 }}
                      dangerouslySetInnerHTML={{
                        __html: settings.tajweedColoring ? applyTajweed(ayah.arabicText) : ayah.arabicText,
                      }}
                    />
                    <span className="shrink-0 w-8 h-8 rounded-full border border-primary/20 flex items-center justify-center text-xs text-primary font-semibold mt-2">
                      {ayah.ayahNumber}
                    </span>
                  </div>
                  <TranslationWithFootnotes
                    text={translationFor(ayah.ayahNumber)?.text ?? ayah.translation}
                    footnotes={translationFor(ayah.ayahNumber)?.footnotes ?? ayah.footnotes}
                    className="text-foreground/85"
                    style={{ fontSize: `${settings.translationFontSize}px` }}
                  />
                </div>
              ))}
            </div>

            {/* Full-screen Prev/Next */}
            <div className="fixed bottom-6 left-1/2 -translate-x-1/2 flex items-center gap-3 z-10">
              {surah.number > 1 && (
                <Link href={quranHref(surah.number - 1)}>
                  <button onClick={() => setIsFullScreen(false)} className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-card border border-border text-sm text-muted-foreground hover:text-foreground shadow-lg transition-all">
                    <ChevronLeft className="w-4 h-4" />
                    Prev
                  </button>
                </Link>
              )}
              <button
                onClick={() => setIsFullScreen(false)}
                className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-primary text-primary-foreground text-sm font-medium shadow-lg hover:opacity-90 transition-all"
              >
                <Minimize2 className="w-4 h-4" />
                Exit Full Screen
              </button>
              {surah.number < 114 && (
                <Link href={quranHref(surah.number + 1)}>
                  <button onClick={() => setIsFullScreen(false)} className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-card border border-border text-sm text-muted-foreground hover:text-foreground shadow-lg transition-all">
                    Next
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </Link>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Study mode — docked tafsir panel (bottom sheet below xl). */}
      <AnimatePresence>
        {readerMode === "study" && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-40 bg-black/30 backdrop-blur-[2px] xl:hidden"
              onClick={() => setReaderMode("translation")}
            />
            <motion.aside
              role="complementary"
              aria-label="Study panel"
              data-testid="study-panel"
              initial={{ x: 40, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              exit={{ x: 40, opacity: 0 }}
              transition={{ duration: 0.2, ease: "easeOut" }}
              className="fixed bottom-14 left-0 right-0 z-50 max-h-[72vh] overflow-y-auto rounded-t-2xl border-t border-border bg-background p-4 pb-24 shadow-2xl premium-scroll xl:bottom-0 xl:left-auto xl:right-0 xl:top-[57px] xl:max-h-none xl:w-[380px] xl:rounded-none xl:border-l xl:border-t-0 xl:p-5"
            >
              <div className="mb-3 flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-eyebrow">Study panel</p>
                  <p className="text-title truncate">
                    {studyAyah
                      ? `${surah.nameTransliterated} ${surah.number}:${studyAyah.ayahNumber}`
                      : "Select a verse"}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setReaderMode("translation")}
                  aria-label="Close study panel"
                  className="focus-ring rounded-lg p-1.5 text-muted-foreground transition-colors hover:bg-accent/30 hover:text-foreground"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {studyAyah ? (
                <div className="space-y-4">
                  <p
                    dir="rtl"
                    className="text-right text-foreground"
                    style={{
                      fontFamily: arabicFontFamily,
                      fontSize: `${settings.arabicFontSize}px`,
                      lineHeight: 2.1,
                    }}
                  >
                    {studyAyah.arabicText}
                  </p>
                  <TranslationWithFootnotes
                    text={translationFor(studyAyah.ayahNumber)?.text ?? studyAyah.translation}
                    footnotes={translationFor(studyAyah.ayahNumber)?.footnotes ?? studyAyah.footnotes}
                    className="text-foreground/85"
                    style={{ fontSize: `${settings.translationFontSize}px` }}
                  />
                  <ClassicalTafsirPanel ayahId={studyAyah.id} />
                  <RelatedAyahsPanel ayahId={studyAyah.id} />
                </div>
              ) : (
                <p className="text-body-muted">
                  Choose a verse in the text to read its published tafsir here. The panel
                  never invents a commentary; every edition is named.
                </p>
              )}
            </motion.aside>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}
