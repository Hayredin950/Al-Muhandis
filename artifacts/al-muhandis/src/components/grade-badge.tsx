import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Link } from "wouter";
import { ChevronDown, ShieldCheck, ShieldAlert, ShieldX, CircleDot, Info } from "lucide-react";
import { getGradeInfo, type GradeCategory } from "@/lib/hadith-grades";
import { cn } from "@/lib/utils";

const CATEGORY_ICONS: Record<GradeCategory, React.ElementType> = {
  authentic: ShieldCheck,
  good: ShieldCheck,
  weak: ShieldAlert,
  fabricated: ShieldX,
  disconnected: CircleDot,
  special: Info,
};

interface GradeBadgeProps {
  grade: string;
  showExpanded?: boolean;
  size?: "sm" | "md" | "lg";
  className?: string;
}

export function GradeBadge({ grade, showExpanded = false, size = "md", className }: GradeBadgeProps) {
  const [expanded, setExpanded] = useState(showExpanded);
  const info = getGradeInfo(grade);
  const Icon = CATEGORY_ICONS[info.category] ?? Info;

  return (
    <div className={cn("rounded-xl border overflow-hidden", info.borderColor, className)}>
      <button
        onClick={() => setExpanded((v) => !v)}
        className={cn(
          "w-full flex items-center gap-2.5 px-4 py-3 transition-all",
          info.bgColor,
          "hover:brightness-110"
        )}
      >
        <Icon className={cn("shrink-0", info.textColor, size === "sm" ? "w-3.5 h-3.5" : "w-4 h-4")} />
        <div className="flex-1 text-left min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className={cn("font-bold", info.textColor, size === "sm" ? "text-xs" : "text-sm")}>
              {info.name}
            </span>
            <span
              className={cn("font-medium opacity-80", info.textColor, size === "sm" ? "text-xs" : "text-sm")}
              style={{ fontFamily: "'Amiri Quran', serif", direction: "rtl" }}
            >
              {info.nameArabic}
            </span>
          </div>
          <p className={cn("text-muted-foreground mt-0.5 truncate", size === "sm" ? "text-[10px]" : "text-xs")}>
            {info.shortDesc}
          </p>
        </div>
        <ChevronDown className={cn(
          "w-3.5 h-3.5 shrink-0 transition-transform",
          info.textColor,
          expanded ? "rotate-180" : ""
        )} />
      </button>

      <AnimatePresence>
        {expanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden"
          >
            <div className="px-4 pb-4 pt-3 bg-card border-t border-border space-y-3">
              {/* Arabic name */}
              <div className="text-right" dir="rtl">
                <p
                  className={cn("text-xl font-bold", info.textColor)}
                  style={{ fontFamily: "'Amiri Quran', serif" }}
                >
                  {info.nameArabicVocalized}
                </p>
              </div>

              {/* Full description */}
              <p className="text-sm text-foreground leading-relaxed">{info.fullDesc}</p>

              {/* Usable as evidence */}
              <div className={cn(
                "flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium",
                info.usableAsEvidence
                  ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20"
                  : "bg-amber-500/10 text-amber-400 border border-amber-500/20"
              )}>
                {info.usableAsEvidence
                  ? "✓ Used as Islamic legal evidence (hujja)"
                  : "✗ Not used as standalone evidence in Islamic law"
                }
              </div>

              {/* Criteria */}
              {info.criteria.length > 0 && (
                <div>
                  <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2">
                    Criteria / Conditions
                  </p>
                  <ul className="space-y-1.5">
                    {info.criteria.map((c, i) => (
                      <li key={i} className="flex items-start gap-2 text-xs text-muted-foreground">
                        <span className={cn("mt-0.5 shrink-0 text-xs", info.textColor)}>•</span>
                        <span className="leading-relaxed">{c}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Example */}
              {info.example && (
                <div className="p-3 rounded-lg bg-muted/30 border border-border">
                  <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wide mb-1">
                    Example
                  </p>
                  <p className="text-xs text-muted-foreground leading-relaxed">{info.example}</p>
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export function InlineGradeBadge({ grade, className }: { grade: string; className?: string }) {
  const info = getGradeInfo(grade);
  return (
    <span className={cn(
      "inline-flex items-center gap-1 text-xs px-2.5 py-1 rounded-full font-semibold",
      info.bgColor, info.textColor, info.borderColor, "border",
      className
    )}>
      {info.name}
    </span>
  );
}

/* ── Trust-aware grade display ────────────────────────────────────────────
 * One shared pattern: a consensus collection is labelled at collection level,
 * disagreeing graders show "Disputed" with each verdict, and every grade can
 * show who said it. Never derive the headline from commentary text.
 */
export interface GraderVerdict {
  name: string;
  verdict: string;
}

export const CONSENSUS_COLLECTIONS = new Set(["bukhari", "muslim"]);

/**
 * Task K: every grade chip must link to the grader's directory profile.
 * The map covers the graders named by the imported grade records.
 */
const GRADER_KEYS: Array<{ match: RegExp; key: string }> = [
  { match: /al[- ]?albani|albani/i, key: "al-albani" },
  { match: /shu'?ayb.*arna'?ut|arna'?ut/i, key: "shuayb-al-arnaut" },
  { match: /ahmad.*shakir|shakir/i, key: "ahmad-shakir" },
  { match: /bashar.*awwad|awwad/i, key: "bashar-awwad" },
  { match: /zubair.*zai|zai/i, key: "zubair-ali-zai" },
  { match: /ibn hajar|hajar/i, key: "ibn-hajar" },
  { match: /dhahabi/i, key: "al-dhahabi" },
  { match: /abu hatim/i, key: "abu-hatim" },
];

export function graderKey(name: string): string | null {
  return GRADER_KEYS.find((entry) => entry.match.test(name))?.key ?? null;
}

export function isConsensusCollection(collectionId?: string | null): boolean {
  return CONSENSUS_COLLECTIONS.has((collectionId ?? "").toLowerCase());
}

function verdictKey(verdict: string): string {
  const g = verdict.toLowerCase().replace(/[’`]/g, "'").replace(/\s+/g, " ");
  if (/mawdu|mawdhu|fabricat/.test(g)) return "Mawdu'";
  if (/munkar/.test(g)) return "Munkar";
  if (/da'?if|weak|matruk|shadh|mursal|munqati/.test(g)) return "Da'if";
  if (/hasan/.test(g)) return "Hasan";
  if (/sahih|saheeh|authentic/.test(g)) return "Sahih";
  return "Unknown";
}

export function gradersDisagree(graders?: GraderVerdict[] | null): boolean {
  if (!graders || graders.length < 2) return false;
  return new Set(graders.map((g) => verdictKey(g.verdict))).size > 1;
}

const TRUST_STYLES: Record<string, string> = {
  "Sahih": "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/25",
  "Hasan": "bg-teal-500/10 text-teal-600 dark:text-teal-400 border-teal-500/25",
  "Da'if": "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/25",
  "Munkar": "bg-red-500/10 text-red-600 dark:text-red-400 border-red-500/25",
  "Mawdu'": "bg-red-500/15 text-red-600 dark:text-red-400 border-red-500/30",
  "Disputed": "bg-violet-500/10 text-violet-600 dark:text-violet-400 border-violet-500/25",
  "Consensus": "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/25",
  "Unknown": "bg-muted text-muted-foreground border-border",
};

export function GradeTrust({
  grade,
  gradeDetail,
  graders,
  collectionId,
  className,
  showGraders = true,
}: {
  grade: string;
  gradeDetail?: string;
  graders?: GraderVerdict[] | null;
  collectionId?: string | null;
  className?: string;
  showGraders?: boolean;
}) {
  const consensus = isConsensusCollection(collectionId);
  const disputed = !consensus && gradersDisagree(graders);
  const label = consensus ? "Collection-level: authentic by scholarly consensus" : disputed ? "Disputed" : grade;
  const key = consensus ? "Consensus" : disputed ? "Disputed" : grade;
  if (!consensus && !disputed && (!grade || grade === "Unknown") && !(graders && graders.length)) {
    return null;
  }

  return (
    <div className={cn("flex flex-wrap items-center gap-x-2 gap-y-1", className)}>
      <span
        className={cn(
          "inline-flex items-center gap-1 text-xs px-2.5 py-1 rounded-full font-semibold border",
          TRUST_STYLES[key] ?? TRUST_STYLES.Unknown,
        )}
      >
        {label}
        {!consensus && !disputed && gradeDetail && gradeDetail !== grade && (
          <span className="font-normal opacity-80">({gradeDetail})</span>
        )}
      </span>
      {showGraders && !consensus && graders && graders.length > 0 && (
        <span className="text-[11px] text-muted-foreground">
          {graders.map((g, index) => {
            const key = graderKey(g.name);
            return (
              <span key={`${g.name}-${index}`}>
                {index > 0 ? " · " : ""}
                {key ? (
                  <Link href={`/people/${key}`}>
                    <span className="text-primary hover:underline">{g.name}</span>
                  </Link>
                ) : (
                  g.name
                )}
                : {g.verdict}
              </span>
            );
          })}
        </span>
      )}
      {consensus && (
        <span className="text-[11px] text-muted-foreground">
          Bukhari and Muslim are authentic by scholarly consensus, not a per-hadith verdict.
        </span>
      )}
    </div>
  );
}

