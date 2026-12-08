import { Link } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { motion } from "framer-motion";
import {
  BookOpen,
  ScrollText,
  Globe,
  ExternalLink,
  Sparkles,
  ShieldCheck,
  Link2,
  Info,
  Heart,
} from "lucide-react";
import { cn } from "@/lib/utils";

const BASE_URL = import.meta.env.BASE_URL.replace(/\/$/, "");

interface QuranTranslation {
  id: string;
  key: string;
  name: string;
  editionTitle: string;
  publisher: string;
  url: string;
  version: string;
  language: string;
  direction: string;
  description: string;
}

interface QuranTafsir {
  id: string;
  key: string;
  name: string;
  editionTitle: string;
  publisher: string;
  url: string;
  version: string;
  language: string;
  direction: string;
  description: string;
}

interface OfficialSource {
  id: string;
  name: string;
  publisher: string;
  url: string;
  note?: string;
}

interface SourcesResponse {
  sources: OfficialSource[];
  quranTranslations: QuranTranslation[];
  quranTafsirs: QuranTafsir[];
  aiDisclaimer: string;
}

interface IslamHouseBook {
  id: number;
  title: string;
  type: string;
  description: string | null;
  image: string | null;
  apiUrl: string | null;
  preparedBy: Array<{ title: string | null; kind: string }>;
  attachments: Array<{ extensionType: string; url: string; size: string }>;
}

interface IslamHouseResponse {
  books: IslamHouseBook[];
}

const SOURCE_ICONS: Record<string, typeof BookOpen> = {
  quranenc: BookOpen,
  hadeethenc: ScrollText,
  islamhouse: Globe,
  "quran-com": BookOpen,
  fawaz: ScrollText,
  qul: BookOpen,
  aladhan: Globe,
};

const SOURCE_COLORS: Record<string, string> = {
  quranenc: "text-emerald-400 bg-emerald-500/10 border-emerald-500/20",
  hadeethenc: "text-amber-400 bg-amber-500/10 border-amber-500/20",
  islamhouse: "text-sky-400 bg-sky-500/10 border-sky-500/20",
  "quran-com": "text-teal-400 bg-teal-500/10 border-teal-500/20",
  fawaz: "text-violet-400 bg-violet-500/10 border-violet-500/20",
  qul: "text-cyan-400 bg-cyan-500/10 border-cyan-500/20",
  aladhan: "text-rose-400 bg-rose-500/10 border-rose-500/20",
};

function SourceLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      className="inline-flex items-center gap-1 text-xs text-primary hover:text-primary/80 underline underline-offset-2"
    >
      {children}
      <ExternalLink className="w-3 h-3" />
    </a>
  );
}

