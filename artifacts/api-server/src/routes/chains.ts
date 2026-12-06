import { Router, type IRouter, type Request } from "express";
import { pool, graphPool } from "@workspace/db";
import ELK from "elkjs/lib/elk.bundled.js";
import { findNarratorById } from "../data/narrators.js";
import { PERSON_DATES, PEOPLE_META, EDGE_EVIDENCE } from "../data/people.js";

/**
 * Task J: meaning-group chain graph.
 *
 * One graph per meaning group (not per single chain). Narrators are merged by
 * corpus id, edges carry how many routes use them, and the Prophet is added
 * only above a Companion root. Every count in this response is computed from
 * the chain rows in the imported hadith-kg corpus (`kg_sanads` /
 * `kg_sanad_rawis`); nothing is inferred from a model.
 */

const router: IRouter = Router();
const elk = new ELK();

const SUMMARY_NODE_LIMIT = 300;
const SUMMARY_KEEP = 90;
const ELK_MAX_NODES = 450;
const DEFAULT_MAX_FULL = 1200;
const RAW_TTL_MS = 10 * 60 * 1000;
const LAYOUT_TTL_MS = 15 * 60 * 1000;
const RAW_CACHE_MAX = 6;
const LAYOUT_CACHE_MAX = 24;

const COMPUTED_FROM = "computed from chains in this corpus (hadith-kg)";

interface RouteRow {
  id: number;
  hadith_id: number;
  hukum: string;
  length: number;
  book_id: number | null;
  number: string;
  book_name: string | null;
  author_name: string | null;
}

interface PositionRow {
  sanad_id: number;
  pos: number;
  rawi_id: number;
}

interface PathRow {
  sanad_id: number;
  path: string;
}

interface NarratorRow {
  id: number;
  name: string;
  nickname: string;
  tabaqa: number | null;
  rank: string;
  is_companion: boolean;
  is_stub: boolean;
  birth_year: number | null;
  death_year: number | null;
  curated_id: string | null;
}

interface GroupData {
  groupId: number;
  routes: RouteRow[];
  positionsBySanad: Map<number, PositionRow[]>;
  narrators: Map<number, NarratorRow>;
  loadedAt: number;
}

interface GNode {
  id: string;
  narratorId: number | null;
  label: string;
  fullName: string;
  generation: number | null;
  isCompanion: boolean;
  isCompiler: boolean;
  isProphet: boolean;
  isStub: boolean;
  rank: string;
  routeCount: number;
  books: string[];
  curatedId: string | null;
  tier: string | null;
  honorific: string | null;
  bornAH: number | null;
  diedAH: number | null;
  x: number;
  y: number;
  width: number;
  height: number;
}

interface GEdge {
  id: string;
  source: string;
  target: string;
  routeCount: number;
  hadithCount: number;
  sampleRouteIds: number[];
  evidence: {
    tier: "attested" | "listed" | "likely" | "possible" | "impossible" | "disputed" | "insufficient";
    label: string;
    source: string | null;
    confidence: "high" | "medium" | "low" | null;
  };
  lifespans: {
    student: { bornAH: number | null; diedAH: number | null };
    teacher: { bornAH: number | null; diedAH: number | null };
    window: { fromAH: number; toAH: number; fromCE: number; toCE: number } | null;
  };
  mudallis: {
    flagged: boolean;
    advisory: string;
  } | null;
}

interface RouteSummary {
  id: number;
  hadithId: number;
  bookId: number | null;
  bookName: string;
  number: string;
  compiler: string;
  companionRoot: string;
  complete: boolean;
  hukum: string;
  length: number;
  names: { id: number | null; label: string; stub: boolean }[];
}

interface WeakLink {
  id: string;
  label: string;
  rank: string;
  severity: string;
  routeCount: number;
}

interface GraphPayload {
  mapped: true;
  mapping: {
    ourHadithId: number;
    kgHadithId: number;
    kgGroupId: number;
    method: string;
    confidence: number;
    verified: boolean;
  };
  group: {
    id: number;
    routeCount: number;
    hadithCount: number;
    narratorCount: number;
    bookCount: number;
    companionRootCount: number;
  };
  facts: {
    classification: { term: string; label: string; count: number };
    generationCounts: { generation: number | null; narrators: number; routes: number }[];
    madar: { id: string; label: string; routeCount: number }[];
    corroboration: { id: string; label: string; routeCount: number }[];
    weakestLinks: WeakLink[];
    incompleteRoutes: number;
    computedFrom: string;
  };
  prophetBanner: {
    label: string;
    companionCount: number;
    seerahUrl: string;
    connector: string | null;
    note: string;
    path: string;
  } | null;
  nodes: GNode[];
  edges: GEdge[];
  routes: RouteSummary[];
  routesTotal: number;
  routesOffset: number;
  routesLimit: number;
  books: { id: number; name: string; count: number }[];
  grades: { value: string; count: number }[];
  summary: boolean;
  summaryReason: string | null;
  totalNodes: number;
  totalEdges: number;
  hiddenNodes: number;
  hiddenRoutes: number;
  focus: number | null;
  layout: string;
  fromCache: boolean;
  generatedAt: string;
}

