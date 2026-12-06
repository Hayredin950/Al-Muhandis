import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useParams, useSearch } from "wouter";
import { useQuery } from "@tanstack/react-query";
import {
  Background,
  Controls,
  Handle,
  MarkerType,
  MiniMap,
  Panel,
  Position,
  ReactFlow,
  useEdgesState,
  useNodesState,
  type Edge,
  type Node,
  type NodeProps,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import {
  AlertTriangle,
  ArrowLeft,
  ChevronsDownUp,
  ChevronsUpDown,
  Download,
  ExternalLink,
  Filter,
  GitBranch,
  Info,
  Loader2,
  Maximize2,
  Search,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { hadithHref, narratorHref } from "@/lib/refs";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

const BASE_URL = import.meta.env.BASE_URL.replace(/\/$/, "");

interface ApiNode {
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
  curatedId?: string | null;
  tier?: string | null;
  honorific?: string | null;
  bornAH?: number | null;
  diedAH?: number | null;
  x: number;
  y: number;
  width: number;
  height: number;
}

interface EdgeEvidence {
  tier: "attested" | "listed" | "likely" | "possible" | "impossible" | "disputed" | "insufficient";
  label: string;
  source: string | null;
  confidence: "high" | "medium" | "low" | null;
}

interface ApiEdge {
  id: string;
  source: string;
  target: string;
  routeCount: number;
  hadithCount: number;
  sampleRouteIds: number[];
  evidence?: EdgeEvidence;
  lifespans?: {
    student: { bornAH: number | null; diedAH: number | null };
    teacher: { bornAH: number | null; diedAH: number | null };
    window: { fromAH: number; toAH: number; fromCE: number; toCE: number } | null;
  };
  mudallis?: { flagged: boolean; advisory: string } | null;
}

interface ApiRoute {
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

interface ChainsPayload {
  mapped: boolean;
  reason?: string;
  message?: string;
  mapping?: {
    kgHadithId: number;
    kgGroupId: number;
    method: string;
    confidence: number;
    verified: boolean;
  };
  group?: {
    id: number;
    routeCount: number;
    hadithCount: number;
    narratorCount: number;
    bookCount: number;
    companionRootCount: number;
  };
  facts?: {
    classification: { term: string; label: string; count: number };
    generationCounts: { generation: number | null; narrators: number; routes: number }[];
    madar: { id: string; label: string; routeCount: number }[];
    corroboration: { id: string; label: string; routeCount: number }[];
    weakestLinks: { id: string; label: string; rank: string; severity: string; routeCount: number }[];
    incompleteRoutes: number;
    computedFrom: string;
  };
  prophetBanner?: {
    label: string;
    companionCount: number;
    seerahUrl: string;
    connector: string | null;
    note: string;
    path: string;
  } | null;
  nodes: ApiNode[];
  edges: ApiEdge[];
  routes: ApiRoute[];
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

interface NarratorNodeData extends Record<string, unknown> {
  label: string;
  fullName: string;
  narratorId: number | null;
  generation: number | null;
  isCompanion: boolean;
  isCompiler: boolean;
  isProphet: boolean;
  isStub: boolean;
  rank: string;
  routeCount: number;
  books: string[];
  width: number;
}

type NarratorFlowNode = Node<NarratorNodeData, "narrator">;

const NODE_COLORS: Record<string, string> = {
  prophet: "#065f46",
  companion: "#1d4ed8",
  compiler: "#92400e",
  stub: "#6b7280",
  normal: "#334155",
};

function nodeColor(data: NarratorNodeData): string {
  if (data.isProphet) return NODE_COLORS.prophet;
  if (data.isCompanion) return NODE_COLORS.companion;
  if (data.isCompiler) return NODE_COLORS.compiler;
  if (data.isStub) return NODE_COLORS.stub;
  return NODE_COLORS.normal;
}

function NarratorNode({ data, selected }: NodeProps<NarratorFlowNode>) {
  const color = nodeColor(data);
  return (
    <div
      dir="rtl"
      className={cn(
        "rounded-xl border-2 bg-card px-3 py-2 shadow-sm transition-colors",
        selected ? "ring-2 ring-primary ring-offset-1" : "",
      )}
      style={{ width: data.width, borderColor: color }}
    >
      <Handle type="target" position={Position.Top} className="!bg-muted-foreground" />
      <div className="flex items-center justify-between gap-2" dir="ltr">
        <span className="text-[9px] font-mono uppercase tracking-wide text-muted-foreground">
          {data.isProphet ? "ROOT" : data.narratorId ? `#${data.narratorId}` : "STUB"}
        </span>
        <span
          className="rounded-full px-1.5 py-0.5 text-[9px] font-semibold text-white"
          style={{ backgroundColor: color }}
        >
          {data.isProphet ? "Prophet" : data.isCompanion ? "Companion" : data.isCompiler ? "Compiler" : data.generation != null ? `T${data.generation}` : "?"}
        </span>
      </div>
      <p className="mt-1 line-clamp-2 text-right text-[13px] font-semibold leading-tight text-foreground">
        {data.label}
      </p>
      <div className="mt-1 flex items-center justify-between text-[10px] text-muted-foreground" dir="ltr">
        <span>{data.routeCount} route{data.routeCount === 1 ? "" : "s"}</span>
        {data.isStub ? <span>no bio yet</span> : null}
      </div>
      <Handle type="source" position={Position.Bottom} className="!bg-muted-foreground" />
    </div>
  );
}

const nodeTypes = { narrator: NarratorNode };

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function downloadSvg(nodes: ApiNode[], edges: ApiEdge[], groupId: number): void {
  if (nodes.length === 0) return;
  const padding = 48;
  const minX = Math.min(...nodes.map((node) => node.x)) - padding;
  const minY = Math.min(...nodes.map((node) => node.y)) - padding;
  const maxX = Math.max(...nodes.map((node) => node.x + node.width)) + padding;
  const maxY = Math.max(...nodes.map((node) => node.y + node.height)) + padding;
  const width = Math.max(200, maxX - minX);
  const height = Math.max(200, maxY - minY);
  const byId = new Map(nodes.map((node) => [node.id, node]));

  const lines = edges
    .map((edge) => {
      const from = byId.get(edge.source);
      const to = byId.get(edge.target);
      if (!from || !to) return "";
      const x1 = from.x + from.width / 2 - minX;
      const y1 = from.y + from.height - minY;
      const x2 = to.x + to.width / 2 - minX;
      const y2 = to.y - minY;
      return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#94a3b8" stroke-width="1.5" marker-end="url(#arrow)" />`;
    })
    .join("");

  const boxes = nodes
    .map((node) => {
      const color = node.isProphet
        ? NODE_COLORS.prophet
        : node.isCompanion
          ? NODE_COLORS.companion
          : node.isCompiler
            ? NODE_COLORS.compiler
            : node.isStub
              ? NODE_COLORS.stub
              : NODE_COLORS.normal;
      const x = node.x - minX;
      const y = node.y - minY;
      const label = node.label.length > 34 ? `${node.label.slice(0, 33)}…` : node.label;
      return `<g><rect x="${x}" y="${y}" width="${node.width}" height="${node.height}" rx="10" fill="#ffffff" stroke="${color}" stroke-width="2" /><text x="${x + node.width / 2}" y="${y + 20}" text-anchor="middle" font-size="11" fill="${color}" font-family="sans-serif">${node.isProphet ? "Prophet" : node.isCompanion ? "Companion" : node.isCompiler ? "Compiler" : node.generation != null ? `T${node.generation}` : "?"}</text><text x="${x + node.width / 2}" y="${y + 36}" text-anchor="middle" font-size="13" fill="#0f172a" font-family="sans-serif" direction="rtl">${escapeXml(label)}</text></g>`;
    })
    .join("");

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"><defs><marker id="arrow" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto"><path d="M0,0 L0,6 L7,3 z" fill="#94a3b8" /></marker></defs><rect width="100%" height="100%" fill="#f8fafc" />${lines}${boxes}<text x="16" y="${height - 16}" font-size="11" fill="#64748b" font-family="sans-serif">Al-Muhandis chain graph · meaning group ${groupId} · computed from hadith-kg chains</text></svg>`;

  const blob = new Blob([svg], { type: "image/svg+xml" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `al-muhandis-chains-group-${groupId}.svg`;
  anchor.click();
  URL.revokeObjectURL(url);
}

function useChainsQuery(
  collectionId: string,
  hadithId: string,
  options: {
    mode: "summary" | "full";
    maxNodes: number;
    book: string;
    grade: string;
    focus: number | null;
    routesOffset: number;
  },
) {
  const params = new URLSearchParams();
  params.set("mode", options.mode);
  params.set("maxNodes", String(options.maxNodes));
  if (options.book) params.set("book", options.book);
  if (options.grade) params.set("grade", options.grade);
  if (options.focus != null) params.set("focus", String(options.focus));
  params.set("routesOffset", String(options.routesOffset));
  params.set("routesLimit", "50");
  const url = `${BASE_URL}/api/hadith/${encodeURIComponent(collectionId)}/${encodeURIComponent(hadithId)}/chains?${params.toString()}`;
  return useQuery<ChainsPayload>({
    queryKey: ["chains", collectionId, hadithId, options],
    queryFn: async () => {
      const response = await fetch(url);
      const body = (await response.json()) as ChainsPayload;
      if (!response.ok && body.reason !== "no-mapping") {
        throw new Error(body.message ?? "Unable to load the chain graph.");
      }
      return body;
    },
  });
}

export default function HadithChainsPage() {
  const params = useParams<{ collectionId: string; hadithId: string }>();
  const collectionId = params.collectionId ?? "";
  const hadithId = params.hadithId ?? "";
  const searchString = useSearch();
  const initialFocus = useMemo(() => {
    const value = new URLSearchParams(searchString).get("focus");
    return value && /^\d+$/.test(value) ? Number(value) : null;
  }, [searchString]);

  const [mode, setMode] = useState<"summary" | "full">("summary");
  const [maxNodes, setMaxNodes] = useState(1200);
  const [book, setBook] = useState("");
  const [grade, setGrade] = useState("");
  const [focus, setFocus] = useState<number | null>(initialFocus);
  const [routesOffset, setRoutesOffset] = useState(0);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  const [search, setSearch] = useState("");

  const { data, isLoading, isError, error, isFetching } = useChainsQuery(collectionId, hadithId, {
    mode,
    maxNodes,
    book,
    grade,
    focus,
    routesOffset,
  });

  const [nodes, setNodes, onNodesChange] = useNodesState<NarratorFlowNode>([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState<Edge>([]);
  const flowRef = useRef<{ fitView: (options?: unknown) => void } | null>(null);

  useEffect(() => {
    if (!data?.mapped) return;
    setNodes(
      data.nodes.map((node) => ({
        id: node.id,
        type: "narrator" as const,
        position: { x: node.x, y: node.y },
        data: {
          label: node.label,
          fullName: node.fullName,
          narratorId: node.narratorId,
          generation: node.generation,
          isCompanion: node.isCompanion,
          isCompiler: node.isCompiler,
          isProphet: node.isProphet,
          isStub: node.isStub,
          rank: node.rank,
          routeCount: node.routeCount,
          books: node.books,
          width: node.width,
        },
        width: node.width,
      })),
    );
    setEdges(
      data.edges.map((edge) => ({
        id: edge.id,
        source: edge.source,
        target: edge.target,
        type: "smoothstep",
        label: String(edge.routeCount),
        labelStyle: { fontSize: 10, fill: "#475569" },
        labelBgStyle: { fill: "#f8fafc", fillOpacity: 0.9 },
        markerEnd: { type: MarkerType.ArrowClosed, width: 14, height: 14 },
        data: { routeCount: edge.routeCount, hadithCount: edge.hadithCount },
        style: { strokeWidth: Math.min(4, 1 + Math.log2(edge.routeCount + 1)) },
      })),
    );
    setSelectedId(null);
    setCollapsed(new Set());
    // A ?focus=<narratorId> deep link highlights that narrator and the route
    // through them as soon as the graph loads.
    if (focus != null) {
      const focused = data.nodes.find((node) => node.narratorId === focus);
      if (focused) setSelectedId(focused.id);
    }
  }, [data, focus, setNodes, setEdges]);

  const nodeById = useMemo(() => new Map(nodes.map((node) => [node.id, node])), [nodes]);

  const { ancestors, descendants } = useMemo(() => {
    if (!selectedId) return { ancestors: new Set<string>(), descendants: new Set<string>() };
    const outgoing = new Map<string, string[]>();
    const incoming = new Map<string, string[]>();
    for (const edge of edges) {
      outgoing.set(edge.source, [...(outgoing.get(edge.source) ?? []), edge.target]);
      incoming.set(edge.target, [...(incoming.get(edge.target) ?? []), edge.source]);
    }
    const walk = (start: string, map: Map<string, string[]>): Set<string> => {
      const seen = new Set<string>();
      const stack = [...(map.get(start) ?? [])];
      while (stack.length > 0) {
        const next = stack.pop() as string;
        if (seen.has(next)) continue;
        seen.add(next);
        stack.push(...(map.get(next) ?? []));
      }
      return seen;
    };
    return { ancestors: walk(selectedId, incoming), descendants: walk(selectedId, outgoing) };
  }, [edges, selectedId]);

  const hidden = useMemo(() => {
    if (collapsed.size === 0) return new Set<string>();
    const hiddenIds = new Set<string>();
    for (const start of collapsed) {
      const stack = edges.filter((edge) => edge.source === start).map((edge) => edge.target);
      while (stack.length > 0) {
        const id = stack.pop() as string;
        if (hiddenIds.has(id)) continue;
        const parents = edges.filter((edge) => edge.target === id).map((edge) => edge.source);
        const onlyFromCollapsed = parents.length > 0 && parents.every((parent) => parent === start || hiddenIds.has(parent));
        if (onlyFromCollapsed) {
          hiddenIds.add(id);
          stack.push(...edges.filter((edge) => edge.source === id).map((edge) => edge.target));
        }
      }
    }
    return hiddenIds;
  }, [collapsed, edges]);

  const visibleNodes = useMemo(() => nodes.filter((node) => !hidden.has(node.id)), [nodes, hidden]);
  const visibleEdges = useMemo(
    () => edges.filter((edge) => !hidden.has(edge.source) && !hidden.has(edge.target)),
    [edges, hidden],
  );

  const matchSet = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return new Set<string>();
    return new Set(
      nodes
        .filter((node) => {
          const data = node.data as NarratorNodeData;
          return data.label.toLowerCase().includes(query) || data.fullName.toLowerCase().includes(query);
        })
        .map((node) => node.id),
    );
  }, [nodes, search]);

  const focusMode = selectedId !== null;
  const styledNodes = useMemo(
    () =>
      visibleNodes.map((node) => {
        const data = node.data as NarratorNodeData;
        const inPath = selectedId === node.id || ancestors.has(node.id) || descendants.has(node.id);
        const isMatch = matchSet.has(node.id);
        return {
          ...node,
          selected: selectedId === node.id,
          style: {
            opacity: focusMode && !inPath && !isMatch ? 0.22 : 1,
            filter: isMatch ? "drop-shadow(0 0 6px rgba(245,158,11,0.9))" : undefined,
          },
        };
      }),
    [visibleNodes, selectedId, ancestors, descendants, focusMode, matchSet],
  );

  const styledEdges = useMemo(
    () =>
      visibleEdges.map((edge) => {
        const inPath =
          (ancestors.has(edge.source) || edge.source === selectedId) &&
          (descendants.has(edge.target) || edge.target === selectedId);
        return {
          ...edge,
          animated: inPath,
          style: {
            ...(edge.style ?? {}),
            opacity: focusMode && !inPath ? 0.15 : 1,
            stroke: inPath ? "#0f766e" : "#94a3b8",
          },
        };
      }),
    [visibleEdges, selectedId, ancestors, descendants, focusMode],
  );

  const selectedNode = selectedId ? nodeById.get(selectedId) : null;
  const selectedData = selectedNode?.data as NarratorNodeData | undefined;

  const onNodeClick = useCallback(
    (_event: unknown, node: Node) => {
      setSelectedId((current) => (current === node.id ? null : node.id));
      const data = node.data as NarratorNodeData;
      if (data.narratorId) {
        const url = new URL(window.location.href);
        url.searchParams.set("focus", String(data.narratorId));
        window.history.replaceState(null, "", url.toString());
      }
    },
    [],
  );

  const showAll = useCallback(() => {
    if (!data) return;
    setMode("full");
    setMaxNodes(Math.max(data.totalNodes, data.nodes.length));
  }, [data]);

  const fitToMatches = useCallback(() => {
    if (matchSet.size === 0 || !flowRef.current) return;
    flowRef.current.fitView({
      nodes: [...matchSet].map((id) => ({ id })),
      padding: 0.4,
      duration: 500,
      maxZoom: 1.4,
    });
  }, [matchSet]);

  if (isLoading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center gap-2 text-muted-foreground">
        <Loader2 className="h-5 w-5 animate-spin" /> Building the merged chain graph…
      </div>
    );
  }

  if (isError) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center">
        <AlertTriangle className="mx-auto h-8 w-8 text-amber-500" />
        <h1 className="mt-3 text-xl font-bold">Chain graph unavailable</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {(error as Error)?.message ?? "The graph service did not respond."}
        </p>
        <Button asChild variant="outline" className="mt-4">
          <Link href={hadithHref(collectionId, hadithId)}>Back to the hadith</Link>
        </Button>
      </div>
    );
  }

  if (!data?.mapped) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center">
        <Info className="mx-auto h-8 w-8 text-muted-foreground" />
        <h1 className="mt-3 text-xl font-bold">No chain graph yet</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {data?.reason === "graph-not-imported"
            ? "The chain-graph tables are not present in this database yet."
            : "This hadith could not be mapped to a meaning group in the imported corpus, so no graph is shown rather than inventing one."}
        </p>
        <Button asChild variant="outline" className="mt-4">
          <Link href={hadithHref(collectionId, hadithId)}>Back to the hadith</Link>
        </Button>
      </div>
    );
  }

  const facts = data.facts;
  const group = data.group;

  return (
    <div className="mx-auto w-full max-w-[1600px] px-3 pb-16 pt-3 sm:px-4">
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <Button asChild variant="ghost" size="sm" className="gap-1">
          <Link href={hadithHref(collectionId, hadithId)}>
            <ArrowLeft className="h-4 w-4" /> Hadith
          </Link>
        </Button>
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-lg font-bold sm:text-xl">
            Chain graph · {collectionId} #{hadithId}
          </h1>
          <p className="text-[11px] text-muted-foreground">
            one merged directed graph for meaning group {group?.id} · {facts?.computedFrom}
          </p>
        </div>
        <Badge variant="outline" className="font-mono text-[10px]">
          {data.mapping?.method} · {Math.round((data.mapping?.confidence ?? 0) * 100)}%
        </Badge>
        {isFetching ? <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" /> : null}
      </div>

      <div className="mb-3 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
        <Stat label="Routes" value={group?.routeCount ?? 0} />
        <Stat label="Hadiths" value={group?.hadithCount ?? 0} />
        <Stat label="Narrators" value={group?.narratorCount ?? 0} />
        <Stat label="Companion roots" value={group?.companionRootCount ?? 0} />
        <Stat label="Books" value={group?.bookCount ?? 0} />
        <Stat label="Incomplete" value={facts?.incompleteRoutes ?? 0} />
      </div>

      {data.prophetBanner ? (
        <div className="mb-3 flex flex-wrap items-center gap-3 rounded-xl border border-emerald-400/40 bg-emerald-50 px-3 py-2.5 dark:border-emerald-700 dark:bg-emerald-950/30">
          <span className="rounded-full bg-emerald-600 px-2 py-0.5 text-[9px] font-bold uppercase tracking-wide text-white">
            Root
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-emerald-900 dark:text-emerald-100">
              {data.prophetBanner.label}
            </p>
            <p className="text-[11px] leading-relaxed text-emerald-800/80 dark:text-emerald-200/80">
              {data.prophetBanner.companionCount} Companion
              {data.prophetBanner.companionCount === 1 ? "" : "s"} narrate from him in this graph.
              {data.prophetBanner.connector
                ? ` Connector: ${data.prophetBanner.connector}.`
                : " The graph does not store the connector wording, so none is invented here."}
            </p>
          </div>
          <Button asChild size="sm" variant="outline" className="h-7 gap-1 border-emerald-400 text-[11px]">
            <Link href={data.prophetBanner.seerahUrl}>
              Seerah <ExternalLink className="h-3 w-3" />
            </Link>
          </Button>
        </div>
      ) : null}

      {data.summary ? (
        <div className="mb-3 flex flex-wrap items-center gap-2 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-900 dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-200">
          <GitBranch className="h-4 w-4 shrink-0" />
          <span className="flex-1">
            Showing a summary of {data.nodes.length} of {data.totalNodes} narrators
            {data.summaryReason === "too-large" ? " because the full graph is large" : ""}.
            {data.hiddenNodes > 0 ? ` ${data.hiddenNodes} narrator${data.hiddenNodes === 1 ? "" : "s"} hidden; the routes table below is the complete fallback.` : ""}
          </span>
          <Button size="sm" variant="outline" className="h-7 gap-1 border-amber-400" onClick={showAll}>
            <Maximize2 className="h-3 w-3" /> Show all {data.totalNodes}
          </Button>
        </div>
      ) : null}

      <div className="mb-3 flex flex-wrap items-center gap-2">
        <div className="relative min-w-[180px] flex-1">
          <Search className="pointer-events-none absolute left-2 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") fitToMatches();
            }}
            placeholder="Find a narrator in this graph…"
            className="h-8 pl-8 text-xs"
          />
        </div>
        <Select value={book || "all"} onValueChange={(value) => { setBook(value === "all" ? "" : value); setRoutesOffset(0); }}>
          <SelectTrigger className="h-8 w-[170px] text-xs">
            <Filter className="mr-1 h-3 w-3" />
            <SelectValue placeholder="All books" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All books</SelectItem>
            {data.books.map((item) => (
              <SelectItem key={item.id} value={String(item.id)}>
                {item.name} ({item.count})
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={grade || "all"} onValueChange={(value) => { setGrade(value === "all" ? "" : value); setRoutesOffset(0); }}>
          <SelectTrigger className="h-8 w-[160px] text-xs">
            <SelectValue placeholder="All grades" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All grades</SelectItem>
            {data.grades.map((item) => (
              <SelectItem key={item.value} value={item.value}>
                {item.value} ({item.count})
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {book || grade ? (
          <Button
            variant="ghost"
            size="sm"
            className="h-8 gap-1 text-xs"
            onClick={() => { setBook(""); setGrade(""); setRoutesOffset(0); }}
          >
            <X className="h-3 w-3" /> Clear
          </Button>
        ) : null}
        <Button
          variant="outline"
          size="sm"
          className="h-8 gap-1 text-xs"
          onClick={() => setCollapsed(new Set())}
          disabled={collapsed.size === 0}
        >
          <ChevronsUpDown className="h-3 w-3" /> Expand all
        </Button>
        <Button
          variant="outline"
          size="sm"
          className="h-8 gap-1 text-xs"
          onClick={() => downloadSvg(data.nodes, data.edges, group?.id ?? 0)}
        >
          <Download className="h-3 w-3" /> SVG
        </Button>
      </div>

      {data.hiddenRoutes > 0 ? (
        <p className="mb-2 text-[11px] text-muted-foreground">
          {data.hiddenRoutes} route{data.hiddenRoutes === 1 ? "" : "s"} hidden by the current filter
          {book || grade ? " (book/grade)" : ""}.
        </p>
      ) : null}

      <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="relative h-[62vh] min-h-[420px] overflow-hidden rounded-xl border bg-muted/20 lg:h-[72vh]">
          <ReactFlow
            nodes={styledNodes}
            edges={styledEdges}
            nodeTypes={nodeTypes}
            onNodesChange={onNodesChange}
            onEdgesChange={onEdgesChange}
            onNodeClick={onNodeClick}
            onInit={(instance) => { flowRef.current = instance as unknown as { fitView: (options?: unknown) => void }; }}
            fitView
            fitViewOptions={{ padding: 0.18 }}
            minZoom={0.05}
            maxZoom={2.2}
            proOptions={{ hideAttribution: true }}
            nodesConnectable={false}
            edgesFocusable={false}
          >
            <Background gap={20} size={1} />
            <Controls showInteractive={false} />
            <MiniMap
              pannable
              zoomable
              nodeColor={(node) => nodeColor(node.data as NarratorNodeData)}
              className="!bottom-2 !right-2 hidden sm:block"
            />
            {selectedData ? (
              <Panel position="top-left" className="!m-2">
                <Button size="sm" variant="secondary" className="h-7 gap-1 text-xs" onClick={() => setSelectedId(null)}>
                  <X className="h-3 w-3" /> Clear path
                </Button>
              </Panel>
            ) : null}
          </ReactFlow>
        </div>

        <aside className="space-y-3">
          {selectedData ? (
            <div className="rounded-xl border p-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-[10px] uppercase tracking-wide text-muted-foreground">
                    {selectedData.isProphet
                      ? "Root"
                      : selectedData.isCompanion
                        ? "Companion"
                        : selectedData.isCompiler
                          ? "Compiler"
                          : `Generation ${selectedData.generation ?? "?"}`}
                  </p>
                  <p dir="rtl" className="text-right text-base font-bold leading-tight">{selectedData.fullName || selectedData.label}</p>
                  {selectedData.fullName !== selectedData.label ? (
                    <p dir="rtl" className="text-right text-xs text-muted-foreground">{selectedData.label}</p>
                  ) : null}
                </div>
                {selectedData.narratorId ? (
                  <Button asChild size="sm" variant="outline" className="h-7 shrink-0 gap-1 text-[10px]">
                    <Link href={narratorHref(String(selectedData.narratorId))}>
                      Profile <ExternalLink className="h-3 w-3" />
                    </Link>
                  </Button>
                ) : null}
              </div>
              <dl className="mt-2 grid grid-cols-2 gap-2 text-xs">
                <div>
                  <dt className="text-muted-foreground">Routes</dt>
                  <dd className="font-semibold">{selectedData.routeCount}</dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Recorded rank</dt>
                  <dd className="font-medium">{selectedData.rank || "—"}</dd>
                </div>
              </dl>
              {selectedData.books.length > 0 ? (
                <p className="mt-2 text-[11px] text-muted-foreground">
                  Books: {selectedData.books.slice(0, 4).join(" · ")}
                  {selectedData.books.length > 4 ? ` +${selectedData.books.length - 4}` : ""}
                </p>
              ) : null}
              {selectedData.isStub ? (
                <p className="mt-2 rounded bg-muted px-2 py-1 text-[11px] text-muted-foreground">
                  No biography yet. This name comes from the chain text; the corpus has no profile.
                </p>
              ) : null}
              <div className="mt-3 flex flex-wrap gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  className="h-7 gap-1 text-[11px]"
                  onClick={() => {
                    if (!selectedId) return;
                    setCollapsed((current) => {
                      const next = new Set(current);
                      if (next.has(selectedId)) next.delete(selectedId);
                      else next.add(selectedId);
                      return next;
                    });
                  }}
                >
                  <ChevronsDownUp className="h-3 w-3" />
                  {selectedId && collapsed.has(selectedId) ? "Expand students" : "Collapse students"}
                </Button>
                {selectedData.narratorId ? (
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-7 gap-1 text-[11px]"
                    onClick={() => {
                      setFocus(selectedData.narratorId);
                      setSelectedId(selectedNode?.id ?? null);
                    }}
                  >
                    Pin in graph
                  </Button>
                ) : null}
              </div>
            </div>
          ) : (
            <div className="rounded-xl border p-3">
              <p className="text-xs font-semibold">Inspector</p>
              <p className="mt-1 text-[11px] text-muted-foreground">
                Click a narrator to highlight the route through this person, open their profile,
                and collapse or expand their students.
              </p>
            </div>
          )}

          {facts ? (
            <div className="rounded-xl border p-3 text-xs">
              <p className="font-semibold">Computed facts</p>
              <p className="mt-1 text-[10px] text-muted-foreground">{facts.computedFrom}</p>
              <p className="mt-2 inline-flex rounded-full bg-muted px-2 py-0.5 text-[11px] font-medium">
                {facts.classification.label} ({facts.classification.count})
              </p>
              <div className="mt-3">
                <p className="text-[10px] uppercase tracking-wide text-muted-foreground">Most-used narrators (madar)</p>
                <ul className="mt-1 space-y-1">
                  {facts.madar.map((item) => (
                    <li key={item.id}>
                      <button
                        type="button"
                        className="flex w-full items-center justify-between gap-2 rounded px-1 py-0.5 text-left hover:bg-muted"
                        onClick={() => setSelectedId(item.id)}
                      >
                        <span dir="rtl" className="truncate text-right">{item.label}</span>
                        <span className="shrink-0 text-muted-foreground">{item.routeCount}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
              {facts.weakestLinks.length > 0 ? (
                <div className="mt-3">
                  <p className="text-[10px] uppercase tracking-wide text-muted-foreground">
                    Weakest recorded ranks
                  </p>
                  <ul className="mt-1 space-y-1">
                    {facts.weakestLinks.map((item) => (
                      <li key={item.id}>
                        <button
                          type="button"
                          className="flex w-full items-center justify-between gap-2 rounded px-1 py-0.5 text-left hover:bg-muted"
                          onClick={() => setSelectedId(item.id)}
                        >
                          <span dir="rtl" className="truncate text-right">{item.label}</span>
                          <span className="shrink-0 text-[10px] text-amber-700 dark:text-amber-300">{item.rank}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                  <p className="mt-1 text-[10px] text-muted-foreground">
                    Rank text exactly as recorded in hadith-kg; not a new verdict.
                  </p>
                </div>
              ) : null}
              <div className="mt-3">
                <p className="text-[10px] uppercase tracking-wide text-muted-foreground">Generation layers</p>
                <ul className="mt-1 grid grid-cols-2 gap-1 text-[11px]">
                  {facts.generationCounts.map((item) => (
                    <li key={String(item.generation)} className="flex justify-between rounded bg-muted/60 px-1.5 py-0.5">
                      <span>{item.generation == null ? "?" : `T${item.generation}`}</span>
                      <span className="text-muted-foreground">{item.narrators}n · {item.routes}r</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          ) : null}
        </aside>
      </div>

      <section className="mt-5">
        <div className="mb-2">
          <h2 className="text-sm font-bold">Chain evidence</h2>
          <p className="text-[11px] text-muted-foreground">
            Two lifespan bars per link, an evidence tier and an expandable source
            panel. A possible meeting or a mudallis flag never changes a hadith grade.
          </p>
        </div>
        <div className="mb-2 flex flex-wrap gap-1.5">
          {(["attested", "listed", "likely", "possible", "impossible", "disputed", "insufficient"] as const).map((tier) => {
            const count = data.edges.filter((edge) => (edge.evidence?.tier ?? "insufficient") === tier).length;
            return (
              <span key={tier} className={cn("rounded-full border px-2 py-0.5 text-[10px] font-medium", evidenceClass(tier))}>
                {count} {tier}
              </span>
            );
          })}
        </div>
        <div className="space-y-2">
          {data.edges.slice(0, 40).map((edge) => {
            const apiNodes = new Map(data.nodes.map((node) => [node.id, node]));
            const teacher = apiNodes.get(edge.source);
            const student = apiNodes.get(edge.target);
            const tiers = data.nodes.map((node) => node.bornAH ?? node.diedAH).filter((year): year is number => year != null);
            const minYear = tiers.length ? Math.min(...tiers) : 0;
            const maxYear = tiers.length ? Math.max(...tiers) : 1;
            const evidence = edge.evidence ?? { tier: "insufficient" as const, label: "Insufficient data", source: null, confidence: null };
            return (
              <details key={edge.id} className="rounded-lg border bg-card p-2.5">
                <summary className="flex cursor-pointer flex-wrap items-center gap-2 text-xs">
                  <span className={cn("rounded-full border px-2 py-0.5 text-[10px] font-semibold", evidenceClass(evidence.tier))}>
                    {evidence.label}
                  </span>
                  <span className="min-w-0 flex-1 truncate">
                    <span dir="rtl">{teacher?.label ?? edge.source}</span>
                    <span className="mx-1 text-muted-foreground">→</span>
                    <span dir="rtl">{student?.label ?? edge.target}</span>
                  </span>
                  <span className="text-[10px] text-muted-foreground">{edge.routeCount} route{edge.routeCount === 1 ? "" : "s"}</span>
                  {edge.mudallis?.flagged ? (
                    <span className="rounded-full border border-orange-500/30 bg-orange-500/10 px-2 py-0.5 text-[10px] text-orange-700 dark:text-orange-400">
                      mudallis — advisory
                    </span>
                  ) : null}
                </summary>
                <div className="mt-2 space-y-1.5">
                  <LifespanBar
                    label={teacher?.label ?? "Teacher"}
                    bornAH={edge.lifespans?.teacher.bornAH ?? teacher?.bornAH ?? null}
                    diedAH={edge.lifespans?.teacher.diedAH ?? teacher?.diedAH ?? null}
                    min={minYear}
                    max={maxYear}
                  />
                  <LifespanBar
                    label={student?.label ?? "Student"}
                    bornAH={edge.lifespans?.student.bornAH ?? student?.bornAH ?? null}
                    diedAH={edge.lifespans?.student.diedAH ?? student?.diedAH ?? null}
                    min={minYear}
                    max={maxYear}
                  />
                  {edge.lifespans?.window ? (
                    <p className="text-[10px] text-muted-foreground">
                      Possible hearing window: {edge.lifespans.window.fromAH}–{edge.lifespans.window.toAH} AH
                      {" "}(c. {edge.lifespans.window.fromCE}–{edge.lifespans.window.toCE} CE).
                    </p>
                  ) : null}
                  {evidence.source ? (
                    <p className="text-[10px] leading-relaxed text-muted-foreground">
                      {evidence.source}
                      {evidence.confidence ? ` Confidence: ${evidence.confidence}.` : ""}
                    </p>
                  ) : null}
                  {edge.mudallis?.flagged ? (
                    <p className="text-[10px] leading-relaxed text-orange-700 dark:text-orange-300">
                      {edge.mudallis.advisory}
                    </p>
                  ) : null}
                </div>
              </details>
            );
          })}
        </div>
        {data.edges.length > 40 ? (
          <p className="mt-1 text-[10px] text-muted-foreground">
            Showing the first 40 of {data.edges.length} links. The routes table below is the complete fallback.
          </p>
        ) : null}
      </section>

      <section className="mt-5">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold">Routes table</h2>
            <p className="text-[11px] text-muted-foreground">
              Same source rows as the graph, for keyboard and screen-reader use.
              {data.hiddenRoutes > 0 ? ` ${data.hiddenRoutes} route(s) hidden by the current filter.` : ""}
            </p>
          </div>
          <div className="flex items-center gap-2 text-[11px] text-muted-foreground">
            <span>
              {data.routesTotal === 0
                ? "0"
                : `${data.routesOffset + 1}–${Math.min(data.routesOffset + data.routes.length, data.routesTotal)}`}
              {" of "}
              {data.routesTotal}
            </span>
            <Button
              size="sm"
              variant="outline"
              className="h-7 px-2"
              disabled={data.routesOffset === 0}
              onClick={() => setRoutesOffset(Math.max(0, data.routesOffset - data.routesLimit))}
            >
              Prev
            </Button>
            <Button
              size="sm"
              variant="outline"
              className="h-7 px-2"
              disabled={data.routesOffset + data.routes.length >= data.routesTotal}
              onClick={() => setRoutesOffset(data.routesOffset + data.routesLimit)}
            >
              Next
            </Button>
          </div>
        </div>
        <div className="overflow-x-auto rounded-xl border">
          <table className="w-full min-w-[760px] text-left text-xs">
            <thead className="bg-muted/60 text-[10px] uppercase tracking-wide text-muted-foreground">
              <tr>
                <th className="px-2 py-2">Route</th>
                <th className="px-2 py-2">Book</th>
                <th className="px-2 py-2">No.</th>
                <th className="px-2 py-2">Chain (Companion → compiler)</th>
                <th className="px-2 py-2">Recorded analysis</th>
                <th className="px-2 py-2">Complete</th>
              </tr>
            </thead>
            <tbody>
              {data.routes.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-3 py-8 text-center text-muted-foreground">
                    No routes match the current filter.
                  </td>
                </tr>
              ) : (
                data.routes.map((route) => (
                  <tr key={route.id} className="border-t align-top">
                    <td className="px-2 py-2 font-mono text-[10px] text-muted-foreground">{route.id}</td>
                    <td className="px-2 py-2">{route.bookName}</td>
                    <td className="px-2 py-2 font-mono">{route.number}</td>
                    <td className="px-2 py-2">
                      <div dir="rtl" className="flex flex-wrap justify-end gap-1 text-right">
                        {route.names.map((name, index) => (
                          <span key={`${route.id}-${index}`} className="inline-flex items-center gap-1">
                            {name.id ? (
                              <Link
                                href={narratorHref(String(name.id))}
                                className={cn("hover:underline", name.stub ? "text-muted-foreground" : "text-foreground")}
                              >
                                {name.label}
                              </Link>
                            ) : (
                              <span>{name.label}</span>
                            )}
                            {index < route.names.length - 1 ? <span className="text-muted-foreground">←</span> : null}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td className="max-w-[220px] px-2 py-2 text-[11px] text-muted-foreground">
                      {route.hukum || "—"}
                    </td>
                    <td className="px-2 py-2">
                      {route.complete ? (
                        <Badge variant="outline" className="text-[10px]">Reaches Companion</Badge>
                      ) : (
                        <Badge variant="destructive" className="text-[10px]">Incomplete</Badge>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      <p className="mt-4 text-[11px] text-muted-foreground">
        Mapping: {data.mapping?.method} with confidence {(data.mapping?.confidence ?? 0).toFixed(3)}.{" "}
        Graph counts are {facts?.computedFrom}. Narrator ranks are the corpus wording, not a
        new judgement. AI-assisted answer. Not a fatwa. Verify with the cited sources.
      </p>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-lg border bg-card px-2.5 py-1.5">
      <p className="text-[9px] uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className="text-base font-bold leading-tight">{value.toLocaleString()}</p>
    </div>
  );
}

const EVIDENCE_STYLES: Record<string, string> = {
  attested: "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400",
  listed: "border-teal-500/30 bg-teal-500/10 text-teal-700 dark:text-teal-400",
  likely: "border-sky-500/30 bg-sky-500/10 text-sky-700 dark:text-sky-400",
  possible: "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-400",
  impossible: "border-red-500/30 bg-red-500/10 text-red-700 dark:text-red-400",
  disputed: "border-violet-500/30 bg-violet-500/10 text-violet-700 dark:text-violet-400",
  insufficient: "border-border bg-muted text-muted-foreground",
};

function evidenceClass(tier: string): string {
  return EVIDENCE_STYLES[tier] ?? EVIDENCE_STYLES.insufficient;
}

function LifespanBar({
  label,
  bornAH,
  diedAH,
  min,
  max,
}: {
  label: string;
  bornAH: number | null;
  diedAH: number | null;
  min: number;
  max: number;
}) {
  const span = Math.max(1, max - min);
  const hasBoth = bornAH != null && diedAH != null;
  const left = hasBoth ? Math.max(0, Math.min(100, ((bornAH - min) / span) * 100)) : 0;
  const width = hasBoth ? Math.max(1.5, Math.min(100 - left, ((diedAH - bornAH) / span) * 100)) : 100;
  return (
    <div className="flex items-center gap-2 text-[10px]">
      <span className="w-14 shrink-0 truncate text-muted-foreground">{label}</span>
      <div className="relative h-2 flex-1 overflow-hidden rounded-full bg-muted">
        <div
          className={cn("absolute top-0 h-2 rounded-full", hasBoth ? "bg-primary/70" : "bg-muted-foreground/20")}
          style={{ left: `${left}%`, width: `${width}%` }}
        />
      </div>
      <span className="w-20 shrink-0 text-right font-mono text-muted-foreground">
        {hasBoth ? `${bornAH}–${diedAH} AH` : "no dates"}
      </span>
    </div>
  );
}
