import { useQuery } from "@tanstack/react-query";
import { Link } from "wouter";
import { AlertTriangle, BookOpen, Info } from "lucide-react";
import { fetchIsrailiyyat } from "@/lib/people";

export default function IsrailiyyatPage() {
  const { data, isLoading, isError } = useQuery({
    queryKey: ["israiliyyat"],
    queryFn: fetchIsrailiyyat,
    staleTime: 60 * 60 * 1000,
  });

  if (isLoading) {
    return (
      <div className="mx-auto max-w-3xl space-y-4 px-4 py-8 sm:px-6">
        {Array.from({ length: 3 }).map((_, index) => (
          <div key={index} className="h-32 animate-pulse rounded-xl border border-border bg-card" />
        ))}
      </div>
    );
  }

  if (isError || !data) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center sm:px-6">
        <p className="text-sm text-muted-foreground">The article could not be loaded.</p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 pb-24 sm:px-6">
      <Link href="/people">
        <button className="mb-4 text-xs text-primary hover:underline">← People</button>
      </Link>

      <div className="mb-1 flex items-center gap-2">
        <BookOpen className="h-5 w-5 text-primary" />
        <h1 className="text-2xl font-bold text-foreground">{data.title}</h1>
      </div>
      <p className="mb-5 text-sm leading-relaxed text-muted-foreground">{data.summary}</p>

      <div className="space-y-3">
        {data.categories.map((category, index) => (
          <section key={category.key} className="rounded-xl border border-border bg-card p-5">
            <div className="mb-2 flex items-center gap-2">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-bold text-primary">
                {index + 1}
              </span>
              <h2 className="text-sm font-semibold text-foreground">{category.label}</h2>
            </div>
            <p className="text-sm leading-relaxed text-muted-foreground">{category.text}</p>
            <p className="mt-2 text-[10px] text-muted-foreground/80">Source: {category.source}</p>
          </section>
        ))}
      </div>

      <div className="mt-5 flex items-start gap-2 rounded-lg border border-amber-500/25 bg-amber-500/5 p-3">
        <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
        <p className="text-[11px] leading-relaxed text-muted-foreground">{data.caution}</p>
      </div>

      <div className="mt-4 flex items-start gap-2 rounded-lg border border-border bg-muted/20 p-3">
        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-muted-foreground" />
        <p className="text-[11px] leading-relaxed text-muted-foreground">
          A report is only labelled Isra'iliyyat with a named scholar and source. The app
          never attaches that label by guesswork, and no Isra'iliyyat report is used as a
          proof in law or creed.
        </p>
      </div>
    </div>
  );
}