const rawCache = new Map<number, GroupData>();
const layoutCache = new Map<string, { at: number; payload: GraphPayload }>();

function evictOldest<K, V extends { loadedAt?: number; at?: number }>(map: Map<K, V>, max: number): void {
  while (map.size > max) {
    const key = map.keys().next().value as K;
    map.delete(key);
  }
}

function weakSeverity(rank: string): string | null {
  const text = rank || "";
  if (/كذاب|وضاع|مكذوب|يضع الحديث/.test(text)) return "fabrication";
  if (/متروك|ماترك/.test(text)) return "abandoned";
  if (/منكر/.test(text)) return "munkar";
  if (/مجهول/.test(text)) return "unknown";
  if (/ضعيف|ضعف/.test(text)) return "weak";
  if (/لين|سيئ الحفظ|مضطرب|مدلس/.test(text)) return "soft";
  return null;
}

function classify(routeCount: number): { term: string; label: string; count: number } {
  if (routeCount === 0) {
    return { term: "none", label: "No routes match this filter", count: 0 };
  }
  if (routeCount === 1) {
    return { term: "gharib", label: "Gharib — one route in this corpus", count: routeCount };
  }
  if (routeCount === 2) {
    return { term: "aziz", label: "Aziz — two routes in this corpus", count: routeCount };
  }
  return { term: "mashhur", label: "Mashhur — three or more routes in this corpus", count: routeCount };
}

async function loadGroup(groupId: number): Promise<GroupData> {
  const cached = rawCache.get(groupId);
  if (cached && Date.now() - cached.loadedAt < RAW_TTL_MS) {
    return cached;
  }

  const [routesRes, pathsRes] = await Promise.all([
    graphPool.query<RouteRow>(
      `SELECT s.id, s.hadith_id, COALESCE(s.hukum, '') AS hukum, COALESCE(s.length, 0) AS length,
              h.book_id, h.number, b.name AS book_name, COALESCE(b.author_name, '') AS author_name
         FROM kg_sanads s
         JOIN kg_hadiths h ON h.id = s.hadith_id
         LEFT JOIN kg_books b ON b.id = h.book_id
        WHERE s.group_id = $1
        ORDER BY s.id`,
      [groupId],
    ),
    graphPool.query<PathRow>(
      `SELECT p.sanad_id, p.path
         FROM kg_route_paths p
         JOIN kg_sanads s ON s.id = p.sanad_id
        WHERE s.group_id = $1`,
      [groupId],
    ),
  ]);

  const positionsBySanad = new Map<number, PositionRow[]>();
  for (const row of pathsRes.rows) {
    // The path is stored from compiler (pos 0) toward the Companion.
    const ids = row.path.split(",").map((value) => Number.parseInt(value, 10)).filter(Number.isFinite);
    positionsBySanad.set(
      row.sanad_id,
      ids.map((rawiId, index) => ({ sanad_id: row.sanad_id, pos: index, rawi_id: rawiId })),
    );
  }

  const ids = [...new Set([...positionsBySanad.values()].flat().map((row) => row.rawi_id))];
  const narrators = new Map<number, NarratorRow>();
  if (ids.length > 0) {
    const narratorRes = await pool.query<NarratorRow>(
      `SELECT id, name, COALESCE(nickname, '') AS nickname, tabaqa,
              COALESCE(rank, '') AS rank, is_companion, is_stub,
              birth_year, death_year, curated_id
         FROM narrators WHERE id = ANY($1::int[])`,
      [ids],
    );
    for (const narrator of narratorRes.rows) narrators.set(narrator.id, narrator);
  }

  const data: GroupData = {
    groupId,
    routes: routesRes.rows,
    positionsBySanad,
    narrators,
    loadedAt: Date.now(),
  };
  rawCache.set(groupId, data);
  evictOldest(rawCache, RAW_CACHE_MAX);
  return data;
}

function nodeLabel(narrator: NarratorRow | undefined, fallbackId: number): string {
  if (!narrator) return `Narrator ${fallbackId}`;
  return narrator.nickname || narrator.name || `Narrator ${fallbackId}`;
}

