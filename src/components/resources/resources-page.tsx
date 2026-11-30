"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ExternalLink, HeartHandshake, LayoutGrid, Map as MapIcon, MapPin, PlayCircle } from "lucide-react";
import { NearMePanel, originForZip, type Origin } from "./near-me-panel";
import { ResourceImage } from "./resource-media";
import { SponsorStrip } from "@/components/sponsorship/placements";
import { ActiveFilters, type FilterChip } from "@/components/shared/active-filters";
import { CollapsibleFilters } from "@/components/shared/collapsible-filters";
import { EmptyState } from "@/components/shared/empty-state";
import { MapView } from "@/components/shared/map-view";
import { SearchInput } from "@/components/shared/search-input";
import { buttonVariants } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { NativeSelect } from "@/components/ui/native-select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { US_STATES, stateName } from "@/data/us-states";
import { formatMiles, type Radius } from "@/features/near-me/rules";
import { RESOURCE_TABS, filterResources, inTab, type ResourceQuery, type ResourceResult, type ResourceTab } from "@/features/resources/directory";
import { useResourceItems, useResourcePageSettings, useResources } from "@/features/resources/hooks";
import { useBusinesses } from "@/hooks/use-businesses";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { cn } from "@/lib/utils";

type View = "list" | "map";

