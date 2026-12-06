import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Link, useLocation } from "wouter";
import {
  BookOpen, ScrollText, Search, Moon, Tag, Flame, CalendarDays, Zap,
  BookMarked, Sparkles, ArrowRight, Clock,
} from "lucide-react";
import { useGetQuranSummary, useGetDailyAyah, useGetHadithSummary } from "@workspace/api-client-react";
import { useSettings } from "@/hooks/use-settings";
import { useQuery } from "@tanstack/react-query";
import { loadTracker, getKhatmahPercentage, type ReadingTracker } from "@/lib/reading-tracker";
import { PrayerTimesWidget } from "@/components/prayer-times-widget";
import { isConsensusCollection } from "@/components/grade-badge";
import { quranHref, hadithHref, collectionHref } from "@/lib/refs";

const BASE_URL = import.meta.env.BASE_URL.replace(/\/$/, "");

interface DailyHadith {
  id: string;
  hadithNumber: string;
  arabicText: string;
  translation: string;
  narrator: string;
  grade: string;
  collectionId: string;
  collectionName: string;
}

interface StatusContent {
  surahs: number;
  ayahs: number;
  hadiths: number;
  hadithCollections: number;
  narrators: number;
}

interface LastQuran {
  surahId: number;
  surahName: string;
}

interface RecentHadith {
  collectionId: string;
  hadithNumber: string;
  collectionName: string;
  translation: string;
}

function readJson<T>(key: string, fallback: T): T {
  try {
    return JSON.parse(localStorage.getItem(key) ?? "") as T;
  } catch {
    return fallback;
  }
}

