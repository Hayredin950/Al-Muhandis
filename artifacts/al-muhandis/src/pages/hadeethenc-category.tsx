import { useState } from "react";
import { Link, useParams } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { motion } from "framer-motion";
import { ChevronLeft, ChevronRight, ScrollText, ExternalLink } from "lucide-react";
import { cn } from "@/lib/utils";

const BASE_URL = import.meta.env.BASE_URL.replace(/\/$/, "");

interface HadeethEncCategory {
  id: string;
  title: string;
  hadeethsCount: number;
  parentId: string | null;
}

interface HadeethEncHadith {
  id: string;
  hadithNumber: string;
  arabicText: string;
  translation: string;
  narrator: string;
  grade: string;
  gradeReason: string;
  sharh: string;
  collectionName: string;
}

interface CategoryPageResponse {
  hadiths: HadeethEncHadith[];
  total: number;
  page: number;
  limit: number;
  lastPage: number;
}

const GRADE_STYLES: Record<string, string> = {
  Sahih: "bg-emerald-500/15 text-emerald-500",
  Hasan: "bg-blue-500/15 text-blue-400",
  "Hasan Sahih": "bg-teal-500/15 text-teal-400",
  "Da'if": "bg-amber-500/15 text-amber-500",
  "Da'if Jiddan": "bg-orange-500/15 text-orange-500",
  Munkar: "bg-red-500/15 text-red-400",
  "Mawdu'": "bg-rose-600/15 text-rose-500",
  Unknown: "bg-muted text-muted-foreground",
};

async function fetchCategory(categoryId: string): Promise<HadeethEncCategory | null> {
  const response = await fetch(`${BASE_URL}/api/hadith/hadeethenc/categories`);
  if (!response.ok) throw new Error("Failed to load HadeethEnc categories");
  const categories = (await response.json()) as HadeethEncCategory[];
  return categories.find((category) => category.id === categoryId) ?? null;
}

async function fetchCategoryPage(categoryId: string, page: number): Promise<CategoryPageResponse> {
  const response = await fetch(
    `${BASE_URL}/api/hadith/hadeethenc/categories/${categoryId}/hadiths?page=${page}&limit=20`,
  );
  if (!response.ok) throw new Error("Failed to load HadeethEnc hadiths");
  return response.json() as Promise<CategoryPageResponse>;
}

export default function HadeethEncCategoryPage() {
  const { categoryId } = useParams<{ categoryId: string }>();
  const [page, setPage] = useState(1);

  const { data: category } = useQuery<HadeethEncCategory | null>({
    queryKey: ["hadeethenc-category", categoryId],
    queryFn: () => fetchCategory(categoryId ?? ""),
    enabled: !!categoryId,
  });

  const { data, isLoading, isError } = useQuery<CategoryPageResponse>({
    queryKey: ["hadeethenc-category-hadiths", categoryId, page],
    queryFn: () => fetchCategoryPage(categoryId ?? "", page),
    enabled: !!categoryId,
  });

  const totalPages = data?.lastPage ?? 0;

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8 pb-24">
      <Link href="/hadeethenc">
        <button className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-all mb-6 group">
          <ChevronLeft className="w-4 h-4 group-hover:-translate-x-0.5 transition-transform" />
          All curated topics
        </button>
      </Link>

      <div className="flex items-start justify-between gap-4 mb-6">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <ScrollText className="w-4 h-4 text-amber-400" />
            <h1 className="text-xl font-bold text-foreground">
              {category?.title ?? "Curated Hadith"}
            </h1>
          </div>
          <p className="text-xs text-muted-foreground">
            {data?.total?.toLocaleString() ?? category?.hadeethsCount?.toLocaleString() ?? "—"} entries ·
            Source: HadeethEnc
          </p>
        </div>
        <a
          href="https://hadeethenc.com/en/home"
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1 text-xs text-primary hover:text-primary/80 underline underline-offset-2 shrink-0"
        >
          HadeethEnc
          <ExternalLink className="w-3 h-3" />
        </a>
      </div>

      {isLoading && (
        <div className="space-y-3">
          {Array.from({ length: 6 }).map((_, index) => (
            <div key={index} className="h-36 rounded-xl border border-border bg-card animate-pulse" />
          ))}
        </div>
      )}

      {isError && (
        <p className="text-sm text-muted-foreground text-center py-12">
          HadeethEnc is temporarily unavailable. Please try again later.
        </p>
      )}

      <div className="space-y-3">
        {(data?.hadiths ?? []).map((hadith, index) => (
          <motion.div
            key={`${hadith.id}-${index}`}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: Math.min(index * 0.03, 0.3) }}
          >
            <Link href={`/hadith/hadeethenc/${hadith.hadithNumber}`}>
              <div className="p-5 rounded-xl border border-border bg-card hover:border-amber-500/40 hover:bg-accent/10 transition-all cursor-pointer group">
                <div className="flex items-center gap-2 flex-wrap mb-3">
                  <span className="text-xs font-mono text-muted-foreground bg-muted/50 px-1.5 py-0.5 rounded">
                    #{hadith.hadithNumber}
                  </span>
                  <span className={cn("text-xs px-2 py-0.5 rounded-full font-medium", GRADE_STYLES[hadith.grade] ?? GRADE_STYLES.Unknown)}>
                    {hadith.grade}
                  </span>
                  {hadith.gradeReason && (
                    <span className="text-xs text-muted-foreground">{hadith.gradeReason}</span>
                  )}
                </div>
                {hadith.arabicText && (
                  <p
                    className="text-right text-muted-foreground mb-3"
                    dir="rtl"
                    style={{ fontFamily: "'Amiri Quran', serif", fontSize: "1.1rem", lineHeight: 2 }}
                  >
                    {hadith.arabicText.slice(0, 180)}
                    {hadith.arabicText.length > 180 ? "…" : ""}
                  </p>
                )}
                <p className="text-sm text-muted-foreground leading-relaxed line-clamp-3">
                  {hadith.translation}
                </p>
                {hadith.narrator && (
                  <p className="text-xs text-muted-foreground mt-2 truncate">
                    Narrated by {hadith.narrator}
                  </p>
                )}
              </div>
            </Link>
          </motion.div>
        ))}
      </div>

      {(data?.hadiths?.length ?? 0) === 0 && !isLoading && !isError && (
        <p className="text-sm text-muted-foreground text-center py-12">
          No hadith available in this topic.
        </p>
      )}

      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-2 mt-6">
          <button
            onClick={() => setPage((current) => Math.max(1, current - 1))}
            disabled={page === 1}
            className="flex items-center gap-1 px-4 py-2 rounded-lg border border-border text-sm text-foreground hover:bg-accent/30 disabled:opacity-40 disabled:cursor-not-allowed transition-all"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
            Prev
          </button>
          <span className="text-sm text-muted-foreground px-2">
            Page <span className="font-semibold text-foreground">{page}</span> of {totalPages.toLocaleString()}
          </span>
          <button
            onClick={() => setPage((current) => Math.min(totalPages, current + 1))}
            disabled={page === totalPages}
            className="flex items-center gap-1 px-4 py-2 rounded-lg border border-border text-sm text-foreground hover:bg-accent/30 disabled:opacity-40 disabled:cursor-not-allowed transition-all"
          >
            Next
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}