/** Public /resources (Phase 2 review §5–7): banner, tabs, search, topics, state selection and Near Me. */
export function ResourcesPage() {
  const settings = useResourcePageSettings();
  const items = useResourceItems();
  const resources = useResources();
  const { businesses } = useBusinesses();
  const params = useSearchParams();

  // Demo ZIP lookup: the built-in table plus the ZIP codes of listed businesses.
  const zipTable = useMemo(() => new Map(businesses.map((b) => [b.zip.slice(0, 5), { lat: b.lat, lng: b.lng, label: `${b.city}, ${b.state}` }])), [businesses]);

  const [tab, setTab] = useState<ResourceTab>(() => RESOURCE_TABS.find((t) => t.id === params.get("tab"))?.id ?? "all");
  const [q, setQ] = useState(() => params.get("q") ?? "");
  const [topic, setTopic] = useState(() => params.get("topic") ?? "");
  const [state, setState] = useState(() => (US_STATES.some((s) => s.code === params.get("state")) ? params.get("state")! : ""));
  const [veteranOnly, setVeteranOnly] = useState(() => params.get("veteran") === "1");
  const [radius, setRadius] = useState<Radius>(() => (params.get("radius") === "10" ? 10 : 25));
  const [origin, setOrigin] = useState<Origin | null>(() => originForZip(params.get("zip") ?? "", new Map()));
  const [view, setView] = useState<View>(() => (params.get("view") === "map" ? "map" : "list"));
  const [selected, setSelected] = useState<string | null>(null);
  const debouncedQ = useDebouncedValue(q, 150);

  // Keep the search shareable. A simulated current location is never put in the address.
  useEffect(() => {
    const sp = new URLSearchParams();
    if (tab !== "all") sp.set("tab", tab);
    if (q) sp.set("q", q);
    if (topic) sp.set("topic", topic);
    if (state) sp.set("state", state);
    if (veteranOnly) sp.set("veteran", "1");
    if (origin?.zip) sp.set("zip", origin.zip);
    if (origin) sp.set("radius", String(radius));
    if (view === "map") sp.set("view", "map");
    const qs = sp.toString();
    window.history.replaceState(null, "", qs ? `?${qs}` : window.location.pathname);
  }, [tab, q, topic, state, veteranOnly, origin, radius, view]);

  const query: ResourceQuery = useMemo(
    () => ({ tab, q: debouncedQ, topic, state: tab === "state" ? state : "", veteranOnly, near: origin ? { lat: origin.lat, lng: origin.lng, radius } : null }),
    [tab, debouncedQ, topic, state, veteranOnly, origin, radius],
  );
  const results = useMemo(() => filterResources(items, query), [items, query]);
  const counts = useMemo(() => Object.fromEntries(RESOURCE_TABS.map((t) => [t.id, filterResources(items, { ...query, tab: t.id, state: t.id === "state" ? state : "" }).length])), [items, query, state]);
  const topics = useMemo(() => [...new Set(items.filter((i) => inTab(i, tab)).flatMap((i) => i.tags).concat(topic ? [topic] : []))].sort(), [items, tab, topic]);
  const videos = useMemo(() => new Set(resources.filter((r) => r.videos?.length).map((r) => r.id)), [resources]);

  const chips: FilterChip[] = [
    ...(q ? [{ key: "q", label: `Search: ${q}`, clear: () => setQ("") }] : []),
    ...(topic ? [{ key: "topic", label: `Topic: ${topic}`, clear: () => setTopic("") }] : []),
    ...(tab === "state" && state ? [{ key: "state", label: stateName(state), clear: () => setState("") }] : []),
    ...(veteranOnly ? [{ key: "veteran", label: "Veteran-focused", clear: () => setVeteranOnly(false) }] : []),
    ...(origin ? [{ key: "near", label: `Within ${radius} miles of ${origin.zip ?? "my location"}`, clear: () => setOrigin(null) }] : []),
  ];
  const clearAll = () => { setQ(""); setTopic(""); setState(""); setVeteranOnly(false); setOrigin(null); };

  const mapped = results.filter((r) => r.place);
  const markers = mapped.map((r) => ({ id: r.id, lat: r.place!.lat, lng: r.place!.lng, title: r.title, subtitle: `${r.place!.city}, ${r.place!.state}${r.miles !== undefined ? ` · ${formatMiles(r.miles)}` : ""}`, href: r.href }));
  const addressless = !!origin && (tab === "federal");

  return (
    <>
      <section aria-labelledby="resources-h" className="relative isolate flex min-h-64 items-end overflow-hidden bg-olive-950 sm:min-h-80 lg:min-h-96">
        <ResourceImage src={settings.bannerImage} alt="" sizes="100vw" priority />
        <div className="absolute inset-0 bg-gradient-to-t from-olive-950/90 via-olive-950/70 to-olive-950/35" aria-hidden />
        <div className="container-page relative py-8 sm:py-12">
          <p className="eyebrow !text-sand-300">Resources</p>
          <h1 id="resources-h" className="mt-2 text-4xl font-semibold text-white sm:text-5xl">{settings.title}</h1>
          <p className="mt-3 max-w-2xl text-base text-sand-100 sm:text-lg">{settings.intro}</p>
        </div>
      </section>

      <Tabs value={tab} onValueChange={(v) => { setTab(v as ResourceTab); setSelected(null); }} className="gap-0">
        <div className="border-b border-sand-200 bg-sand-100">
          <div className="container-page space-y-3 py-4">
            <SearchInput value={q} onChange={setQ} label="Search resources" className="h-11" />
            <NearMePanel origin={origin} radius={radius} zipTable={zipTable} onOrigin={setOrigin} onRadius={setRadius} />
            <div className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
              <TabsList aria-label="Resource categories" className="flex !h-auto w-max min-w-full justify-start gap-1 bg-white p-1 sm:min-w-0">
                {RESOURCE_TABS.map((t) => (
                  <TabsTrigger key={t.id} value={t.id} className="h-9 flex-none px-3.5 data-active:!bg-olive-700 data-active:!text-white">
                    {t.label} <span className="text-xs tabular-nums opacity-70">{counts[t.id]}</span>
                  </TabsTrigger>
                ))}
              </TabsList>
            </div>
            <CollapsibleFilters count={[topic, veteranOnly, tab === "state" && state].filter(Boolean).length}>
              <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
                {tab === "state" && (
                  <NativeSelect aria-label="Choose a state" value={state} onChange={(e) => setState(e.target.value)} className="sm:w-60">
                    <option value="">All states</option>
                    {US_STATES.map((s) => <option key={s.code} value={s.code}>{s.name}</option>)}
                  </NativeSelect>
                )}
                <label className="flex min-h-9 cursor-pointer items-center gap-2.5 text-sm font-medium">
                  <Checkbox checked={veteranOnly} onCheckedChange={(c) => setVeteranOnly(!!c)} /> Veteran-focused only
                </label>
              </div>
              {topics.length > 0 && (
                <div role="group" aria-label="Filter by topic" className="flex flex-wrap gap-2">
                  {["", ...topics].map((t) => (
                    <button key={t || "all"} type="button" aria-pressed={topic === t} onClick={() => setTopic(t)} className={cn("min-h-8 rounded-full px-3 py-1.5 text-xs font-medium capitalize transition-colors", topic === t ? "bg-olive-700 text-white" : "bg-white text-olive-900 hover:bg-sand-200")}>
                      {t || "All topics"}
                    </button>
                  ))}
                </div>
              )}
            </CollapsibleFilters>
          </div>
        </div>

        <TabsContent value={tab} className="container-page space-y-5 py-6 sm:py-8">
          <ActiveFilters chips={chips} onClearAll={clearAll} />
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-muted-foreground" aria-live="polite" data-testid="resource-count"><span className="font-semibold text-foreground">{results.length}</span> {results.length === 1 ? "result" : "results"}{origin ? ", nearest first" : ""}</p>
            <div role="group" aria-label="View" className="inline-flex rounded-md border border-input bg-white p-0.5">
              {([["list", "List", LayoutGrid], ["map", "Map", MapIcon]] as const).map(([id, label, Icon]) => (
                <button key={id} type="button" aria-pressed={view === id} onClick={() => setView(id)} className={cn("inline-flex h-9 items-center gap-1.5 rounded-[5px] px-3 text-sm font-medium transition-colors", view === id ? "bg-olive-700 text-white" : "hover:bg-sand-100")}>
                  <Icon className="size-4" aria-hidden /> {label}
                </button>
              ))}
            </div>
          </div>

          <SponsorStrip kind="resource_sponsorship" resourceIds={results.map((r) => r.id)} />

          {results.length === 0 ? (
            <EmptyState
              title={origin ? `Nothing within ${radius} miles` : "No resources match"}
              description={
                addressless ? "National programs aren't tied to a street address. Clear the location to browse them."
                : origin ? (radius === 10 ? "Try 25 miles, another category or a different ZIP code." : "Try another category or ZIP code.")
                : tab === "state" && state ? `We haven't added ${stateName(state)} resources yet. Federal resources are available in every state.`
                : "Try a different keyword or topic."
              }
              actionLabel={chips.length ? "Clear all filters" : undefined}
              onAction={chips.length ? clearAll : undefined}
            />
          ) : view === "map" ? (
            <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
              <div className="order-2 min-w-0 space-y-3 lg:order-1">
                {mapped.length < results.length && <p className="text-sm text-muted-foreground">{results.length - mapped.length} online or national resource(s) have no map location — switch to List to see them.</p>}
                {mapped.length === 0 && <p className="rounded-md border border-dashed p-4 text-sm text-muted-foreground">Nothing in this view has a street address.</p>}
                <ol className="space-y-3 lg:max-h-[600px] lg:overflow-y-auto lg:pr-1" aria-label="Places on the map">
                  {mapped.map((r) => (
                    <li key={r.id} onMouseEnter={() => setSelected(r.id)} className={cn("rounded-lg", selected === r.id && "ring-2 ring-olive-500")}>
                      <ResourceResultCard item={r} compact />
                    </li>
                  ))}
                </ol>
              </div>
              <MapView markers={markers} selectedId={selected} onSelect={setSelected} className="order-1 h-80 sm:h-[420px] lg:sticky lg:top-36 lg:order-2 lg:h-[600px]" />
            </div>
          ) : (
            <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {results.map((r) => <li key={r.id}><ResourceResultCard item={r} hasVideo={videos.has(r.id)} /></li>)}
            </ul>
          )}
          <p className="text-xs text-muted-foreground">Nonprofit and food bank listings come from the business directory and are sample data. Distances are straight-line demo estimates.</p>
        </TabsContent>
      </Tabs>
    </>
  );
}