function nodeWidth(label: string): number {
  return Math.min(280, Math.max(140, label.length * 9 + 40));
}

interface BuildOptions {
  book: number | null;
  grade: string | null;
}

interface BuiltGraph {
  nodes: GNode[];
  edges: GEdge[];
  routes: RouteSummary[];
  allRouteCount: number;
  books: { id: number; name: string; count: number }[];
  grades: { value: string; count: number }[];
  facts: GraphPayload["facts"];
  group: GraphPayload["group"];
  prophetBanner: GraphPayload["prophetBanner"];
}

function buildGraph(data: GroupData, options: BuildOptions): BuiltGraph {
  const bookFilter = options.book;
  const gradeFilter = options.grade?.toLowerCase() ?? null;
  const allRouteCount = data.routes.length;

  const routes = data.routes.filter((route) => {
    if (bookFilter !== null && route.book_id !== bookFilter) return false;
    if (gradeFilter && !route.hukum.toLowerCase().includes(gradeFilter)) return false;
    return true;
  });

  const nodes = new Map<string, GNode>();
  const edges = new Map<string, GEdge>();
  const routeSummaries: RouteSummary[] = [];
  const bookCounts = new Map<number, { id: number; name: string; count: number }>();
  const gradeCounts = new Map<string, number>();
  const hadithIds = new Set<number>();
  const narratorsSeen = new Set<number>();
  const routeAppearances = new Map<number, number>();
  const generationNarrators = new Map<number | null, Set<number>>();
  const generationRoutes = new Map<number | null, Set<number>>();
  const companionRootRoutes = new Map<number, number>();
  let incompleteRoutes = 0;

  const ensureNode = (rawiId: number): GNode | null => {
    const key = `n${rawiId}`;
    const existing = nodes.get(key);
    if (existing) return existing;
    const narrator = data.narrators.get(rawiId);
    if (!narrator) return null;
    const label = nodeLabel(narrator, rawiId);
    const curated = narrator.curated_id ? findNarratorById(narrator.curated_id) : undefined;
    const curatedId = curated?.id ?? narrator.curated_id ?? null;
    const dateRecord = curatedId ? PERSON_DATES[curatedId] : undefined;
    const meta = curatedId ? PEOPLE_META[curatedId] : undefined;
    const isCompanion = narrator.is_companion || narrator.tabaqa === 1;
    const node: GNode = {
      id: key,
      narratorId: rawiId,
      label,
      fullName: narrator.name,
      generation: narrator.tabaqa,
      isCompanion,
      isCompiler: false,
      isProphet: false,
      isStub: narrator.is_stub,
      rank: narrator.rank,
      routeCount: 0,
      books: [],
      curatedId,
      tier: curated?.tier ?? (isCompanion ? "companion" : null),
      honorific:
        curated?.honorific ??
        (isCompanion ? "رضي الله عنه" : null),
      bornAH: dateRecord?.birth?.from ?? narrator.birth_year ?? null,
      diedAH: dateRecord?.death?.from ?? narrator.death_year ?? null,
      x: 0,
      y: 0,
      width: nodeWidth(label),
      height: 48,
    };
    void meta;
    nodes.set(key, node);
    return node;
  };

  const addEdge = (teacherId: number, studentId: number, routeId: number, hadithId: number): void => {
    const source = `n${teacherId}`;
    const target = `n${studentId}`;
    const key = `${source}->${target}`;
    const existing = edges.get(key);
    if (existing) {
      existing.routeCount += 1;
      if (!existing.sampleRouteIds.includes(routeId)) {
        if (existing.sampleRouteIds.length < 5) existing.sampleRouteIds.push(routeId);
        // hadith count is maintained below through a set, not array length.
      }
      edgeHadiths.get(key)?.add(hadithId);
      return;
    }
    edgeHadiths.set(key, new Set([hadithId]));
    edges.set(key, {
      id: key,
      source,
      target,
      routeCount: 1,
      hadithCount: 1,
      sampleRouteIds: [routeId],
      evidence: {
        tier: "insufficient",
        label: "Insufficient data",
        source: null,
        confidence: null,
      },
      lifespans: {
        student: { bornAH: null, diedAH: null },
        teacher: { bornAH: null, diedAH: null },
        window: null,
      },
      mudallis: null,
    });
  };
  const edgeHadiths = new Map<string, Set<number>>();

  for (const route of routes) {
    const positions = data.positionsBySanad.get(route.id) ?? [];
    hadithIds.add(route.hadith_id);
    bookCounts.set(route.book_id ?? 0, {
      id: route.book_id ?? 0,
      name: route.book_name ?? (route.book_id ? `Book ${route.book_id}` : "Unknown book"),
      count: (bookCounts.get(route.book_id ?? 0)?.count ?? 0) + 1,
    });
    const gradeValue = route.hukum.trim();
    if (gradeValue) gradeCounts.set(gradeValue, (gradeCounts.get(gradeValue) ?? 0) + 1);

    const ordered = [...positions].sort((a, b) => a.pos - b.pos);
    const routeNodes = ordered
      .map((position) => ensureNode(position.rawi_id))
      .filter((node): node is GNode => node !== null);

    if (routeNodes.length === 0) {
      incompleteRoutes += 1;
      routeSummaries.push({
        id: route.id,
        hadithId: route.hadith_id,
        bookId: route.book_id,
        bookName: route.book_name ?? (route.book_id ? `Book ${route.book_id}` : "Unknown book"),
        number: route.number,
        compiler: "—",
        companionRoot: "—",
        complete: false,
        hukum: route.hukum,
        length: route.length,
        names: [],
      });
      continue;
    }

    const compiler = routeNodes[0];
    compiler.isCompiler = true;
    const root = routeNodes[routeNodes.length - 1];
    const complete = root.isCompanion;

    for (const node of routeNodes) {
      node.routeCount += 1;
      narratorsSeen.add(node.narratorId as number);
      routeAppearances.set(node.narratorId as number, (routeAppearances.get(node.narratorId as number) ?? 0) + 1);
      if (!node.books.includes(route.book_name ?? "")) {
        const book = route.book_name ?? (route.book_id ? `Book ${route.book_id}` : "Unknown book");
        if (!node.books.includes(book)) node.books.push(book);
      }
      const generation = node.generation;
      if (!generationNarrators.has(generation)) generationNarrators.set(generation, new Set());
      generationNarrators.get(generation)?.add(node.narratorId as number);
      if (!generationRoutes.has(generation)) generationRoutes.set(generation, new Set());
      generationRoutes.get(generation)?.add(route.id);
    }

    if (complete) {
      companionRootRoutes.set(root.narratorId as number, (companionRootRoutes.get(root.narratorId as number) ?? 0) + 1);
    } else {
      incompleteRoutes += 1;
    }

    // Position 0 is the compiler; ascending positions go toward the Companion,
    // so the teacher of pos i is pos i+1.
    for (let index = 0; index < ordered.length - 1; index += 1) {
      const student = ordered[index];
      const teacher = ordered[index + 1];
      if (!student || !teacher) continue;
      addEdge(teacher.rawi_id, student.rawi_id, route.id, route.hadith_id);
    }

    routeSummaries.push({
      id: route.id,
      hadithId: route.hadith_id,
      bookId: route.book_id,
      bookName: route.book_name ?? (route.book_id ? `Book ${route.book_id}` : "Unknown book"),
      number: route.number,
      compiler: compiler.label,
      companionRoot: root.label,
      complete,
      hukum: route.hukum,
      length: route.length,
      // Display order follows transmission: Companion down to compiler.
      names: [...routeNodes].reverse().map((node) => ({
        id: node.narratorId,
        label: node.label,
        stub: node.isStub,
      })),
    });
  }

  // Prophet is added only above confirmed Companion roots.
  if (companionRootRoutes.size > 0) {
    const prophet: GNode = {
      id: "prophet",
      narratorId: null,
      label: "Messenger of Allah ﷺ",
      fullName: "Messenger of Allah ﷺ",
      generation: 0,
      isCompanion: false,
      isCompiler: false,
      isProphet: true,
      isStub: false,
      rank: "",
      routeCount: [...companionRootRoutes.values()].reduce((sum, value) => sum + value, 0),
      books: [],
      curatedId: "prophet",
      tier: "prophet",
      honorific: "ﷺ",
      bornAH: -53,
      diedAH: 11,
      x: 0,
      y: 0,
      width: 200,
      height: 48,
    };
    nodes.set("prophet", prophet);
    for (const [companionId, count] of companionRootRoutes) {
      const key = `prophet->n${companionId}`;
      const companion = nodes.get(`n${companionId}`);
      edges.set(key, {
        id: key,
        source: "prophet",
        target: `n${companionId}`,
        routeCount: count,
        hadithCount: count,
        sampleRouteIds: [],
        evidence: {
          tier: "listed",
          label: "Listed in the imported chain",
          source:
            "The imported chain in this corpus places this Companion directly below the Prophet ﷺ. The graph does not store the connector wording.",
          confidence: "medium",
        },
        lifespans: {
          student: {
            bornAH: companion?.bornAH ?? null,
            diedAH: companion?.diedAH ?? null,
          },
          teacher: { bornAH: -53, diedAH: 11 },
          window: null,
        },
        mudallis: null,
      });
    }
  }

  const ahToCe = (ah: number): number => Math.floor(622 + ah - ah / 33.7);
  const EDGE_LABELS: Record<string, string> = {
    attested: "Attested hearing",
    listed: "Listed teacher/student",
    likely: "Likely meeting",
    possible: "Possible meeting",
    impossible: "Impossible",
    disputed: "Disputed",
    insufficient: "Insufficient data",
  };
  const MIN_HEARING_AGE = 5;

  for (const edge of edges.values()) {
    const set = edgeHadiths.get(edge.id);
    if (set) edge.hadithCount = set.size;
    const teacher = nodes.get(edge.source);
    const student = nodes.get(edge.target);
    if (!teacher || !student) continue;

    edge.lifespans = {
      student: { bornAH: student.bornAH, diedAH: student.diedAH },
      teacher: { bornAH: teacher.bornAH, diedAH: teacher.diedAH },
      window: null,
    };

    // The Prophet-to-Companion root edge keeps the banner label set above.
    if (!teacher.isProphet) {
      const curatedKey =
        student.curatedId && teacher.curatedId
          ? `${student.curatedId}>${teacher.curatedId}`
          : null;
      const curatedEdge = curatedKey ? EDGE_EVIDENCE[curatedKey] : undefined;

      if (curatedEdge) {
        edge.evidence = {
          tier: curatedEdge.tier,
          label: EDGE_LABELS[curatedEdge.tier] ?? curatedEdge.tier,
          source: curatedEdge.source,
          confidence: "high",
        };
      } else if (student.bornAH != null && teacher.diedAH != null) {
        const start = student.bornAH + MIN_HEARING_AGE;
        const end = Math.min(
          student.diedAH ?? Number.POSITIVE_INFINITY,
          teacher.diedAH,
        );
        if (student.diedAH != null && start > end) {
          edge.evidence = {
            tier: "impossible",
            label: EDGE_LABELS.impossible,
            source:
              "Computed from the imported narrator years: the student could not reach the minimum hearing age within the teacher's life, or died before the teacher was born.",
            confidence: "low",
          };
        } else {
          const span = end - start;
          edge.lifespans.window = {
            fromAH: start,
            toAH: end,
            fromCE: ahToCe(start),
            toCE: ahToCe(end),
          };
          edge.evidence = {
            tier: span >= 10 ? "likely" : "possible",
            label: EDGE_LABELS[span >= 10 ? "likely" : "possible"],
            source:
              "Lifespan overlap computed from the imported narrator years (hadith-kg). No hearing wording is stored for this edge, so the meeting is not proven.",
            confidence: "low",
          };
        }
      } else {
        edge.evidence = {
          tier: "insufficient",
          label: EDGE_LABELS.insufficient,
          source:
            "The sourced record is missing the student's birth year or the teacher's death year; no verdict is asserted.",
          confidence: null,
        };
      }
    }

    // Advisory only: a mudallis in the teacher position flags the link, but it
    // never changes a hadith grade.
    if (/مدلس|تدليس/.test(teacher.rank)) {
      edge.mudallis = {
        flagged: true,
        advisory:
          "This teacher is recorded as a mudallis. The flag is advisory only and never changes a grade; check the transmission wording in the source isnad.",
      };
    }
  }

  const madar = [...nodes.values()]
    .filter((node) => !node.isProphet && !node.isCompiler)
    .sort((a, b) => b.routeCount - a.routeCount)
    .slice(0, 5)
    .map((node) => ({ id: node.id, label: node.label, routeCount: node.routeCount }));

  const weakest = [...nodes.values()]
    .filter((node) => !node.isProphet)
    .map((node) => ({ node, severity: weakSeverity(node.rank) }))
    .filter((entry): entry is { node: GNode; severity: string } => entry.severity !== null)
    .sort((a, b) => b.node.routeCount - a.node.routeCount)
    .slice(0, 5)
    .map(({ node, severity }) => ({
      id: node.id,
      label: node.label,
      rank: node.rank,
      severity,
      routeCount: node.routeCount,
    }));

  const generationCounts = [...generationNarrators.entries()]
    .map(([generation, narrators]) => ({
      generation,
      narrators: narrators.size,
      routes: generationRoutes.get(generation)?.size ?? 0,
    }))
    .sort((a, b) => (a.generation ?? 99) - (b.generation ?? 99));

  const corroboration = [...companionRootRoutes.entries()]
    .map(([id, count]) => {
      const node = nodes.get(`n${id}`);
      return { id: `n${id}`, label: node?.label ?? `Narrator ${id}`, routeCount: count };
    })
    .sort((a, b) => b.routeCount - a.routeCount);

  return {
    nodes: [...nodes.values()],
    edges: [...edges.values()],
    routes: routeSummaries,
    allRouteCount,
    books: [...bookCounts.values()].sort((a, b) => b.count - a.count),
    grades: [...gradeCounts.entries()]
      .map(([value, count]) => ({ value, count }))
      .sort((a, b) => b.count - a.count),
    facts: {
      classification: classify(routes.length),
      generationCounts,
      madar,
      corroboration,
      weakestLinks: weakest,
      incompleteRoutes,
      computedFrom: COMPUTED_FROM,
    },
    group: {
      id: data.groupId,
      routeCount: routes.length,
      hadithCount: hadithIds.size,
      narratorCount: narratorsSeen.size,
      bookCount: bookCounts.size,
      companionRootCount: companionRootRoutes.size,
    },
    prophetBanner:
      companionRootRoutes.size > 0
        ? {
            label: "Messenger of Allah ﷺ",
            companionCount: companionRootRoutes.size,
            seerahUrl: "/seerah",
            connector: null,
            note:
              "The imported chain graph places these Companions directly below the Messenger of Allah ﷺ. The graph does not store the connector wording, so none is invented here; open the hadith's isnad to read the source wording.",
            path: "Messenger of Allah ﷺ → Companion(s) → later narrators",
          }
        : null,
  };
}