export default function Home() {
  const [, navigate] = useLocation();
  const { data: quranSummary } = useGetQuranSummary();
  const { data: dailyAyah } = useGetDailyAyah();
  const { data: hadithSummary } = useGetHadithSummary();
  const { settings } = useSettings();
  const { data: status } = useQuery<{ content: StatusContent | null }>({
    queryKey: ["public-status"],
    queryFn: () =>
      fetch(`${BASE_URL}/api/status`).then((r) => {
        if (!r.ok) throw new Error("status failed");
        return r.json();
      }),
    staleTime: 5 * 60 * 1000,
  });
  const { data: dailyHadith } = useQuery<DailyHadith>({
    queryKey: ["hadith", "daily"],
    queryFn: () => fetch(`${BASE_URL}/api/hadith/daily`).then((r) => r.json()),
    staleTime: 1000 * 60 * 60,
  });

  const [tracker, setTracker] = useState<ReadingTracker | null>(null);
  const [search, setSearch] = useState("");
  const [lastQuran, setLastQuran] = useState<LastQuran | null>(null);
  const [recentHadiths, setRecentHadiths] = useState<RecentHadith[]>([]);

  useEffect(() => {
    setTracker(loadTracker());
    setLastQuran(readJson<LastQuran | null>("al-muhandis-last-quran", null));
    setRecentHadiths(readJson<RecentHadith[]>("recently-viewed-hadiths", []).slice(0, 5));
  }, []);

  const content = status?.content;
  // One source of truth: /api/status for raw table totals, /api/hadith/summary
  // for grade-aware counts. The Hadith page reads the same two endpoints.
  const stats = [
    { label: "Surahs", value: (content?.surahs ?? quranSummary?.totalSurahs ?? 114).toLocaleString() },
    { label: "Ayahs", value: (content?.ayahs ?? quranSummary?.totalAyahs ?? 6236).toLocaleString() },
    { label: "Hadiths", value: (content?.hadiths ?? hadithSummary?.totalHadiths ?? 0).toLocaleString() },
    { label: "Collections", value: (content?.hadithCollections ?? hadithSummary?.totalCollections ?? 0).toLocaleString() },
  ];

  const arabicFontFamily = settings.mushafFont === "scheherazade"
    ? "'Scheherazade New', serif"
    : "'Amiri Quran', serif";

  const khatmahPct = tracker ? getKhatmahPercentage(tracker) : 0;
  const grades = hadithSummary?.gradeBreakdown;

  const submitSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = search.trim();
    if (q.length >= 2) navigate(`/search?q=${encodeURIComponent(q)}`);
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 space-y-8 pb-32">
      {/* Hero + omnibar */}
      <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}>
        <div className="relative overflow-hidden rounded-2xl border border-primary/20 bg-[#0B1220]">
          <img
            src="/brand/arch-banner.jpg"
            alt=""
            aria-hidden="true"
            className="absolute inset-0 h-full w-full object-cover object-right"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#0B1220] via-[#0B1220]/90 to-[#0B1220]/15" />
          <div className="relative max-w-xl p-6 sm:p-8">
            <div className="flex items-center gap-2 text-xs text-[#C9BFA8] sm:text-sm">
              <Moon className="h-3.5 w-3.5 text-[#F6C453]" />
              <span>In the Name of Allah, the Most Gracious, the Most Merciful</span>
            </div>
            <h1 className="mt-4 text-3xl font-bold tracking-tight text-[#F5F1E8] sm:text-4xl">
              Al-Muhandis
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-[#C9BFA8] sm:text-base">
              Quran and hadith study, with sources you can open. Read the Arabic,
              compare translations, and follow every citation.
            </p>

            <form onSubmit={submitSearch} className="mt-5 flex gap-2">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#0B1220]/60" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search or ask — try 2:255 or Bukhari 1"
                  aria-label="Search or ask"
                  className="w-full rounded-lg bg-[#F5F1E8] py-2.5 pl-9 pr-3 text-sm text-[#0B1220] placeholder:text-[#0B1220]/50 focus:outline-none focus:ring-2 focus:ring-[#F6C453]"
                />
              </div>
              <button
                type="submit"
                className="rounded-lg bg-[#F6C453] px-4 py-2 text-sm font-semibold text-[#0B1220] transition-colors hover:bg-[#ffd777]"
              >
                Search
              </button>
            </form>

            <div className="mt-3 flex flex-wrap items-center gap-2">
              <Link href="/quran">
                <span className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-[#F6C453]/40 px-4 py-2 text-sm font-semibold text-[#F5F1E8] transition-colors hover:bg-white/10">
                  <BookOpen className="h-4 w-4 text-[#F6C453]" /> Read the Quran
                </span>
              </Link>
              <Link href="/ask-scholar">
                <span className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-[#F6C453]/40 px-4 py-2 text-sm font-semibold text-[#F5F1E8] transition-colors hover:bg-white/10">
                  <Sparkles className="h-4 w-4 text-[#F6C453]" /> Ask Scholar
                </span>
              </Link>
            </div>
          </div>
        </div>
      </motion.div>

      {/* Continue reading — Quran position + recent hadith */}
      <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05, duration: 0.5 }}>
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">Continue Reading</h2>
          <Link href="/bookmarks">
            <span className="text-xs text-primary hover:underline cursor-pointer">All bookmarks</span>
          </Link>
        </div>
        <div className="grid sm:grid-cols-2 gap-3">
          <Link href={lastQuran ? quranHref(lastQuran.surahId) : "/quran"}>
            <div className="p-4 rounded-xl border border-emerald-500/25 bg-emerald-500/5 hover:border-emerald-500/45 transition-all cursor-pointer h-full">
              <div className="flex items-center gap-2 text-xs font-medium text-emerald-500 mb-2">
                <BookOpen className="w-3.5 h-3.5" /> Quran
              </div>
              <p className="text-sm font-semibold text-foreground">
                {lastQuran ? lastQuran.surahName : "Start with Al-Fatihah"}
              </p>
              <p className="text-xs text-muted-foreground mt-1">
                {lastQuran ? "Pick up where you left off" : "Open the reader"}
              </p>
            </div>
          </Link>
          {recentHadiths[0] ? (
            <Link href={hadithHref(recentHadiths[0].collectionId, recentHadiths[0].hadithNumber)}>
              <div className="p-4 rounded-xl border border-amber-500/25 bg-amber-500/5 hover:border-amber-500/45 transition-all cursor-pointer h-full">
                <div className="flex items-center gap-2 text-xs font-medium text-amber-500 mb-2">
                  <ScrollText className="w-3.5 h-3.5" /> Hadith
                </div>
                <p className="text-sm font-semibold text-foreground">
                  {recentHadiths[0].collectionName} #{recentHadiths[0].hadithNumber}
                </p>
                <p className="text-xs text-muted-foreground mt-1 line-clamp-2">{recentHadiths[0].translation}</p>
              </div>
            </Link>
          ) : (
            <Link href="/hadith">
              <div className="p-4 rounded-xl border border-amber-500/25 bg-amber-500/5 hover:border-amber-500/45 transition-all cursor-pointer h-full">
                <div className="flex items-center gap-2 text-xs font-medium text-amber-500 mb-2">
                  <ScrollText className="w-3.5 h-3.5" /> Hadith
                </div>
                <p className="text-sm font-semibold text-foreground">Open the Hadith library</p>
                <p className="text-xs text-muted-foreground mt-1">Browse the nine imported collections</p>
              </div>
            </Link>
          )}
        </div>
        {recentHadiths.length > 1 && (
          <div className="flex gap-3 overflow-x-auto pb-2 mt-3 no-scrollbar">
            {recentHadiths.slice(1).map((h) => (
              <Link key={`${h.collectionId}-${h.hadithNumber}`} href={hadithHref(h.collectionId, h.hadithNumber)}>
                <div className="flex-shrink-0 w-60 p-3 rounded-xl border border-border bg-card hover:border-primary/40 hover:bg-accent/10 transition-all cursor-pointer">
                  <p className="text-xs font-medium text-primary mb-1">{h.collectionName} #{h.hadithNumber}</p>
                  <p className="text-xs text-muted-foreground leading-relaxed line-clamp-2">{h.translation}</p>
                </div>
              </Link>
            ))}
          </div>
        )}
      </motion.div>

      {/* Today: ayah, hadith, next prayer */}
      <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.08, duration: 0.5 }}>
        <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-3">Today</h2>
        <div className="grid lg:grid-cols-3 gap-3">
          {dailyAyah && (
            <div className="lg:col-span-2 rounded-2xl border border-border bg-card p-6 relative overflow-hidden">
              <div className="flex items-center gap-2 text-xs font-medium text-primary mb-4 uppercase tracking-wide">
                <TrendingIcon /> Daily Ayah
              </div>
              <p
                className="text-right leading-loose mb-4 text-foreground"
                dir="rtl"
                style={{ fontFamily: arabicFontFamily, fontSize: `${settings.arabicFontSize}px`, lineHeight: 2.2 }}
              >
                {dailyAyah.arabicText}
              </p>
              <p className="text-foreground/80 leading-relaxed" style={{ fontSize: `${settings.translationFontSize}px` }}>
                “{dailyAyah.translation}”
              </p>
              <div className="flex items-center justify-between mt-4">
                <span className="text-xs text-muted-foreground">{dailyAyah.surahName} · Verse {dailyAyah.ayahNumber}</span>
                <Link href={quranHref(dailyAyah.surahId, dailyAyah.ayahNumber)}>
                  <span className="text-xs text-primary hover:underline cursor-pointer">Read in context →</span>
                </Link>
              </div>
            </div>
          )}
          <div className="rounded-2xl border border-border bg-card p-4">
            <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground mb-3 uppercase tracking-wide">
              <Clock className="w-3.5 h-3.5" /> Next Prayer
            </div>
            <PrayerTimesWidget />
          </div>
        </div>

        {dailyHadith && dailyHadith.translation && (
          <div className="mt-3 rounded-2xl border border-border bg-card p-6 relative overflow-hidden">
            <div className="flex items-center gap-2 text-xs font-medium text-amber-500 mb-4 uppercase tracking-wide">
              <ScrollText className="w-3.5 h-3.5" /> Daily Hadith
            </div>
            {dailyHadith.arabicText && (
              <p
                className="text-right leading-loose mb-4 text-foreground/90"
                dir="rtl"
                style={{ fontFamily: arabicFontFamily, fontSize: `${Math.min(settings.arabicFontSize, 24)}px`, lineHeight: 2.2 }}
              >
                {dailyHadith.arabicText.slice(0, 360)}{dailyHadith.arabicText.length > 360 ? "…" : ""}
              </p>
            )}
            <p className="text-foreground/80 leading-relaxed" style={{ fontSize: `${settings.translationFontSize}px` }}>
              “{dailyHadith.translation}”
            </p>
            <div className="flex items-center justify-between mt-4">
              <span className="text-xs text-muted-foreground">
                {dailyHadith.narrator ? `Narrated by ${dailyHadith.narrator}` : dailyHadith.collectionName}
              </span>
              <Link href={hadithHref(dailyHadith.collectionId, dailyHadith.hadithNumber)}>
                <span className="text-xs text-amber-500 hover:underline cursor-pointer">Read full hadith →</span>
              </Link>
            </div>
          </div>
        )}
      </motion.div>

      {/* Practice teaser (does not repeat the sidebar) */}
      <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.12, duration: 0.5 }}>
        <div className="grid sm:grid-cols-3 gap-3">
          {[
            { href: "/hadith/flashcards", title: "Practice flashcards", desc: "Review 20 narrations and track your score", icon: BookMarked, tone: "text-amber-500 bg-amber-500/10 border-amber-500/20" },
            { href: "/hifz", title: "Memorise a page", desc: "Guided hifz with peeking and progress", icon: Tag, tone: "text-violet-500 bg-violet-500/10 border-violet-500/20" },
            { href: "/khatmah", title: "Continue your khatmah", desc: "A structured schedule to finish the Quran", icon: CalendarDays, tone: "text-rose-500 bg-rose-500/10 border-rose-500/20" },
          ].map(({ href, title, desc, icon: Icon, tone }) => (
            <Link key={href} href={href}>
              <div className={`flex items-center gap-3 p-4 rounded-xl border ${tone} hover:opacity-90 transition-all cursor-pointer h-full`}>
                <div className="w-9 h-9 rounded-xl bg-background/40 flex items-center justify-center shrink-0">
                  <Icon className="w-4 h-4" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-foreground">{title}</p>
                  <p className="text-xs text-muted-foreground mt-0.5">{desc}</p>
                </div>
              </div>
            </Link>
          ))}
        </div>
      </motion.div>

      {/* One source of truth: the same totals the Hadith page shows */}
      <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.16, duration: 0.5 }}>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {stats.map((stat) => (
            <div key={stat.label} className="rounded-xl border border-border bg-card px-4 py-4">
              <p className="text-2xl font-bold text-foreground tabular-nums">{stat.value}</p>
              <p className="text-sm font-medium text-foreground mt-0.5">{stat.label}</p>
            </div>
          ))}
        </div>
        <p className="text-[11px] text-muted-foreground mt-2 text-center">
          Totals read from <code>/api/status</code> and <code>/api/hadith/summary</code>, the same
          endpoints the Hadith page uses.
        </p>
      </motion.div>

      {/* Hadith grade overview */}
      {grades && (
        <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2, duration: 0.5 }}>
          <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-4">Hadith Authenticity Overview</h2>
          <div className="rounded-xl border border-border bg-card p-5">
            <div className="grid grid-cols-3 gap-4">
              <div className="text-center">
                <p className="text-xl font-bold text-emerald-500 tabular-nums">{grades.sahih.toLocaleString()}</p>
                <p className="text-xs font-medium text-foreground mt-1">Sahih</p>
                <p className="text-xs text-muted-foreground">Authentic</p>
              </div>
              <div className="text-center">
                <p className="text-xl font-bold text-blue-400 tabular-nums">{grades.hasan.toLocaleString()}</p>
                <p className="text-xs font-medium text-foreground mt-1">Hasan</p>
                <p className="text-xs text-muted-foreground">Good</p>
              </div>
              <div className="text-center">
                <p className="text-xl font-bold text-amber-500 tabular-nums">{grades.daif.toLocaleString()}</p>
                <p className="text-xs font-medium text-foreground mt-1">Da'if</p>
                <p className="text-xs text-muted-foreground">Weak</p>
              </div>
            </div>
            {typeof grades.consensusSahih === "number" && grades.consensusSahih > 0 && (
              <p className="text-[11px] text-muted-foreground mt-4 pt-3 border-t border-border leading-snug">
                Bukhari and Muslim are authentic by scholarly consensus. Their{" "}
                {grades.consensusSahih.toLocaleString()} narrations are included in the Sahih
                total but are not per-hadith verdicts.
              </p>
            )}
          </div>
        </motion.div>
      )}

      {/* Streak + khatmah */}
      {tracker && (
        <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.24, duration: 0.5 }}>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="rounded-xl border border-border bg-card px-4 py-4 flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-orange-500/10 flex items-center justify-center shrink-0">
                <Flame className="w-5 h-5 text-orange-400" />
              </div>
              <div>
                <p className="text-2xl font-bold text-foreground">{tracker.currentStreak}</p>
                <p className="text-xs text-muted-foreground">Day streak</p>
              </div>
            </div>
            <div className="rounded-xl border border-border bg-card px-4 py-4 flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-primary/10 flex items-center justify-center shrink-0">
                <Zap className="w-5 h-5 text-primary" />
              </div>
              <div>
                <p className="text-2xl font-bold text-foreground">{tracker.longestStreak}</p>
                <p className="text-xs text-muted-foreground">Best streak</p>
              </div>
            </div>
            <div className="rounded-xl border border-border bg-card px-4 py-4 flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-emerald-500/10 flex items-center justify-center shrink-0">
                <BookOpen className="w-5 h-5 text-emerald-400" />
              </div>
              <div>
                <p className="text-2xl font-bold text-foreground">{tracker.totalAyahsRead.toLocaleString()}</p>
                <p className="text-xs text-muted-foreground">Ayahs read</p>
              </div>
            </div>
            {tracker.khatmahProgress ? (
              <Link href="/khatmah">
                <div className="rounded-xl border border-primary/20 bg-primary/5 px-4 py-4 cursor-pointer hover:border-primary/40 transition-all">
                  <div className="flex items-center justify-between mb-2">
                    <p className="text-xs font-semibold text-primary">Khatmah</p>
                    <span className="text-xs font-bold text-primary">{khatmahPct}%</span>
                  </div>
                  <div className="h-1.5 rounded-full bg-muted overflow-hidden">
                    <div className="h-full bg-primary rounded-full transition-all" style={{ width: `${khatmahPct}%` }} />
                  </div>
                  <p className="text-xs text-muted-foreground mt-1.5">{tracker.khatmahProgress.planName}</p>
                </div>
              </Link>
            ) : (
              <Link href="/khatmah">
                <div className="rounded-xl border border-dashed border-border bg-card/50 px-4 py-4 flex flex-col items-center justify-center text-center cursor-pointer hover:border-primary/40 hover:bg-accent/20 transition-all h-full">
                  <CalendarDays className="w-5 h-5 text-muted-foreground mb-1" />
                  <p className="text-xs text-muted-foreground">Start Khatmah</p>
                </div>
              </Link>
            )}
          </div>
        </motion.div>
      )}

      {/* Calendar observances — neutral */}
      <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.28, duration: 0.5 }}>
        {(() => {
          const events = [
            { name: "Islamic New Year (Muharram)", arabic: "محرم", month: 0, day: 1 },
            { name: "Ashura", arabic: "يوم عاشوراء", month: 0, day: 10 },
            { name: "Mawlid al-Nabi ﷺ", arabic: "مولد النبي", month: 2, day: 12 },
            { name: "Isra' and Mi'raj", arabic: "الإسراء والمعراج", month: 6, day: 27 },
            { name: "Laylat al-Bara'ah", arabic: "ليلة البراءة", month: 7, day: 15 },
            { name: "Ramadan begins", arabic: "رمضان", month: 8, day: 1 },
            { name: "Laylat al-Qadr", arabic: "ليلة القدر", month: 8, day: 27 },
            { name: "Eid al-Fitr", arabic: "عيد الفطر", month: 9, day: 1 },
            { name: "Arafah (Hajj)", arabic: "يوم عرفة", month: 11, day: 9 },
            { name: "Eid al-Adha", arabic: "عيد الأضحى", month: 11, day: 10 },
          ];
          const nowHijri = new Date();
          try {
            const hm = new Intl.DateTimeFormat("en-u-ca-islamic", { month: "numeric" }).format(nowHijri);
            const hd = new Intl.DateTimeFormat("en-u-ca-islamic", { day: "numeric" }).format(nowHijri);
            const hijriMonth = parseInt(hm) - 1;
            const hijriDay = parseInt(hd);
            const upcoming = events
              .map((e) => {
                let diff = (e.month - hijriMonth) * 30 + (e.day - hijriDay);
                if (diff < 0) diff += 360;
                return { ...e, diff };
              })
              .sort((a, b) => a.diff - b.diff)
              .slice(0, 3);
            return (
              <div>
                <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-3">Dates in the Islamic Calendar</h2>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {upcoming.map((e) => (
                    <div key={e.name} className="rounded-xl border border-border bg-card p-4">
                      <div className="text-xs font-semibold uppercase tracking-wide mb-2 text-muted-foreground">
                        {e.diff === 0 ? "Today" : e.diff === 1 ? "Tomorrow" : `In ~${e.diff} days`}
                      </div>
                      <p style={{ fontFamily: "'Amiri Quran', serif", fontSize: "1.1rem" }} dir="rtl" className="text-right text-foreground mb-1">{e.arabic}</p>
                      <p className="text-sm font-medium text-foreground leading-tight">{e.name}</p>
                    </div>
                  ))}
                </div>
                <p className="text-[11px] text-muted-foreground mt-2">
                  Calendar dates, not religious obligations. Some observances are disputed among
                  scholars; verify before acting.
                </p>
              </div>
            );
          } catch { return null; }
        })()}
      </motion.div>

      {/* Featured collections — counts from the same summary */}
      <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.32, duration: 0.5 }}>
        <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-4">Featured Collections</h2>
        <div className="flex gap-3 overflow-x-auto pb-2 no-scrollbar">
          {[
            { id: "bukhari", name: "Sahih Bukhari", arabic: "صحيح البخاري" },
            { id: "muslim", name: "Sahih Muslim", arabic: "صحيح مسلم" },
            { id: "nawawi-40", name: "40 Hadith", arabic: "الأربعون النووية" },
            { id: "malik", name: "Muwatta Malik", arabic: "موطأ مالك" },
          ].map((c) => {
            const count = hadithSummary?.collectionCounts?.[c.id];
            return (
              <Link key={c.id} href={collectionHref(c.id)}>
                <div className="flex-shrink-0 w-44 p-4 rounded-xl border border-border bg-card hover:border-primary/40 hover:bg-accent/10 transition-all cursor-pointer">
                  <p className="text-sm" style={{ fontFamily: arabicFontFamily }} dir="rtl">{c.arabic}</p>
                  <p className="text-xs font-semibold text-foreground mt-2">{c.name}</p>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    {typeof count === "number" ? `${count.toLocaleString()} hadiths` : "See collection"}
                  </p>
                  {isConsensusCollection(c.id) && (
                    <p className="text-[10px] text-emerald-600 dark:text-emerald-400 mt-1">Consensus-authentic</p>
                  )}
                </div>
              </Link>
            );
          })}
        </div>
      </motion.div>

      {/* Quick jump, not a duplicate tile grid */}
      <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.36, duration: 0.5 }}>
        <div className="rounded-2xl border border-border bg-card p-5 flex flex-wrap items-center gap-3">
          <p className="text-sm font-semibold text-foreground flex-1 min-w-[12rem]">
            Looking for something specific?
          </p>
          <Link href="/search">
            <span className="inline-flex items-center gap-1.5 text-xs font-medium px-3 py-2 rounded-lg bg-primary text-primary-foreground cursor-pointer hover:opacity-90">
              <Search className="w-3.5 h-3.5" /> Unified search
            </span>
          </Link>
          <Link href="/narrators">
            <span className="inline-flex items-center gap-1.5 text-xs font-medium px-3 py-2 rounded-lg border border-border text-muted-foreground hover:text-foreground cursor-pointer">
              Narrators <ArrowRight className="w-3.5 h-3.5" />
            </span>
          </Link>
          <Link href="/sources">
            <span className="inline-flex items-center gap-1.5 text-xs font-medium px-3 py-2 rounded-lg border border-border text-muted-foreground hover:text-foreground cursor-pointer">
              Sources &amp; credits <ArrowRight className="w-3.5 h-3.5" />
            </span>
          </Link>
        </div>
      </motion.div>
    </div>
  );
}

/* Small local icon keeps the "Daily Ayah" header from importing the whole
 * set of chart icons just for one trend arrow. */
function TrendingIcon() {
  return <Tag className="w-3.5 h-3.5" />;
}