function ResourceResultCard({ item: r, compact, hasVideo }: { item: ResourceResult; compact?: boolean; hasVideo?: boolean }) {
  const kinds = [r.nonprofit && "Nonprofit", r.foodBank && "Food bank", r.source === "catalogue" && (r.scope === "state" ? r.states.map(stateName).join(", ") : "Federal & national")].filter(Boolean) as string[];
  return (
    <article className="flex h-full flex-col overflow-hidden rounded-lg border bg-card shadow-card">
      {!compact && (r.image ? (
        <div className="relative aspect-[16/9] bg-sand-200"><ResourceImage src={r.image} alt="" sizes="(min-width: 1280px) 400px, (min-width: 768px) 45vw, 100vw" /></div>
      ) : (
        <div className="relative hidden aspect-[16/9] items-center justify-center bg-olive-800 text-olive-200 md:flex" aria-hidden>
          <span className="topo-bg absolute inset-0 opacity-20" />
          <HeartHandshake className="relative size-10" />
        </div>
      ))}
      <div className="flex flex-1 flex-col p-4 sm:p-5">
        <div className="flex flex-wrap items-center gap-1.5">
          {kinds.map((k) => <span key={k} className="rounded-full bg-olive-100 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-olive-800">{k}</span>)}
          {r.miles !== undefined && <span className="ml-auto rounded-full bg-brass-soft px-2.5 py-0.5 text-xs font-semibold tabular-nums text-sand-700">{formatMiles(r.miles)}</span>}
        </div>
        <h2 className="mt-2 text-lg font-semibold leading-snug text-olive-950"><Link href={r.href} className="hover:text-olive-700 hover:underline">{r.title}</Link></h2>
        <p className="mt-1 flex items-center gap-1.5 text-xs font-medium text-olive-700">
          {r.place && <MapPin className="size-3.5 shrink-0" aria-hidden />}
          <span>{r.place ? `${r.place.address}, ${r.place.city}, ${r.place.state}` : r.provider}</span>
        </p>
        <p className="mt-2 flex-1 text-sm leading-relaxed text-foreground/80">{r.summary}</p>
        {!compact && (
          <ul className="mt-3 flex flex-wrap gap-1.5" aria-label="Topics">
            {r.tags.map((t) => <li key={t} className="rounded-full bg-sand-100 px-2.5 py-0.5 text-xs capitalize text-olive-900">{t}</li>)}
          </ul>
        )}
        <div className="mt-4 flex flex-wrap gap-2">
          <Link href={r.href} className={cn(buttonVariants({ size: "sm" }), "flex-1")} aria-label={`Details for ${r.title}`}>{hasVideo && <PlayCircle aria-hidden />} Details</Link>
          {r.website && (
            <a href={r.website} target="_blank" rel="noopener noreferrer" className={cn(buttonVariants({ variant: "outline", size: "sm" }), "flex-1")}>
              Visit site <ExternalLink aria-hidden /><span className="sr-only"> for {r.title} (opens in a new tab)</span>
            </a>
          )}
        </div>
      </div>
    </article>
  );
}