function selectSummary(
  graph: BuiltGraph,
  focus: number | null,
  keep: number,
): { nodes: GNode[]; edges: GEdge[]; hiddenNodes: number } {
  const chosen = new Set<string>();
  const add = (node: GNode | undefined): void => {
    if (node) chosen.add(node.id);
  };

  add(graph.nodes.find((node) => node.isProphet));
  for (const node of graph.nodes.filter((n) => n.isCompanion || n.isCompiler)) add(node);
  for (const madar of graph.facts.madar) add(graph.nodes.find((node) => node.id === madar.id));
  for (const weak of graph.facts.weakestLinks) add(graph.nodes.find((node) => node.id === weak.id));
  if (focus !== null) {
    const focusNode = graph.nodes.find((node) => node.narratorId === focus);
    add(focusNode);
    if (focusNode) {
      for (const edge of graph.edges) {
        if (edge.source === focusNode.id) add(graph.nodes.find((node) => node.id === edge.target));
        if (edge.target === focusNode.id) add(graph.nodes.find((node) => node.id === edge.source));
      }
    }
  }
  for (const node of [...graph.nodes].sort((a, b) => b.routeCount - a.routeCount)) {
    if (chosen.size >= keep) break;
    add(node);
  }

  const nodes = graph.nodes.filter((node) => chosen.has(node.id));
  const ids = new Set(nodes.map((node) => node.id));
  const edges = graph.edges.filter((edge) => ids.has(edge.source) && ids.has(edge.target));
  return { nodes, edges, hiddenNodes: graph.nodes.length - nodes.length };
}

