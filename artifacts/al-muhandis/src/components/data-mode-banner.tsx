import { useEffect, useState } from "react";
import { Link, useLocation } from "wouter";
import { Info, X } from "lucide-react";

const BASE_URL = import.meta.env.BASE_URL.replace(/\/$/, "");
const DISMISS_KEY = "al-muhandis-demo-banner-dismissed";

interface DemoCoverage {
  surahs?: number;
  surahsWithText?: number;
  ayahs?: number;
  hadiths?: number;
}

interface StatusResponse {
  mode?: "database" | "demo";
  demo?: {
    label?: string;
    reason?: "no_database" | "database_not_ready";
    coverage?: DemoCoverage;
    sources?: Array<{ name?: string; publisher?: string }>;
  } | null;
}

/**
 * Honest data-mode banner.
 *
 * Shows only when the API reports demo mode (no DATABASE_URL). It never
 * implies the demo is the full corpus and always links to the sources page.
 */
export function DataModeBanner() {
  const [status, setStatus] = useState<StatusResponse | null>(null);
  const [dismissed, setDismissed] = useState(
    () => sessionStorage.getItem(DISMISS_KEY) === "1",
  );
  const [location] = useLocation();

  useEffect(() => {
    let cancelled = false;
    fetch(`${BASE_URL}/api/status`)
      .then((response) => (response.ok ? response.json() : null))
      .then((data: StatusResponse | null) => {
        if (!cancelled) setStatus(data);
      })
      .catch(() => {
        // A missing API should not add noise; the app already has empty states.
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (dismissed || status?.mode !== "demo") return null;
  if (location === "/sources") return null;

  const coverage = status.demo?.coverage;
  const sources = status.demo?.sources ?? [];
  const sourceNames = sources
    .map((source) => source.publisher ?? source.name)
    .filter(Boolean);

  const dismiss = () => {
    sessionStorage.setItem(DISMISS_KEY, "1");
    setDismissed(true);
  };

  return (
    <div
      role="status"
      className="flex items-start gap-3 border-b border-amber-500/30 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-900 dark:text-amber-200"
    >
      <Info className="mt-0.5 h-4 w-4 shrink-0" />
      <div className="flex-1 leading-relaxed">
        <span className="font-semibold">
          {status.demo?.reason === "database_not_ready"
            ? "Content database not initialized."
            : "Demo subset."}
        </span>{" "}
        {typeof coverage?.ayahs === "number" && typeof coverage?.hadiths === "number" ? (
          <>
            Showing {coverage.ayahs} ayahs from {coverage.surahsWithText ?? 0} surahs and{" "}
            {coverage.hadiths} hadiths.{" "}
          </>
        ) : (
          <>Showing a bounded, attributed content sample. </>
        )}
        This is not the complete corpus. Sources:{" "}
        {sourceNames.length > 0 ? sourceNames.join(", ") : "QuranEnc, HadeethEnc"}.{" "}
        <Link href="/sources">
          <span className="font-medium underline underline-offset-2 cursor-pointer">
            Verify sources
          </span>
        </Link>
        .
      </div>
      <button
        type="button"
        onClick={dismiss}
        aria-label="Dismiss demo notice"
        className="rounded p-1 hover:bg-amber-500/20"
      >
        <X className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}
