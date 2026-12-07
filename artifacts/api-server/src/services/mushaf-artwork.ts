/**
 * Printed-mushaf page artwork.
 *
 * The page artwork is the KFGQPC Madinah muṣḥaf vector set published by
 * quran-svg (https://github.com/quran-ws/quran-svg). The KFGQPC terms permit
 * free use in websites and software worldwide; the ayah-polygon hit layer is
 * CC BY 4.0 with attribution waived inside a product. We proxy it so the
 * browser never depends on a third-party CDN directly, and so the same
 * version is pinned for every reader.
 *
 * Every page ships an SVG (the typeset text) and a JSON hit layer. Pages 1–2
 * use a bare point list for each ayah; page 3+ uses SVG path data. Both are
 * normalised to path data here.
 */

const CDN_BASE =
  process.env.MUSHAF_ARTWORK_BASE?.replace(/\/$/, "") ??
  "https://cdn.quran.ws/svg/pages/v1.1.1/hafs-kfqc";

const PAGE_MIN = 1;
const PAGE_MAX = 604;
const CACHE_TTL_MS = 6 * 60 * 60 * 1000;
const CACHE_MAX_PAGES = 8;

export interface MushafAyahPolygon {
  surahNumber: number;
  ayahNumber: number;
  /** SVG path data in the page's own coordinate space. */
  path: string;
}

export interface MushafInk {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface MushafArtwork {
  page: number;
  viewBox: string;
  x: number;
  y: number;
  width: number;
  height: number;
  /** Union of the ayah hit polygons: the real ink, not the declared box. */
  ink: MushafInk | null;
  svg: string;
  polygons: MushafAyahPolygon[];
  source: {
    name: string;
    edition: string;
    licence: string;
    url: string;
  };
}

interface CacheEntry {
  value: MushafArtwork;
  loadedAt: number;
}

const cache = new Map<number, CacheEntry>();

function isValidPage(page: number): boolean {
  return Number.isInteger(page) && page >= PAGE_MIN && page <= PAGE_MAX;
}

function pageFile(page: number): string {
  return String(page).padStart(3, "0");
}

function parseViewBox(svg: string): { x: number; y: number; width: number; height: number } {
  const match = svg.match(/viewBox\s*=\s*"([^"]+)"/);
  if (!match) return { x: 0, y: 0, width: 345, height: 550 };
  const parts = match[1]!.trim().split(/[\s,]+/).map(Number);
  if (parts.length !== 4 || parts.some((value) => !Number.isFinite(value))) {
    return { x: 0, y: 0, width: 345, height: 550 };
  }
  return { x: parts[0]!, y: parts[1]!, width: parts[2]!, height: parts[3]! };
}

/** Convert either JSON polygon shape (point list or path data) to path data. */
export function polygonToPath(polygon: string): string {
  const trimmed = polygon.trim();
  if (!trimmed) return "";
  if (trimmed.startsWith("M") || trimmed.startsWith("m")) return trimmed;
  const numbers = trimmed.match(/-?\d+(?:\.\d+)?/g)?.map(Number) ?? [];
  const points: string[] = [];
  for (let index = 0; index + 1 < numbers.length; index += 2) {
    points.push(`${numbers[index]} ${numbers[index + 1]}`);
  }
  return points.length >= 3 ? `M ${points.join(" L ")} Z` : "";
}

/**
 * Bounding box of a polygon, in either JSON shape. Pairing every number as
 * `x, y` is safe for a box because the path commands carry no coordinates.
 */
function polygonBounds(path: string): MushafInk | null {
  const numbers = path.match(/-?\d+(?:\.\d+)?/g)?.map(Number) ?? [];
  if (numbers.length < 4) return null;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (let index = 0; index + 1 < numbers.length; index += 2) {
    const x = numbers[index]!;
    const y = numbers[index + 1]!;
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
  if (!Number.isFinite(minX) || !Number.isFinite(minY)) return null;
  return { x: minX, y: minY, width: maxX - minX, height: maxY - minY };
}

function unionInk(boxes: MushafInk[]): MushafInk | null {
  if (boxes.length === 0) return null;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const box of boxes) {
    minX = Math.min(minX, box.x);
    minY = Math.min(minY, box.y);
    maxX = Math.max(maxX, box.x + box.width);
    maxY = Math.max(maxY, box.y + box.height);
  }
  return { x: minX, y: minY, width: maxX - minX, height: maxY - minY };
}

async function fetchText(url: string): Promise<string> {
  const response = await fetch(url, {
    signal: AbortSignal.timeout(20_000),
    headers: { accept: "image/svg+xml,application/json" },
  });
  if (!response.ok) {
    throw new Error(`artwork ${response.status} for ${url}`);
  }
  return response.text();
}

export async function loadMushafArtwork(page: number): Promise<MushafArtwork> {
  if (!isValidPage(page)) {
    throw new Error("invalid-page");
  }

  const cached = cache.get(page);
  if (cached && Date.now() - cached.loadedAt < CACHE_TTL_MS) {
    // Refresh LRU position.
    cache.delete(page);
    cache.set(page, cached);
    return cached.value;
  }

  const base = `${CDN_BASE}/${pageFile(page)}`;
  const [svg, rawJson] = await Promise.all([
    fetchText(`${base}.svg`),
    fetchText(`${base}.json`),
  ]);

  const parsed = JSON.parse(rawJson) as Array<{
    surahNumber?: number;
    ayahNumber?: number;
    polygon?: string;
  }>;

  const polygons: MushafAyahPolygon[] = [];
  const inkBoxes: MushafInk[] = [];
  for (const row of parsed) {
    const path = polygonToPath(row.polygon ?? "");
    if (!path) continue;
    if (!Number.isFinite(row.surahNumber) || !Number.isFinite(row.ayahNumber)) continue;
    polygons.push({
      surahNumber: row.surahNumber!,
      ayahNumber: row.ayahNumber!,
      path,
    });
    const bounds = polygonBounds(path);
    if (bounds) inkBoxes.push(bounds);
  }

  const box = parseViewBox(svg);
  const value: MushafArtwork = {
    page,
    viewBox: `${box.x} ${box.y} ${box.width} ${box.height}`,
    x: box.x,
    y: box.y,
    width: box.width,
    height: box.height,
    ink: unionInk(inkBoxes),
    svg,
    polygons,
    source: {
      name: "King Fahd Glorious Qur'an Printing Complex",
      edition: "Madinah muṣḥaf, Ḥafṣ, 1441 AH",
      licence:
        "KFGQPC permits free use in websites and software worldwide; ayah hit layer CC BY 4.0 (attribution waived in products).",
      url: "https://github.com/quran-ws/quran-svg",
    },
  };

  cache.set(page, { value, loadedAt: Date.now() });
  while (cache.size > CACHE_MAX_PAGES) {
    const oldest = cache.keys().next().value;
    if (oldest === undefined) break;
    cache.delete(oldest);
  }

  return value;
}

export const MUSHAF_ARTWORK_SOURCE = {
  name: "King Fahd Glorious Qur'an Printing Complex",
  edition: "Madinah muṣḥaf, Ḥafṣ, 1441 AH",
  licence:
    "KFGQPC permits free use in websites and software worldwide; ayah hit layer CC BY 4.0 (attribution waived in products).",
  url: "https://github.com/quran-ws/quran-svg",
};