function tierLayout(nodes: GNode[], edges: GEdge[]): void {
  const generations = nodes
    .filter((node) => !node.isProphet && node.generation !== null)
    .map((node) => node.generation as number);
  const maxGeneration = generations.length > 0 ? Math.max(...generations) : 0;
  const rows = new Map<number, GNode[]>();
  for (const node of nodes) {
    // Prophet sits above the Companions; later generations sit lower.
    const row = node.isProphet ? maxGeneration + 1 : maxGeneration - (node.generation ?? maxGeneration);
    const list = rows.get(row) ?? [];
    list.push(node);
    rows.set(row, list);
  }
  const orderedRows = [...rows.keys()].sort((a, b) => b - a);
  let y = 0;
  for (const row of orderedRows) {
    const rowNodes = rows.get(row) ?? [];
    rowNodes.sort((a, b) => b.routeCount - a.routeCount || a.label.localeCompare(b.label));
    const totalWidth = rowNodes.reduce((sum, node) => sum + node.width + 40, 0);
    let x = Math.max(0, (1400 - totalWidth) / 2);
    for (const node of rowNodes) {
      node.x = x;
      node.y = y;
      x += node.width + 40;
    }
    y += 140;
  }
  void edges;
}

async function elkLayout(nodes: GNode[], edges: GEdge[]): Promise<number> {
  const response = await elk.layout({
    id: "root",
    layoutOptions: {
      "elk.algorithm": "layered",
      "elk.direction": "DOWN",
      "elk.edgeRouting": "ORTHOGONAL",
      "elk.spacing.nodeNode": "28",
      "elk.layered.spacing.nodeNodeBetweenLayers": "64",
      "elk.layered.nodePlacement.strategy": "NETWORK_SIMPLEX",
    },
    children: nodes.map((node) => ({ id: node.id, width: node.width, height: node.height })),
    edges: edges.map((edge) => ({ id: edge.id, sources: [edge.source], targets: [edge.target] })),
  });
  const byId = new Map<string, GNode>(nodes.map((node) => [node.id, node]));
  let maxX = 0;
  for (const child of response.children ?? []) {
    const node = byId.get(child.id);
    if (!node) continue;
    node.x = child.x ?? 0;
    node.y = child.y ?? 0;
    maxX = Math.max(maxX, node.x + node.width);
  }
  return maxX;
}

