import { useState } from "react";
import { Link, useLocation } from "wouter";
import { motion } from "framer-motion";
import { Search, ArrowRight, Compass, BookOpen } from "lucide-react";
import { searchHref } from "@/lib/refs";

/**
 * A friendly reference miss. It always says what was asked, offers the nearest
 * valid reference, and keeps a search box on the page — never a bare 404.
 */
export function ReferenceNotFound({
  requested,
  detail,
  nearestHref,
  nearestLabel,
}: {
  requested: string;
  detail?: string;
  nearestHref?: string;
  nearestLabel?: string;
}) {
  const [query, setQuery] = useState(requested);
  const [, navigate] = useLocation();

  return (
    <div className="mx-auto flex min-h-[60vh] w-full max-w-2xl items-center justify-center px-4 py-12">
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full rounded-2xl border border-border bg-card p-6 sm:p-8"
      >
        <div className="mb-4 flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-amber-500">
          <Compass className="h-4 w-4" />
          Reference not found
        </div>
        <h1 className="text-xl font-bold text-foreground sm:text-2xl">
          We could not find “{requested}”
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          {detail ??
            "That reference is outside the imported corpus or is not a valid surah, ayah or hadith number yet."}
        </p>

        {nearestHref && nearestLabel && (
          <Link href={nearestHref}>
            <div className="mt-4 flex cursor-pointer items-center gap-3 rounded-xl border border-primary/30 bg-primary/5 px-4 py-3 transition-all hover:border-primary/50 hover:bg-primary/10">
              <BookOpen className="h-4 w-4 shrink-0 text-primary" />
              <div className="min-w-0 flex-1">
                <p className="text-[10px] font-semibold uppercase tracking-wide text-primary">
                  Nearest valid reference
                </p>
                <p className="truncate text-sm font-medium text-foreground">{nearestLabel}</p>
              </div>
              <ArrowRight className="h-4 w-4 shrink-0 text-primary" />
            </div>
          </Link>
        )}

        <form
          className="mt-5 flex gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            if (query.trim().length >= 2) navigate(searchHref(query));
          }}
        >
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Try 2:255, Bukhari 1 or a topic"
              aria-label="Search from the not-found page"
              className="w-full rounded-xl border border-border bg-background py-2.5 pl-9 pr-3 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
            />
          </div>
          <button
            type="submit"
            className="rounded-xl bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-all hover:opacity-90"
          >
            Search
          </button>
        </form>

        <div className="mt-4 flex flex-wrap gap-2 text-xs">
          <Link href="/quran">
            <span className="cursor-pointer text-primary hover:underline">Browse the Quran</span>
          </Link>
          <span className="text-border">·</span>
          <Link href="/hadith">
            <span className="cursor-pointer text-primary hover:underline">Browse hadith</span>
          </Link>
          <span className="text-border">·</span>
          <Link href="/">
            <span className="cursor-pointer text-primary hover:underline">Home</span>
          </Link>
        </div>
      </motion.div>
    </div>
  );
}
