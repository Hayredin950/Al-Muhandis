import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useSearch as useWouterSearch } from "wouter";
import { useQuery } from "@tanstack/react-query";
import {
  Search,
  Mic,
  MicOff,
  Image as ImageIcon,
  X,
  CornerDownLeft,
  BookOpen,
  ScrollText,
  Users,
  Hash,
  Loader2,
} from "lucide-react";
import {
  useListSurahs,
  useSearch,
  getSearchQueryKey,
} from "@workspace/api-client-react";
import { fetchNarrators } from "@/lib/narrators";
import {
  parseRef,
  refToUrl,
  describeRef,
  quranHref,
  hadithHref,
  narratorHref,
  searchHref,
} from "@/lib/refs";
import { cn } from "@/lib/utils";

type Scope = "all" | "quran" | "hadith" | "narrators";

const SCOPE_LABELS: Record<Scope, string> = {
  all: "All",
  quran: "Quran",
  hadith: "Hadith",
  narrators: "Narrators",
};

interface SearchAyahHit {
  id: number;
  surahId: number;
  surahName: string;
  ayahNumber: number;
  translation: string;
  snippet?: string;
}

interface SearchHadithHit {
  id: number;
  collectionId: string;
  collectionName: string;
  hadithNumber: string;
  translation: string;
  snippet?: string;
  grade?: string;
}

interface SearchPayload {
  ayahs?: SearchAyahHit[];
  hadiths?: SearchHadithHit[];
  total?: number;
}

interface Item {
  key: string;
  label: string;
  sublabel?: string;
  href: string;
  kind: "jump" | "ayah" | "hadith" | "narrator";
}

function defaultScope(location: string): Scope {
  if (location.startsWith("/quran") || location.startsWith("/mushaf")) return "quran";
  if (location.startsWith("/hadith") || location.startsWith("/hadeethenc")) return "hadith";
  if (location.startsWith("/narrators")) return "narrators";
  return "all";
}

function scopeOrder(): Scope[] {
  return ["all", "quran", "hadith", "narrators"];
}