function parseIntParam(value: unknown): number | null {
  if (typeof value !== "string" || value.trim() === "") return null;
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) ? parsed : null;
}

async function resolveMapping(collectionId: string, number: string): Promise<{
  ourHadithId: number;
  mapping: {
    ourHadithId: number;
    kgHadithId: number;
    kgGroupId: number;
    method: string;
    confidence: number;
    verified: boolean;
  };
} | null> {
  const { rows } = await pool.query<{
    our_hadith_id: number;
    kg_hadith_id: number;
    kg_group_id: number;
    method: string;
    confidence: number;
    verified: boolean;
  }>(
    `SELECT m.our_hadith_id, m.kg_hadith_id, m.kg_group_id, m.method, m.confidence, m.verified
       FROM hadith_kg_map m
       JOIN hadiths h ON h.id = m.our_hadith_id
      WHERE h.collection_id = $1 AND h.hadith_number = $2
      LIMIT 1`,
    [collectionId, number],
  );
  const row = rows[0];
  if (!row) return null;
  return {
    ourHadithId: row.our_hadith_id,
    mapping: {
      ourHadithId: row.our_hadith_id,
      kgHadithId: row.kg_hadith_id,
      kgGroupId: row.kg_group_id,
      method: row.method,
      confidence: row.confidence,
      verified: row.verified,
    },
  };
}