export default function SourcesPage() {
  const { data, isLoading } = useQuery<SourcesResponse>({
    queryKey: ["sources"],
    queryFn: async () => {
      const response = await fetch(`${BASE_URL}/api/content/sources`);
      if (!response.ok) throw new Error("Failed to load sources");
      return response.json() as Promise<SourcesResponse>;
    },
  });

  const { data: islamHouse } = useQuery<IslamHouseResponse>({
    queryKey: ["islamhouse-books"],
    queryFn: async () => {
      const response = await fetch(`${BASE_URL}/api/content/islamhouse/books?page=1&limit=6`);
      if (!response.ok) throw new Error("Failed to load IslamHouse books");
      return response.json() as Promise<IslamHouseResponse>;
    },
  });

  const sources = data?.sources ?? [];
  const translations = data?.quranTranslations ?? [];
  const tafsirs = data?.quranTafsirs ?? [];

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8 pb-24">
      <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
        <div className="mb-6 flex items-center justify-between gap-4 rounded-2xl border border-primary/20 bg-[#0B1220] p-5">
          <div className="flex items-center gap-2">
            <Link2 className="w-5 h-5 text-[#F6C453]" />
            <div>
              <h1 className="text-2xl font-bold text-[#F5F1E8]">Sources &amp; Credits</h1>
              <p className="text-xs text-[#C9BFA8]">Attribution before argument.</p>
            </div>
          </div>
          <img
            src="/brand/emblem-book-1024.png"
            alt="Al-Muhandis mihrab emblem"
            className="hidden h-16 w-16 rounded-xl object-cover ring-1 ring-[#F6C453]/30 sm:block"
          />
        </div>
        <p className="text-sm text-muted-foreground leading-relaxed mb-6 max-w-2xl">
          Al-Muhandis is an independent project. Quran and hadith content is attributed to the
          official publishers and APIs below. We do not alter the original Arabic text, and we do
          not claim endorsement by any publisher or organization.
        </p>

        <div className="rounded-xl border border-amber-500/25 bg-amber-500/5 p-4 mb-7">
          <div className="flex items-start gap-3">
            <Sparkles className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-semibold text-amber-400">AI disclosure</p>
              <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
                {data?.aiDisclaimer ??
                  "AI-assisted answer. Not a fatwa. Verify with the cited sources."}{" "}
                AI-generated summaries and AI-assisted translations are clearly labelled in the
                interface. They are not scholarly verdicts and should not be treated as fatwas.
              </p>
            </div>
          </div>
        </div>

        <div className="grid sm:grid-cols-3 gap-3 mb-8">
          {isLoading
            ? Array.from({ length: 3 }).map((_, i) => (
                <div key={i} className="h-40 rounded-xl border border-border bg-card animate-pulse" />
              ))
            : sources.map((source) => {
                const Icon = SOURCE_ICONS[source.id] ?? Globe;
                return (
                  <div
                    key={source.id}
                    className={cn("rounded-xl border p-4", SOURCE_COLORS[source.id] ?? "border-border bg-card")}
                  >
                    <div className="flex items-center gap-2 mb-2">
                      <Icon className="w-4 h-4" />
                      <p className="text-sm font-semibold text-foreground">{source.name}</p>
                    </div>
                    <p className="text-xs text-muted-foreground leading-relaxed">{source.publisher}</p>
                    {source.note && (
                      <p className="text-[11px] text-muted-foreground/80 mt-2 leading-relaxed">{source.note}</p>
                    )}
                    <div className="mt-3">
                      <SourceLink href={source.url}>Official site / API</SourceLink>
                    </div>
                  </div>
                );
              })}
        </div>

        <section className="mb-8">
          <div className="flex items-center gap-2 mb-3">
            <div className="w-1 h-4 rounded-full bg-emerald-500" />
            <h2 className="text-sm font-semibold text-foreground uppercase tracking-wide">
              Quran translations
            </h2>
          </div>
          <div className="space-y-3">
            {translations.map((translation) => (
              <div key={translation.key} className="rounded-xl border border-border bg-card p-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold text-foreground">{translation.editionTitle}</p>
                    <p className="text-xs text-muted-foreground mt-1">{translation.description}</p>
                  </div>
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 shrink-0">
                    v{translation.version}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-3 mt-3">
                  <p className="text-[11px] text-muted-foreground">
                    {translation.publisher} · {translation.language}
                  </p>
                  <SourceLink href={translation.url}>QuranEnc edition</SourceLink>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="mb-8">
          <div className="flex items-center gap-2 mb-3">
            <div className="w-1 h-4 rounded-full bg-amber-500" />
            <h2 className="text-sm font-semibold text-foreground uppercase tracking-wide">
              Tafsir editions
            </h2>
          </div>
          {tafsirs.map((tafsir) => (
            <div key={tafsir.key} className="rounded-xl border border-border bg-card p-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-foreground">{tafsir.name}</p>
                  <p className="text-xs text-muted-foreground mt-1">{tafsir.description}</p>
                </div>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-400 border border-amber-500/20 shrink-0">
                  v{tafsir.version}
                </span>
              </div>
              <div className="flex items-center justify-between gap-3 mt-3">
                <p className="text-[11px] text-muted-foreground">{tafsir.publisher} · {tafsir.language}</p>
                <SourceLink href={tafsir.url}>QuranEnc edition</SourceLink>
              </div>
            </div>
          ))}
          <p className="text-[11px] text-muted-foreground mt-2 leading-relaxed">
            The English tafsir option is an AI-assisted rendering of the official Arabic As-Sa'di
            text. It is labelled in the reader and is not an official QuranEnc edition.
          </p>
        </section>

        <section className="mb-8">
          <div className="flex items-center gap-2 mb-3">
            <div className="w-1 h-4 rounded-full bg-sky-500" />
            <h2 className="text-sm font-semibold text-foreground uppercase tracking-wide">
              Further reading from IslamHouse
            </h2>
          </div>
          <div className="grid sm:grid-cols-2 gap-3">
            {(islamHouse?.books ?? []).map((book) => (
              <a
                key={book.id}
                href={book.apiUrl ?? "https://islamhouse.com"}
                target="_blank"
                rel="noreferrer"
                className="rounded-xl border border-border bg-card p-4 hover:border-sky-500/40 transition-all group"
              >
                <p className="text-sm font-semibold text-foreground group-hover:text-sky-400 transition-colors line-clamp-2">
                  {book.title}
                </p>
                <p className="text-[11px] text-muted-foreground mt-1">
                  {book.preparedBy
                    .map((author) => author.title)
                    .filter(Boolean)
                    .join(" · ") || "IslamHouse"}
                </p>
                {book.attachments[0] && (
                  <p className="text-[11px] text-sky-400/80 mt-2">
                    {book.attachments[0].extensionType} · {book.attachments[0].size}
                  </p>
                )}
              </a>
            ))}
          </div>
          <p className="text-[11px] text-muted-foreground mt-2">
            These links open official IslamHouse records. IslamHouse does not endorse this
            application.
          </p>
        </section>

        <section className="mb-8">
          <div className="flex items-center gap-2 mb-3">
            <div className="w-1 h-4 rounded-full bg-violet-500" />
            <h2 className="text-sm font-semibold text-foreground uppercase tracking-wide">
              Biographical works
            </h2>
          </div>
          <div className="rounded-xl border border-border bg-card p-4">
            <p className="text-xs text-muted-foreground leading-relaxed">
              Companion and narrator entries cite the classical biographical
              dictionaries — Ibn Ḥajar's <em>al-Iṣāba fī Tamyīz al-Ṣaḥāba</em>,
              Ibn al-Athīr's <em>Usd al-Ghāba fī Maʿrifat al-Ṣaḥāba</em>, Ibn
              ʿAbd al-Barr's <em>al-Istīʿāb fī Maʿrifat al-Aṣḥāb</em>, and
              al-Dhahabī's <em>Siyar Aʿlām al-Nubalāʾ</em>. These works and their
              pre-modern editions are in the public domain.
            </p>
            <p className="text-xs text-muted-foreground leading-relaxed mt-2">
              Al-Muhandis uses only short factual data from them — names,
              kunyas, dates, places, and teacher/student relationships — with the
              work and edition named. It does not reproduce page images, scanned
              spreads, or long translated excerpts from any modern critical
              edition. Where a modern editor's preface or apparatus is cited, the
              citation names that edition and the material is not redistributed.
            </p>
            <p className="text-xs text-muted-foreground leading-relaxed mt-2">
              Entries are presented as a research aid and are not a substitute for
              the printed works or for scholarly verification.
            </p>
          </div>
        </section>

        <section className="rounded-xl border border-border bg-card p-5">
          <div className="flex items-center gap-2 mb-3">
            <ShieldCheck className="w-4 h-4 text-primary" />
            <h2 className="text-sm font-semibold text-foreground uppercase tracking-wide">
              Attribution & usage notes
            </h2>
          </div>
          <ul className="space-y-2 text-xs text-muted-foreground leading-relaxed list-disc pl-4">
            <li>Original Arabic Quran and hadith text is displayed without alteration.</li>
            <li>Translation editions are shown with publisher and version metadata.</li>
            <li>HadeethEnc entries retain their grade, attribution, and explanation.</li>
            <li>AI-assisted text is labelled and is not presented as a fatwa or official ruling.</li>
            <li>Classical biographical works are public domain; only short factual data is cited, with no page images or long excerpts.</li>
            <li>No ISBN, exclusive rights, or publisher endorsement is claimed.</li>
            <li>No payment is accepted for source listings or “partnership” labels.</li>
          </ul>
          <div className="mt-4 pt-4 border-t border-border flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <p className="text-[11px] text-muted-foreground inline-flex items-center gap-1">
              Built and maintained by <Heart className="w-3 h-3 text-rose-400" /> Hayredin950
            </p>
            <SourceLink href="https://github.com/Hayredin950/Al-Muhandis">
              Project repository
            </SourceLink>
          </div>
        </section>

        <div className="mt-6 flex items-start gap-2 text-[11px] text-muted-foreground">
          <Info className="w-3.5 h-3.5 shrink-0 mt-0.5" />
          <p>
            For corrections, attribution requests, or publisher questions, open an issue on the
            project repository. We will update or remove content promptly when a publisher asks.
          </p>
        </div>
      </motion.div>
    </div>
  );
}
