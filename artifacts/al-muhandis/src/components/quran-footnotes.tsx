import { useMemo, useState } from "react";
import { cn } from "@/lib/utils";

/**
 * QuranEnc stores footnotes as newline-separated "[n] text" lines next to a
 * translation that carries inline "[n]" markers. The reader must never show a
 * raw marker, so this component turns each marker into a numbered superscript
 * and opens the matching note in a small panel.
 */
export function parseQuranFootnotes(raw?: string | null): Map<string, string> {
  const notes = new Map<string, string>();
  if (!raw) return notes;
  for (const line of raw.split(/\r?\n/)) {
    const match = line.match(/^\s*\[(\d+)\]\s*([\s\S]*)$/);
    if (match) notes.set(match[1]!, match[2]!.trim());
  }
  return notes;
}

/** Remove inline markers for compact snippets (search, related verses). */
export function stripFootnoteMarkers(text?: string | null): string {
  return (text ?? "")
    .replace(/\s*\[(\d+)\]/g, "")
    .replace(/\s{2,}/g, " ")
    .trim();
}

type Segment =
  | { type: "text"; value: string }
  | { type: "note"; value: string };

function splitSegments(text: string): Segment[] {
  const segments: Segment[] = [];
  const marker = /\[(\d+)\]/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = marker.exec(text)) !== null) {
    if (match.index > lastIndex) {
      segments.push({ type: "text", value: text.slice(lastIndex, match.index) });
    }
    segments.push({ type: "note", value: match[1]! });
    lastIndex = match.index + match[0].length;
  }
  if (lastIndex < text.length) {
    segments.push({ type: "text", value: text.slice(lastIndex) });
  }
  return segments;
}

export function TranslationWithFootnotes({
  text,
  footnotes,
  className,
  style,
}: {
  text: string;
  footnotes?: string | null;
  className?: string;
  style?: React.CSSProperties;
}) {
  const notes = useMemo(() => parseQuranFootnotes(footnotes), [footnotes]);
  const segments = useMemo(() => splitSegments(text ?? ""), [text]);
  const [openNote, setOpenNote] = useState<string | null>(null);

  if (!text) return null;

  return (
    <div className={className} style={style}>
      <p className="leading-relaxed">
        {segments.map((segment, index) =>
          segment.type === "text" ? (
            <span key={index}>{segment.value}</span>
          ) : (
            <sup key={index} className="mx-0.5">
              <button
                type="button"
                aria-label={`Footnote ${segment.value}`}
                aria-expanded={openNote === segment.value}
                onClick={() =>
                  setOpenNote((current) => (current === segment.value ? null : segment.value))
                }
                className={cn(
                  "rounded px-0.5 text-[0.7em] font-semibold leading-none text-primary",
                  "hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary/40",
                  openNote === segment.value && "bg-primary/10",
                )}
              >
                {segment.value}
              </button>
            </sup>
          ),
        )}
      </p>
      {openNote !== null && (
        <div className="mt-2 rounded-lg border border-primary/20 bg-primary/5 px-3 py-2 text-left">
          <div className="mb-1 flex items-center justify-between gap-2">
            <span className="text-[10px] font-semibold uppercase tracking-wide text-primary">
              Footnote {openNote}
            </span>
            <button
              type="button"
              onClick={() => setOpenNote(null)}
              className="text-[10px] text-muted-foreground hover:text-foreground"
            >
              Close
            </button>
          </div>
          <p className="text-xs leading-relaxed text-muted-foreground" dir="ltr">
            {notes.get(openNote) ?? "This edition does not include the text of this note."}
          </p>
        </div>
      )}
    </div>
  );
}