function parseGraphQuery(req: Request): {
  mode: "summary" | "full";
  book: number | null;
  grade: string | null;
  focus: number | null;
  maxNodes: number;
  routesOffset: number;
  routesLimit: number;
} {
  const mode = req.query.mode === "full" ? "full" : "summary";
  const book = parseIntParam(req.query.book);
  const gradeRaw = typeof req.query.grade === "string" ? req.query.grade.trim() : "";
  const focus = parseIntParam(req.query.focus);
  const maxNodes = Math.min(4000, Math.max(50, parseIntParam(req.query.maxNodes) ?? DEFAULT_MAX_FULL));
  const routesOffset = Math.max(0, parseIntParam(req.query.routesOffset) ?? 0);
  const routesLimit = Math.min(1000, Math.max(1, parseIntParam(req.query.routesLimit) ?? 200));
  return { mode, book, grade: gradeRaw || null, focus, maxNodes, routesOffset, routesLimit };
}

async function buildPayload(
  mapping: NonNullable<Awaited<ReturnType<typeof resolveMapping>>>["mapping"],
  query: ReturnType<typeof parseGraphQuery>,
): Promise<GraphPayload> {
  const data = await loadGroup(mapping.kgGroupId);
  const graph = buildGraph(data, { book: query.book, grade: query.grade });

  const totalNodes = graph.nodes.length;
  const totalEdges = graph.edges.length;
  let summary = false;
  let summaryReason: string | null = null;
  let selectedNodes = graph.nodes;
  let selectedEdges = graph.edges;

  if (query.mode === "full") {
    if (totalNodes > query.maxNodes) {
      summary = true;
      summaryReason = "too-large";
      const limited = selectSummary(graph, query.focus, query.maxNodes);
      selectedNodes = limited.nodes;
      selectedEdges = limited.edges;
    }
  } else if (totalNodes > SUMMARY_NODE_LIMIT) {
    summary = true;
    summaryReason = "above-threshold";
    const limited = selectSummary(graph, query.focus, SUMMARY_KEEP);
    selectedNodes = limited.nodes;
    selectedEdges = limited.edges;
  } else {
    // Small groups still default to the complete graph.
    selectedNodes = graph.nodes;
    selectedEdges = graph.edges;
  }

  let layout: string;
  if (selectedNodes.length <= ELK_MAX_NODES) {
    layout = "elk-layered";
    await elkLayout(selectedNodes, selectedEdges);
  } else {
    layout = "tier-layered";
    tierLayout(selectedNodes, selectedEdges);
  }

  const keptIds = new Set(selectedNodes.map((node) => node.id));
  const routes = graph.routes.slice(query.routesOffset, query.routesOffset + query.routesLimit);

  return {
    mapped: true,
    mapping,
    group: graph.group,
    facts: graph.facts,
    prophetBanner: graph.prophetBanner,
    nodes: selectedNodes,
    edges: selectedEdges,
    routes,
    routesTotal: graph.routes.length,
    routesOffset: query.routesOffset,
    routesLimit: query.routesLimit,
    books: graph.books,
    grades: graph.grades,
    summary,
    summaryReason,
    totalNodes,
    totalEdges,
    hiddenNodes: totalNodes - keptIds.size,
    hiddenRoutes: graph.allRouteCount - graph.routes.length,
    focus: query.focus,
    layout,
    fromCache: false,
    generatedAt: new Date().toISOString(),
  };
}

