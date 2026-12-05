import { normalizeSearchText } from "./arabic";
import type { RagDocumentInput, RagRole } from "./types";

export interface BuiltChunk {
  localId: number;
  parentLocalId: number | null;
  role: RagRole;
  order: number;
  content: string;
  contentArabic: string;
  searchText: string;
  tokenCount: number;
}

const MAX_CHILD_CHARS = 1100;
const PARENT_CHARS = 3200;
const CHILD_CHARS = 900;
const CHILD_OVERLAP = 120;

export function estimateTokens(text: string): number {
  // Good enough for Arabic + English mixed text and for budgeting prompts.
  return Math.ceil(text.length / 3.6);
}

function splitAtBoundary(text: string, maxChars: number): string[] {
  const paragraphs = text
    .split(/\n{2,}/)
    .map((part) => part.trim())
    .filter(Boolean);

  const pieces: string[] = [];
  let current = "";

  const flush = () => {
    if (current.trim()) pieces.push(current.trim());
    current = "";
  };

  for (const paragraph of paragraphs.length > 0 ? paragraphs : [text]) {
    if (paragraph.length > maxChars) {
      flush();
      const sentences = paragraph.split(/(?<=[.!?؟۔])\s+/);
      for (const sentence of sentences) {
        if (sentence.length > maxChars) {
          for (let i = 0; i < sentence.length; i += maxChars) {
            const slice = sentence.slice(i, i + maxChars).trim();
            if (slice) pieces.push(slice);
          }
        } else if ((current + " " + sentence).trim().length > maxChars) {
          flush();
          current = sentence;
        } else {
          current = (current + " " + sentence).trim();
        }
      }
    } else if ((current + "\n\n" + paragraph).trim().length > maxChars) {
      flush();
      current = paragraph;
    } else {
      current = current ? `${current}\n\n${paragraph}` : paragraph;
    }
  }
  flush();
  return pieces.length > 0 ? pieces : [text.trim()];
}

function withOverlap(pieces: string[], overlapChars: number): string[] {
  if (pieces.length <= 1 || overlapChars <= 0) return pieces;
  return pieces.map((piece, index) => {
    if (index === 0) return piece;
    const previous = pieces[index - 1] ?? "";
    const tail = previous.slice(-overlapChars);
    return `${tail}\n${piece}`.trim();
  });
}

function makeChunk(
  localId: number,
  parentLocalId: number | null,
  role: RagRole,
  order: number,
  content: string,
  arabic: string,
  title: string,
): BuiltChunk {
  return {
    localId,
    parentLocalId,
    role,
    order,
    content,
    contentArabic: arabic,
    searchText: normalizeSearchText(`${title} ${content} ${arabic}`),
    tokenCount: estimateTokens(`${content} ${arabic}`),
  };
}

/**
 * Build parent/child chunks.
 *
 * - `entity` and short documents: one child chunk.
 * - Long documents: a parent passage (long-mode context) plus overlapping
 *   child passages (light-mode retrieval units). This is the small-to-big
 *   pattern used by long mode.
 */
export function buildChunks(input: RagDocumentInput): BuiltChunk[] {
  const title = input.title.trim();
  const text = input.text.trim();
  const arabic = (input.arabic ?? "").trim();
  if (!text) return [];

  const mode = input.chunking ?? "auto";
  const short = mode === "entity" || mode === "ayah" || text.length <= MAX_CHILD_CHARS;

  if (short) {
    return [makeChunk(0, null, "child", 0, text, arabic, title)];
  }

  const parents = splitAtBoundary(text, PARENT_CHARS);
  const chunks: BuiltChunk[] = [];
  let localId = 0;

  parents.forEach((parent, parentIndex) => {
    const parentLocalId = localId;
    chunks.push(
      makeChunk(parentLocalId, null, "parent", parentIndex, parent, arabic, title),
    );
    localId += 1;

    const childPieces = withOverlap(
      splitAtBoundary(parent, CHILD_CHARS),
      CHILD_OVERLAP,
    );

    childPieces.forEach((piece, childIndex) => {
      chunks.push(
        makeChunk(
          localId,
          parentLocalId,
          "child",
          parentIndex * 100 + childIndex,
          piece,
          arabic,
          title,
        ),
      );
      localId += 1;
    });
  });

  return chunks;
}
