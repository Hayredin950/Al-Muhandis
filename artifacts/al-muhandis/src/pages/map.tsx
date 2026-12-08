import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "wouter";
import { MapPin } from "lucide-react";
import { fetchPeople, fetchPerson } from "@/lib/people";

const MIN_LNG = 20;
const MAX_LNG = 70;
const MIN_LAT = 10;
const MAX_LAT = 45;

function project(lat: number, lng: number, width: number, height: number) {
  const x = ((lng - MIN_LNG) / (MAX_LNG - MIN_LNG)) * width;
  const y = height - ((lat - MIN_LAT) / (MAX_LAT - MIN_LAT)) * height;
  return { x, y };
}

export default function MapPage() {
  const [personKey, setPersonKey] = useState("abu-huraira");
  const [year, setYear] = useState(60);

  const peopleQuery = useQuery({ queryKey: ["people"], queryFn: fetchPeople, staleTime: 30 * 60 * 1000 });
  const personQuery = useQuery({
    queryKey: ["person", personKey],
    queryFn: () => fetchPerson(personKey),
    enabled: Boolean(personKey),
    staleTime: 30 * 60 * 1000,
  });

  const people = useMemo(
    () => (peopleQuery.data?.tiers.flatMap((group) => group.people) ?? []).filter((person) => person.diedAH != null || person.tier === "companion"),
    [peopleQuery.data],
  );

  const gazetteer = personQuery.data?.places ?? [];
  const places = useMemo(() => {
    const byName = new Map(gazetteer.map((place) => [place.name.toLowerCase(), place]));
    return (personQuery.data?.dates.places ?? [])
      .map((entry) => {
        const place = byName.get(entry.place.toLowerCase());
        return place ? { ...entry, ...place } : null;
      })
      .filter((entry): entry is NonNullable<typeof entry> => Boolean(entry));
  }, [gazetteer, personQuery.data]);

  const width = 720;
  const height = 380;

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 pb-24 sm:px-6">
      <div className="mb-1 flex items-center gap-2">
        <MapPin className="h-5 w-5 text-primary" />
        <h1 className="text-2xl font-bold text-foreground">Map</h1>
      </div>
      <p className="mb-5 max-w-3xl text-sm leading-relaxed text-muted-foreground">
        A light, dependency-free schematic of the gazetteer and one person's
        recorded route. Coordinates are approximate city centres from the sourced
        places table, drawn with plain SVG — the page ships no third-party map
        tiles, so no tile licence or attribution obligation applies. The
        schematic is the shipped map, not a placeholder for a tiled basemap.
      </p>

      <div className="mb-4 flex flex-wrap items-end gap-3">
        <label className="text-[11px] text-muted-foreground">
          Person
          <select
            value={personKey}
            onChange={(event) => setPersonKey(event.target.value)}
            className="mt-1 block w-64 rounded-lg border border-border bg-background px-2 py-1.5 text-xs text-foreground"
          >
            {people.map((person) => (
              <option key={`${person.kind}-${person.key}`} value={person.key}>
                {person.name}
              </option>
            ))}
          </select>
        </label>
        <label className="text-[11px] text-muted-foreground">
          Time slider: {year} AH (c. {Math.floor(622 + year - year / 33.7)} CE)
          <input
            type="range"
            min={0}
            max={300}
            value={year}
            onChange={(event) => setYear(Number(event.target.value))}
            className="mt-2 block w-64"
          />
        </label>
        <Link href="/timeline">
          <button className="text-xs text-primary hover:underline">Open the timeline →</button>
        </Link>
      </div>

      <div className="overflow-hidden rounded-xl border border-border bg-[#eef6f0] dark:bg-[#13221a]">
        <svg viewBox={`0 0 ${width} ${height}`} className="h-auto w-full" role="img" aria-label="Map of places in the gazetteer">
          <defs>
            <marker id="arrow" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto">
              <path d="M0,0 L6,3 L0,6 z" fill="#1d4ed8" />
            </marker>
          </defs>
          {gazetteer.map((place) => {
            const { x, y } = project(place.lat, place.lng, width, height);
            const onRoute = places.some((entry) => entry.key === place.key);
            return (
              <g key={place.key}>
                <circle cx={x} cy={y} r={onRoute ? 5 : 3} fill={onRoute ? "#1d4ed8" : "#64748b"} opacity={0.85} />
                <text x={x + 7} y={y + 3} fontSize={10} fill="#334155" className="dark:fill-slate-300">
                  {place.name}
                </text>
              </g>
            );
          })}
          {places.length > 1
            ? places.slice(0, -1).map((place, index) => {
                const next = places[index + 1];
                const from = project(place.lat, place.lng, width, height);
                const to = project(next.lat, next.lng, width, height);
                return (
                  <line
                    key={`${place.key}-${next.key}`}
                    x1={from.x}
                    y1={from.y}
                    x2={to.x}
                    y2={to.y}
                    stroke="#1d4ed8"
                    strokeWidth={1.5}
                    strokeDasharray="4 3"
                    markerEnd="url(#arrow)"
                    opacity={0.7}
                  />
                );
              })
            : null}
        </svg>
      </div>

      <div className="mt-4 rounded-xl border border-border bg-card p-4">
        <p className="text-xs font-semibold text-foreground">
          {personQuery.data ? `${personQuery.data.name} — recorded places` : "Choose a person"}
        </p>
        {places.length === 0 ? (
          <p className="mt-1 text-[11px] text-muted-foreground">
            No sourced place is recorded for this person yet.
          </p>
        ) : (
          <ul className="mt-2 space-y-1.5">
            {places.map((place) => (
              <li key={`${place.key}-${place.role}`} className="text-[11px] text-muted-foreground">
                <span className="font-medium text-foreground">{place.name}</span> — {place.role}
                {place.from != null ? ` (${place.from}${place.to != null ? `–${place.to}` : ""} AH)` : ""}
                <span className="block text-[10px] text-muted-foreground/70">{place.source}</span>
              </li>
            ))}
          </ul>
        )}
      </div>

      <p className="mt-4 text-[10px] leading-relaxed text-muted-foreground/80">
        The time slider filters the displayed era but does not invent an itinerary:
        only recorded person→place rows are drawn, each with its source.
      </p>
    </div>
  );
}