function cacheKey(
  mapping: { kgGroupId: number },
  query: ReturnType<typeof parseGraphQuery>,
): string {
  return [
    mapping.kgGroupId,
    query.mode,
    query.book ?? "",
    query.grade ?? "",
    query.focus ?? "",
    query.maxNodes,
    query.routesOffset,
    query.routesLimit,
  ].join(":");
}

router.get("/hadith/:collectionId/:number/chains", async (req, res): Promise<void> => {
  const collectionId = req.params.collectionId ?? "";
  const number = req.params.number ?? "";
  try {
    const resolved = await resolveMapping(collectionId, number);
    if (!resolved) {
      res.status(404).json({
        mapped: false,
        reason: "no-mapping",
        message: "This hadith has no meaning-group mapping in the imported corpus yet.",
      });
      return;
    }

    const query = parseGraphQuery(req);
    const key = cacheKey(resolved.mapping, query);
    const cached = layoutCache.get(key);
    if (cached && Date.now() - cached.at < LAYOUT_TTL_MS) {
      res.json({ ...cached.payload, fromCache: true });
      return;
    }

    const payload = await buildPayload(resolved.mapping, query);
    layoutCache.set(key, { at: Date.now(), payload });
    evictOldest(layoutCache, LAYOUT_CACHE_MAX);
    res.json(payload);
  } catch (error) {
    const code = (error as { code?: string }).code;
    if (code === "42P01") {
      res.status(503).json({
        mapped: false,
        reason: "graph-not-imported",
        message: "The chain-graph tables are not present in this database yet.",
      });
      return;
    }
    throw error;
  }
});

router.get("/hadith/:collectionId/:number/kg-map", async (req, res): Promise<void> => {
  const collectionId = req.params.collectionId ?? "";
  const number = req.params.number ?? "";
  try {
    const resolved = await resolveMapping(collectionId, number);
    if (!resolved) {
      res.json({ mapped: false, reason: "no-mapping" });
      return;
    }
    const stats = await graphPool.query<{
      routes: number;
      hadiths: number;
      books: number;
    }>(
      `SELECT COUNT(*)::int AS routes,
              COUNT(DISTINCT hadith_id)::int AS hadiths,
              COUNT(DISTINCT h.book_id)::int AS books
         FROM kg_sanads s
         JOIN kg_hadiths h ON h.id = s.hadith_id
        WHERE s.group_id = $1`,
      [resolved.mapping.kgGroupId],
    );
    res.json({
      mapped: true,
      ...resolved.mapping,
      group: stats.rows[0] ?? { routes: 0, hadiths: 0, books: 0 },
      computedFrom: COMPUTED_FROM,
    });
  } catch (error) {
    const code = (error as { code?: string }).code;
    if (code === "42P01") {
      res.json({ mapped: false, reason: "graph-not-imported" });
      return;
    }
    throw error;
  }
});

router.post("/hadith/:collectionId/:number/kg-map/report", async (req, res): Promise<void> => {
  const collectionId = req.params.collectionId ?? "";
  const number = req.params.number ?? "";
  const rawReason = typeof req.body?.reason === "string" ? req.body.reason : "";
  const reason = rawReason.trim().slice(0, 1000);
  try {
    const resolved = await resolveMapping(collectionId, number);
    if (!resolved) {
      res.status(404).json({ ok: false, error: "No mapping to report." });
      return;
    }
    await pool.query(
      `INSERT INTO hadith_kg_map_reports (our_hadith_id, kg_hadith_id, reason)
       VALUES ($1, $2, $3)`,
      [resolved.ourHadithId, resolved.mapping.kgHadithId, reason],
    );
    res.json({ ok: true });
  } catch (error) {
    const code = (error as { code?: string }).code;
    if (code === "42P01") {
      res.status(503).json({ ok: false, error: "Mapping report table is not present." });
      return;
    }
    throw error;
  }
});

export default router;
