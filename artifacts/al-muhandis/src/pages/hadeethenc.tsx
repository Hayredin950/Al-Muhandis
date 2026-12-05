import { Link } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { motion } from "framer-motion";
import { ScrollText, ChevronRight, ExternalLink, ShieldCheck, Search } from "lucide-react";
import { useMemo, useState } from "react";

const BASE_URL = import.meta.env.BASE_URL.replace(/\/$/, "");

interface HadeethEncCategory {
  id: string;
  title: string;
  hadeethsCount: number;
  parentId: string | null;
}

async function fetchCategories(): Promise<HadeethEncCategory[]> {
  const response = await fetch(`${BASE_URL}/api/hadith/hadeethenc/categories`);
  if (!response.ok) throw new Error("Failed to load HadeethEnc categories");
  return response.json() as Promise<HadeethEncCategory[]>;
}

export default function HadeethEncPage() {
  const [query, setQuery] = useState("");
  const { data, isLoading, isError } = useQuery<HadeethEncCategory[]>({
    queryKey: ["hadeethenc-categories"],
    queryFn: fetchCategories,
  });

  const categories = useMemo(() => {
    const topLevel = (data ?? []).filter((category) => !category.parentId);
    if (!query.trim()) return topLevel;
    const q = query.toLowerCase();
    return topLevel.filter((category) => category.title.toLowerCase().includes(q));
  }, [data, query]);

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8 pb-24">
      <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
        <div className="flex items-center gap-2 mb-1">
          <ScrollText className="w-5 h-5 text-amber-400" />
          <h1 className="text-2xl font-bold text-foreground">Curated Authentic Hadith</h1>
        </div>
        <p className="text-sm text-muted-foreground mb-2">
          Official HadeethEnc collection · Arabic text, English translation, grading, attribution,
          and scholarly explanation.
        </p>
        <a
          href="https://hadeethenc.com/en/home"
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1 text-xs text-primary hover:text-primary/80 underline underline-offset-2 mb-5"
        >
          Source: HadeethEnc
          <ExternalLink className="w-3 h-3" />
        </a>

        <div className="rounded-xl border border-amber-500/20 bg-amber-500/5 p-4 mb-6 flex items-start gap-3">
          <ShieldCheck className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
          <p className="text-xs text-muted-foreground leading-relaxed">
            Every entry is editorially reviewed and published with its grade and attribution.
            HadeethEnc is a curated collection, not a replacement for the full canonical numbering
            of Bukhari, Muslim, and the other collections.
          </p>
        </div>

        <div className="relative mb-5">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Filter topics..."
            className="w-full pl-9 pr-4 py-2.5 rounded-xl border border-border bg-card text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary"
          />
        </div>

        {isLoading && (
          <div className="space-y-2">
            {Array.from({ length: 10 }).map((_, index) => (
              <div key={index} className="h-16 rounded-xl border border-border bg-card animate-pulse" />
            ))}
          </div>
        )}

        {isError && (
          <p className="text-sm text-muted-foreground text-center py-12">
            HadeethEnc is temporarily unavailable. Please try again later.
          </p>
        )}

        <div className="space-y-2">
          {categories.map((category, index) => (
            <motion.div
              key={category.id}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: Math.min(index * 0.02, 0.3) }}
            >
              <Link href={`/hadeethenc/${category.id}`}>
                <div className="flex items-center gap-4 p-4 rounded-xl border border-border bg-card hover:border-amber-500/40 hover:bg-accent/10 transition-all cursor-pointer group">
                  <div className="w-10 h-10 rounded-xl bg-amber-500/10 flex items-center justify-center shrink-0">
                    <span className="text-amber-400 font-bold text-sm">{index + 1}</span>
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-foreground group-hover:text-amber-400 transition-colors">
                      {category.title}
                    </p>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      {category.hadeethsCount.toLocaleString()} curated hadith
                    </p>
                  </div>
                  <ChevronRight className="w-4 h-4 text-muted-foreground group-hover:text-amber-400 group-hover:translate-x-0.5 transition-all shrink-0" />
                </div>
              </Link>
            </motion.div>
          ))}
        </div>
      </motion.div>
    </div>
  );
}