export function GlobalSearch({
  mobile = false,
  onClose,
}: {
  mobile?: boolean;
  onClose?: () => void;
}) {
  const [location, navigate] = useLocation();
  const search = useWouterSearch();
  const [query, setQuery] = useState("");
  const [debounced, setDebounced] = useState("");
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const [scopeOverride, setScopeOverride] = useState<Scope | null>(null);
  const [isListening, setIsListening] = useState(false);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [imageNotice, setImageNotice] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const recognitionRef = useRef<SpeechRecognition | null>(null);

  const pageScope = defaultScope(location);
  const scope = scopeOverride ?? pageScope;

  useEffect(() => {
    setOpen(false);
    // On the search page the header box mirrors the URL, so the reader always
    // sees the query and scope the results were produced from.
    if (location.startsWith("/search")) {
      const params = new URLSearchParams(search);
      const q = params.get("q") ?? "";
      setQuery(q);
      setDebounced(q);
      const next = params.get("scope");
      setScopeOverride(
        next === "quran" || next === "hadith" || next === "narrators" ? next : null,
      );
      return;
    }
    setScopeOverride(null);
  }, [location, search]);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(query.trim()), 280);
    return () => window.clearTimeout(timer);
  }, [query]);

  // One mounted omnibar listens for the shortcut. The mobile overlay is only
  // mounted while open, so it never double-handles the key.
  useEffect(() => {
    if (mobile) return;
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const typing =
        target?.tagName === "INPUT" ||
        target?.tagName === "TEXTAREA" ||
        target?.isContentEditable;
      if (event.key === "/" && !typing) {
        event.preventDefault();
        inputRef.current?.focus();
      } else if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        inputRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [mobile]);

  useEffect(() => {
    if (mobile) inputRef.current?.focus();
  }, [mobile]);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: MouseEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onPointerDown);
    return () => document.removeEventListener("mousedown", onPointerDown);
  }, [open]);

  const apiType = scope === "quran" ? "quran" : scope === "hadith" ? "hadith" : "all";

  const { data: surahData } = useListSurahs();
  const { data: searchData, isFetching } = useSearch(
    { q: debounced, type: apiType },
    {
      query: {
        enabled: debounced.length >= 2 && scope !== "narrators",
        queryKey: getSearchQueryKey({ q: debounced, type: apiType }),
      },
    },
  );
  const { data: narratorData } = useQuery({
    queryKey: ["global-narrators", debounced],
    queryFn: () => fetchNarrators({ q: debounced }),
    enabled: debounced.length >= 2,
    staleTime: 60_000,
    retry: 1,
  });

  const payload = (searchData as unknown as SearchPayload | undefined) ?? undefined;
  const surahs = surahData ?? [];

  const jumpItems = useMemo<Item[]>(() => {
    const q = query.trim();
    if (q.length < 1) return [];
    const items: Item[] = [];
    const ref = parseRef(q);
    if (ref) {
      items.push({
        key: `ref:${refToUrl(ref)}`,
        label: describeRef(ref),
        sublabel: "Jump to reference",
        href: refToUrl(ref),
        kind: "jump",
      });
    }
    const lower = q.toLowerCase();
    for (const surah of surahs) {
      if (items.length >= 7) break;
      const matches =
        String(surah.number) === q ||
        surah.nameTransliterated.toLowerCase().includes(lower) ||
        surah.nameEnglish.toLowerCase().includes(lower);
      if (matches) {
        items.push({
          key: `surah:${surah.number}`,
          label: `${surah.number}. ${surah.nameTransliterated}`,
          sublabel: `${surah.nameEnglish} · ${surah.ayahCount} verses`,
          href: quranHref(surah.number),
          kind: "jump",
        });
      }
    }
    for (const narrator of narratorData?.narrators ?? []) {
      if (items.length >= 8) break;
      items.push({
        key: `narrator:${narrator.id}`,
        label: narrator.name,
        sublabel: `${narrator.generation}${narrator.diedAH ? ` · d. ${narrator.diedAH} AH` : ""}`,
        href: narratorHref(narrator.id),
        kind: "narrator",
      });
    }
    const seen = new Set<string>();
    return items.filter((item) => {
      if (seen.has(item.href)) return false;
      seen.add(item.href);
      return true;
    });
  }, [query, surahs, narratorData]);

  const ayahHits = (scope === "narrators" ? [] : payload?.ayahs ?? []).slice(0, 3);
  const hadithHits = (scope === "narrators" ? [] : payload?.hadiths ?? []).slice(0, 3);

  const resultItems = useMemo<Item[]>(() => {
    const items: Item[] = [];
    for (const ayah of ayahHits) {
      items.push({
        key: `ayah:${ayah.id}`,
        label: `${ayah.surahName} ${ayah.surahId}:${ayah.ayahNumber}`,
        sublabel: (ayah.snippet ?? ayah.translation).slice(0, 120),
        href: quranHref(ayah.surahId, ayah.ayahNumber),
        kind: "ayah",
      });
    }
    for (const hadith of hadithHits) {
      items.push({
        key: `hadith:${hadith.id}`,
        label: `${hadith.collectionName} #${hadith.hadithNumber}`,
        sublabel: (hadith.snippet ?? hadith.translation).slice(0, 120),
        href: hadithHref(hadith.collectionId, hadith.hadithNumber),
        kind: "hadith",
      });
    }
    return items;
  }, [ayahHits, hadithHits]);

  const allItems = useMemo(() => [...jumpItems, ...resultItems], [jumpItems, resultItems]);

  useEffect(() => {
    setActiveIndex(0);
  }, [debounced, scope]);

  const close = useCallback(() => {
    setOpen(false);
    onClose?.();
  }, [onClose]);

  const go = useCallback(
    (item?: Item) => {
      if (item) {
        navigate(item.href);
      } else if (query.trim().length >= 2) {
        navigate(searchHref(query, scope));
      } else {
        return;
      }
      setOpen(false);
      onClose?.();
    },
    [navigate, onClose, query, scope],
  );

  const onKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Escape") {
      setOpen(false);
      onClose?.();
      inputRef.current?.blur();
      return;
    }
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setOpen(true);
      setActiveIndex((index) => Math.min(index + 1, Math.max(allItems.length - 1, 0)));
      return;
    }
    if (event.key === "ArrowUp") {
      event.preventDefault();
      setActiveIndex((index) => Math.max(index - 1, 0));
      return;
    }
    if (event.key === "Enter") {
      event.preventDefault();
      go(allItems[activeIndex]);
    }
  };

  const cycleScope = () => {
    const order = scopeOrder();
    const next = order[(order.indexOf(scope) + 1) % order.length];
    setScopeOverride(next);
  };

  const startVoice = () => {
    setVoiceError(null);
    const Recognition =
      window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!Recognition) {
      setVoiceError("Voice search is not supported in this browser.");
      return;
    }
    const recognition = new Recognition();
    recognition.lang = "en-US";
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;
    recognitionRef.current = recognition;
    setIsListening(true);
    recognition.onresult = (event: SpeechRecognitionEvent) => {
      const transcript = event.results[0]?.[0]?.transcript ?? "";
      if (transcript.trim()) {
        setQuery(transcript.trim());
        setOpen(true);
      }
      setIsListening(false);
    };
    recognition.onerror = () => {
      setVoiceError("Could not capture voice. Try again.");
      setIsListening(false);
    };
    recognition.onend = () => setIsListening(false);
    recognition.start();
  };

  const stopVoice = () => {
    recognitionRef.current?.stop();
    setIsListening(false);
  };

  const onImage = (file: File | undefined) => {
    if (!file) return;
    setImageNotice("Image search is not available yet. It is tracked as Blocked in docs/STATUS.md.");
    if (fileRef.current) fileRef.current.value = "";
  };

  const showDropdown = open && (query.trim().length > 0 || mobile);

  return (
    <div
      ref={containerRef}
      className={cn("relative w-full", mobile && "flex h-full flex-col")}
      data-testid="global-search"
      data-scope={scope}
    >
      <div className={cn("flex items-center gap-2", mobile && "px-3 pt-3")}>
        <div
          className={cn(
            "relative flex flex-1 items-center gap-1.5 rounded-xl border border-border bg-card px-2.5",
            "focus-within:border-primary/50 focus-within:ring-1 focus-within:ring-primary/30",
          )}
        >
          <Search className="h-4 w-4 shrink-0 text-muted-foreground" />
          <button
            type="button"
            onClick={cycleScope}
            title="Change search scope"
            data-testid="search-scope"
            className="shrink-0 rounded-md bg-muted/60 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            {SCOPE_LABELS[scope]}
          </button>
          <input
            ref={inputRef}
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setOpen(true);
            }}
            onFocus={() => setOpen(true)}
            onKeyDown={onKeyDown}
            placeholder={
              scope === "quran"
                ? "Search this Quran page — try 2:255"
                : scope === "hadith"
                  ? "Search this hadith page — try Bukhari 1"
                  : scope === "narrators"
                    ? "Search narrators"
                    : "Search or jump — 2:255, Bukhari 1, a narrator…"
            }
            aria-label="Search Quran, hadith and narrators"
            data-testid="global-search-input"
            className="min-w-0 flex-1 bg-transparent py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none"
          />
          {isFetching && <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-muted-foreground" />}
          <button
            type="button"
            onClick={isListening ? stopVoice : startVoice}
            title={isListening ? "Stop listening" : "Search by voice"}
            className={cn(
              "shrink-0 rounded-md p-1 transition-colors",
              isListening ? "text-red-400" : "text-muted-foreground hover:text-foreground",
            )}
          >
            {isListening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
          </button>
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            title="Search by image"
            className="shrink-0 rounded-md p-1 text-muted-foreground transition-colors hover:text-foreground"
          >
            <ImageIcon className="h-4 w-4" />
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(event) => onImage(event.target.files?.[0])}
          />
          {mobile && (
            <button
              type="button"
              onClick={close}
              title="Close search"
              className="shrink-0 rounded-md p-1 text-muted-foreground hover:text-foreground"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
        {!mobile && (
          <button
            type="button"
            onClick={() => setScopeOverride(scope === "all" ? pageScope : "all")}
            className="hidden shrink-0 rounded-lg border border-border px-2.5 py-1.5 text-[11px] font-medium text-muted-foreground hover:border-primary/40 hover:text-foreground lg:block"
            title={scope === "all" ? "Use this page's scope" : "Search across everything"}
          >
            {scope === "all" ? "Use page scope" : "Search everything"}
          </button>
        )}
      </div>

      {(voiceError || imageNotice) && (
        <p className="px-3 pt-1 text-[10px] text-amber-500">
          {voiceError ?? imageNotice}
        </p>
      )}

      {showDropdown && (
        <div
          className={cn(
            "z-50 overflow-hidden rounded-xl border border-border bg-popover shadow-xl",
            mobile
              ? "mx-3 mt-2 flex-1 overflow-y-auto"
              : "absolute left-0 right-0 top-full mt-2 max-h-[70vh] overflow-y-auto",
          )}
        >
          {jumpItems.length > 0 && (
            <div className="border-b border-border py-1">
              <p className="px-3 py-1 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                Jump to
              </p>
              {jumpItems.map((item, index) => (
                <button
                  key={item.key}
                  type="button"
                  onMouseEnter={() => setActiveIndex(index)}
                  onClick={() => go(item)}
                  className={cn(
                    "flex w-full items-center gap-3 px-3 py-2 text-left transition-colors",
                    activeIndex === index ? "bg-accent" : "hover:bg-accent/60",
                  )}
                >
                  {item.kind === "narrator" ? (
                    <Users className="h-3.5 w-3.5 shrink-0 text-teal-500" />
                  ) : item.kind === "jump" && item.key.startsWith("ref:") ? (
                    <Hash className="h-3.5 w-3.5 shrink-0 text-primary" />
                  ) : (
                    <BookOpen className="h-3.5 w-3.5 shrink-0 text-emerald-500" />
                  )}
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-xs font-medium text-foreground">{item.label}</span>
                    {item.sublabel && (
                      <span className="block truncate text-[10px] text-muted-foreground">{item.sublabel}</span>
                    )}
                  </span>
                  <CornerDownLeft className="h-3 w-3 shrink-0 text-muted-foreground/50" />
                </button>
              ))}
            </div>
          )}

          {resultItems.length > 0 && (
            <div className="py-1">
              <p className="px-3 py-1 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                Top matches
              </p>
              {resultItems.map((item, index) => {
                const globalIndex = jumpItems.length + index;
                return (
                  <button
                    key={item.key}
                    type="button"
                    onMouseEnter={() => setActiveIndex(globalIndex)}
                    onClick={() => go(item)}
                    className={cn(
                      "flex w-full items-start gap-3 px-3 py-2 text-left transition-colors",
                      activeIndex === globalIndex ? "bg-accent" : "hover:bg-accent/60",
                    )}
                  >
                    {item.kind === "ayah" ? (
                      <BookOpen className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-500" />
                    ) : (
                      <ScrollText className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-500" />
                    )}
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-xs font-medium text-foreground">{item.label}</span>
                      {item.sublabel && (
                        <span className="line-clamp-2 text-[10px] leading-relaxed text-muted-foreground">
                          {item.sublabel}
                        </span>
                      )}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {debounced.length >= 2 &&
            !isFetching &&
            jumpItems.length === 0 &&
            resultItems.length === 0 && (
              <div className="px-3 py-4 text-center">
                <p className="text-xs font-medium text-foreground">No quick match</p>
                <p className="mt-0.5 text-[11px] text-muted-foreground">
                  Press Enter to search everything for “{debounced}”.
                </p>
              </div>
            )}

          <button
            type="button"
            onClick={() => go()}
            className="flex w-full items-center justify-between border-t border-border bg-muted/30 px-3 py-2 text-left text-[11px] text-muted-foreground hover:bg-muted/50"
          >
            <span>
              Search {SCOPE_LABELS[scope].toLowerCase()} for “{query.trim() || "…"}”
            </span>
            <span className="flex items-center gap-1 font-mono text-[10px]">
              Enter <CornerDownLeft className="h-3 w-3" />
            </span>
          </button>
        </div>
      )}
    </div>
  );
}
