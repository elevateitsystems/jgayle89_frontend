"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Download, Info } from "lucide-react";
import { TrendChart } from "@/components/admin/charts";
import { AdminMemberLink } from "@/components/admin/entity-links";
import { SavedSearches } from "@/components/admin/saved-searches";
import { Panel } from "@/components/dashboard/panel";
import { FilterField, MultiSelect } from "@/components/shared/multi-select";
import { Button } from "@/components/ui/button";
import { NativeSelect } from "@/components/ui/native-select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { formatPrice } from "@/features/membership/access";
import { useTeams } from "@/features/members/hooks";
import {
  METRIC_INFO, compareMetrics, employeePerformance, engagementSummary, overlapCount, revenueBreakdown, scopeFacts, trendBuckets, trendSeries,
  type DateRange, type Facts, type MetricKey,
} from "@/features/regions/analytics";
import { groupsAssignedTo } from "@/features/regions/rules";
import { useRegionAccess, useRegionFacts } from "@/features/regions/use-region-analytics";
import { useSession } from "@/hooks/use-session";
import { useStore } from "@/hooks/use-store";
import { isAdmin } from "@/lib/permissions";
import { downloadCsv } from "@/lib/download";
import { userStore } from "@/services/user-service";
import { DeltaText, DrillSheet, MetricCard, PeriodFilter, exportMetricsCsv, formatMetric, usePeriod, type DrillTarget } from "./shared";
import { ReportAccessManager, TargetsBoard } from "./targets";
import type { RegionalGroup, ReportGranularity } from "@/types";

export const OVERVIEW_METRICS: MetricKey[] = ["totalMembers", "newMembers", "activePaid", "totalBusinesses", "newBusinesses", "mrr", "sponsorshipRevenue", "conversionRate", "cancellations", "churnRate"];
const TREND_METRICS: MetricKey[] = ["newMembers", "conversions", "newBusinesses", "revenue", "mrr", "cancellations", "appointmentsCompleted"];
const COMPANY = "__company";

/** Reports → Regions: a performance dashboard over the saved regional groups. */
export function RegionAnalytics() {
  const user = useSession();
  const facts = useRegionFacts();
  const access = useRegionAccess();
  const period = usePeriod();
  const [selected, setSelected] = useState<string[]>([]);
  const [drill, setDrill] = useState<DrillTarget | null>(null);
  const [trendMetric, setTrendMetric] = useState<MetricKey>("newMembers");
  const [chartMode, setChartMode] = useState<"line" | "bar">("line");
  const [revenueScope, setRevenueScope] = useState<string>("");

  const regions = useMemo(() => (selected.length ? access.regions.filter((g) => selected.includes(g.id)) : access.regions), [access.regions, selected]);
  const regionFacts = useMemo(() => new Map(access.regions.map((g) => [g.id, scopeFacts(facts, { kind: "region", group: g })])), [access.regions, facts]);
  const factsOf = (id: string): Facts => (id === COMPANY ? facts : regionFacts.get(id) ?? facts);
  const company = useMemo(() => compareMetrics(facts, period.range, period.previous), [facts, period.range, period.previous]);
  const perRegion = useMemo(() => regions.map((g) => ({ group: g, metrics: compareMetrics(regionFacts.get(g.id)!, period.range, period.previous) })), [regions, regionFacts, period.range, period.previous]);
  const overlap = useMemo(() => overlapCount(facts, access.regions), [facts, access.regions]);
  const can = (k: (typeof access.reports)[number]) => access.reports.includes(k);
  const tabs = (["overview", "trends", "revenue", "employees", "engagement", "targets"] as const).filter(can);

  const savedFilters = { granularity: period.state.granularity, anchor: period.state.anchor, from: period.state.from, to: period.state.to, regions: selected };
  function applySaved(f: Record<string, string | string[]>) {
    period.setState({ granularity: (f.granularity as ReportGranularity) ?? "month", anchor: (f.anchor as string) ?? period.state.anchor, from: (f.from as string) ?? "", to: (f.to as string) ?? "" });
    setSelected(Array.isArray(f.regions) ? f.regions.filter((id) => access.regions.some((g) => g.id === id)) : []);
  }

  function exportAll() {
    const rows = [...(access.all ? [{ name: "Company-wide (deduplicated)", metrics: company }] : []), ...perRegion.map((r) => ({ name: r.group.name, metrics: r.metrics }))];
    exportMetricsCsv(`regional-report-${period.range.from}.csv`, rows, [...OVERVIEW_METRICS, "revenue", "conversions", "appointmentsCompleted", "verifiedListings"], period.range);
  }

  if (access.regions.length === 0) {
    return <Panel title="Regional analytics"><p className="text-sm text-muted-foreground">No regions are available to you yet. An administrator can assign you a region or give you access to regional reports.</p></Panel>;
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end gap-3 rounded-lg border bg-card p-4 shadow-card">
        <div className="grid flex-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <PeriodFilter period={period} />
          <FilterField label="Regions" htmlFor="rp-regions">
            <MultiSelect id="rp-regions" label="Regions" anyLabel={`All regions (${access.regions.length})`} options={access.regions.map((g) => ({ value: g.id, label: g.name }))} value={selected} onChange={setSelected} />
          </FilterField>
        </div>
        <div className="flex flex-wrap gap-2">
          <SavedSearches scope="reports" current={savedFilters} onApply={applySaved} />
          <Button variant="outline" onClick={exportAll}><Download /> Export CSV</Button>
        </div>
      </div>
      <p className="text-sm text-muted-foreground">Showing <strong className="text-olive-950">{period.label}</strong>, compared with {period.previousLabel}. Click any number to see the records behind it.</p>

      <Tabs defaultValue={tabs[0]}>
        <TabsList className="mb-4 !h-auto max-w-full flex-wrap justify-start p-1">
          {tabs.map((t) => <TabsTrigger key={t} value={t} className="h-9 px-3 capitalize">{t === "targets" ? "Goals & scoreboard" : t}</TabsTrigger>)}
          {isAdmin(user) && <TabsTrigger value="access" className="h-9 px-3">Report access</TabsTrigger>}
        </TabsList>

        <TabsContent value="overview" className="space-y-6">
          {access.all && (
            <section aria-labelledby="co-wide">
              <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
                <h3 id="co-wide" className="text-lg font-semibold text-olive-950">Company-wide</h3>
                <p className="flex items-center gap-1.5 text-xs text-muted-foreground"><Info className="size-3.5" aria-hidden /> Each member, business and payment is counted once{overlap ? `, even though ${overlap} member${overlap === 1 ? " sits" : "s sit"} in more than one regional group` : ""}.</p>
              </div>
              <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
                {OVERVIEW_METRICS.map((m) => <MetricCard key={m} metric={m} d={company[m]} previousLabel={period.previousLabel} onOpen={() => setDrill({ metric: m, title: "Company-wide", facts, range: period.range })} />)}
              </div>
            </section>
          )}
          <section aria-labelledby="by-region">
            <h3 id="by-region" className="mb-3 text-lg font-semibold text-olive-950">By region</h3>
            <div className="overflow-x-auto rounded-lg border bg-card shadow-card">
              <table className="w-full min-w-[56rem] text-sm">
                <thead className="bg-sand-50 text-left text-xs text-muted-foreground">
                  <tr><th className="px-3 py-2.5 font-medium">Region</th>{OVERVIEW_METRICS.map((m) => <th key={m} className="px-3 py-2.5 text-right font-medium" title={METRIC_INFO[m].definition}>{METRIC_INFO[m].label}</th>)}</tr>
                </thead>
                <tbody>
                  {perRegion.map(({ group, metrics }) => (
                    <tr key={group.id} className="border-t align-top">
                      <td className="px-3 py-2.5"><Link href={`/admin/reports/regions/${group.id}`} className="font-semibold text-olive-950 hover:underline">{group.name}</Link><span className="block text-xs text-muted-foreground">{group.states.length} states{group.tiers.length ? ` · ${group.tiers.join(", ")}` : ""}</span></td>
                      {OVERVIEW_METRICS.map((m) => (
                        <td key={m} className="px-3 py-2.5 text-right">
                          <button type="button" className="font-semibold tabular-nums text-olive-950 hover:underline" onClick={() => setDrill({ metric: m, title: group.name, facts: regionFacts.get(group.id)!, range: period.range })}>{formatMetric(m, metrics[m].value)}</button>
                          <span className="block"><DeltaText metric={m} d={metrics[m]} /></span>
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </TabsContent>

        <TabsContent value="trends">
          <Panel title="Trends over time" subtitle="Compare regions on the same chart. Select regions in the filter above to narrow the comparison.">
            <div className="mb-4 flex flex-wrap items-end gap-3">
              <FilterField label="Metric" htmlFor="tr-metric">
                <NativeSelect id="tr-metric" value={trendMetric} onChange={(e) => setTrendMetric(e.target.value as MetricKey)} className="w-56">
                  {TREND_METRICS.map((m) => <option key={m} value={m}>{METRIC_INFO[m].label}</option>)}
                </NativeSelect>
              </FilterField>
              <div role="radiogroup" aria-label="Chart type" className="inline-flex rounded-md border bg-white p-0.5">
                {(["line", "bar"] as const).map((m) => <button key={m} type="button" role="radio" aria-checked={chartMode === m} onClick={() => setChartMode(m)} className={`h-9 rounded-[5px] px-3 text-sm font-medium capitalize ${chartMode === m ? "bg-olive-700 text-white" : "hover:bg-sand-100"}`}>{m} chart</button>)}
              </div>
            </div>
            <RegionTrend facts={facts} regionFacts={regionFacts} regions={regions.slice(0, 6)} allIds={access.regions.map((g) => g.id)} granularity={period.state.granularity} range={period.range} metric={trendMetric} mode={chartMode} includeCompany={access.all && selected.length === 0} />
            {regions.length > 6 && <p className="mt-2 text-xs text-muted-foreground">Showing the first six regions. Narrow the region filter to compare others.</p>}
          </Panel>
        </TabsContent>

        <TabsContent value="revenue">
          <Panel title="Revenue analytics" subtitle="Actual payments received (minus refunds) are separate from estimated recurring revenue. Discounts include current subscription discounts and service discounts.">
            <div className="mb-4 max-w-xs">
              <FilterField label="Scope" htmlFor="rev-scope">
                <NativeSelect id="rev-scope" value={revenueScope} onChange={(e) => setRevenueScope(e.target.value)}>
                  {access.all && <option value="">Company-wide (deduplicated)</option>}
                  {access.regions.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
                </NativeSelect>
              </FilterField>
            </div>
            <RevenueTable facts={factsOf(revenueScope || (access.all ? COMPANY : access.regions[0].id))} range={period.range} />
          </Panel>
        </TabsContent>

        <TabsContent value="employees">
          <EmployeeTable facts={facts} regions={access.regions} range={period.range} label={period.label} />
        </TabsContent>

        <TabsContent value="engagement">
          <EngagementTable rows={[...(access.all ? [{ id: COMPANY, name: "Company-wide" }] : []), ...regions.map((g) => ({ id: g.id, name: g.name }))]} factsOf={factsOf} range={period.range} />
        </TabsContent>

        <TabsContent value="targets">
          <TargetsBoard facts={facts} regionFacts={regionFacts} regions={access.regions} />
        </TabsContent>

        <TabsContent value="access"><ReportAccessManager /></TabsContent>
      </Tabs>
      <DrillSheet target={drill} onClose={() => setDrill(null)} />
    </div>
  );
}

export function RegionTrend({ facts, regionFacts, regions, allIds, granularity, range, metric, mode, includeCompany }: {
  facts: Facts; regionFacts: Map<string, Facts>; regions: RegionalGroup[]; allIds: string[]; granularity: ReportGranularity; range: DateRange; metric: MetricKey; mode: "line" | "bar"; includeCompany?: boolean;
}) {
  const buckets = useMemo(() => trendBuckets(granularity, range), [granularity, range]);
  const series = useMemo(() => [
    ...(includeCompany ? [{ id: COMPANY, label: "Company-wide", values: trendSeries(facts, buckets, metric) }] : []),
    ...regions.map((g) => ({ id: g.id, label: g.name, values: trendSeries(regionFacts.get(g.id) ?? facts, buckets, metric) })),
  ], [includeCompany, facts, buckets, metric, regions, regionFacts]);
  const info = METRIC_INFO[metric];
  return <TrendChart labels={buckets.map((b) => b.label)} series={series} mode={mode} colorIds={[COMPANY, ...allIds]} label={`${info.label} over time`} format={(n) => (info.money ? formatPrice(n) : info.percent ? `${n.toFixed(1)}%` : n.toLocaleString("en-US"))} />;
}

export function RevenueTable({ facts, range }: { facts: Facts; range: DateRange }) {
  const rows = useMemo(() => revenueBreakdown(facts, range), [facts, range]);
  const total = (k: "received" | "refunds" | "net" | "discounts" | "failed") => rows.reduce((n, r) => n + r[k], 0);
  const recurring = rows.reduce((n, r) => n + (r.recurring ?? 0), 0);
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[44rem] text-sm">
        <thead className="text-left text-xs text-muted-foreground">
          <tr className="border-b"><th className="py-2 pr-3 font-medium">Stream</th><th className="px-3 py-2 text-right font-medium">Received</th><th className="px-3 py-2 text-right font-medium">Refunds</th><th className="px-3 py-2 text-right font-medium">Net received</th><th className="px-3 py-2 text-right font-medium">Discounts</th><th className="px-3 py-2 text-right font-medium">Failed</th><th className="py-2 pl-3 text-right font-medium">Est. recurring / month</th></tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.stream} className="border-b">
              <td className="py-2 pr-3 font-medium text-olive-950">{r.label}</td>
              <td className="px-3 py-2 text-right tabular-nums">{formatPrice(r.received)}</td>
              <td className="px-3 py-2 text-right tabular-nums text-red-700">{r.refunds ? `−${formatPrice(r.refunds)}` : formatPrice(0)}</td>
              <td className="px-3 py-2 text-right font-semibold tabular-nums">{formatPrice(r.net)}</td>
              <td className="px-3 py-2 text-right tabular-nums">{formatPrice(Math.round(r.discounts * 100) / 100)}</td>
              <td className="px-3 py-2 text-right tabular-nums text-muted-foreground">{formatPrice(r.failed)}</td>
              <td className="py-2 pl-3 text-right tabular-nums">{r.recurring === null ? <span className="text-muted-foreground">One-time</span> : formatPrice(Math.round(r.recurring * 100) / 100)}</td>
            </tr>
          ))}
          <tr className="font-semibold text-olive-950">
            <td className="py-2 pr-3">Total</td>
            <td className="px-3 py-2 text-right tabular-nums">{formatPrice(total("received"))}</td>
            <td className="px-3 py-2 text-right tabular-nums">{total("refunds") ? `−${formatPrice(total("refunds"))}` : formatPrice(0)}</td>
            <td className="px-3 py-2 text-right tabular-nums">{formatPrice(total("net"))}</td>
            <td className="px-3 py-2 text-right tabular-nums">{formatPrice(Math.round(total("discounts") * 100) / 100)}</td>
            <td className="px-3 py-2 text-right tabular-nums">{formatPrice(total("failed"))}</td>
            <td className="py-2 pl-3 text-right tabular-nums">{formatPrice(Math.round(recurring * 100) / 100)}</td>
          </tr>
        </tbody>
      </table>
      <p className="mt-3 text-xs text-muted-foreground">Sample payments. With Stripe connected, received amounts, refunds and discounts come from Stripe invoices and webhooks.</p>
    </div>
  );
}

export function EmployeeTable({ facts, regions, range, label, title = "Employee performance" }: { facts: Facts; regions: RegionalGroup[]; range: DateRange; label: string; title?: string }) {
  const users = useStore(userStore);
  const teams = useTeams();
  const rows = useMemo(() => {
    const staff = users.filter((u) => u.role !== "user" && regions.some((g) => groupsAssignedTo(u.id, [g], teams).length > 0));
    return staff.map((u) => {
      const states = [...new Set(groupsAssignedTo(u.id, regions, teams).flatMap((g) => g.states))].sort();
      const scoped = scopeFacts(facts, { kind: "region", group: { states, tiers: [] } });
      return { user: u, perf: employeePerformance(scoped, u.id, states, range) };
    });
  }, [users, regions, teams, facts, range]);
  const cols = [["newMembers", "New members"], ["conversions", "Paid conversions"], ["businessesAdded", "Businesses added"], ["verifiedListings", "Verified listings"], ["appointmentsCompleted", "Appointments"], ["sponsorshipSales", "Sponsorship sales"]] as const;
  return (
    <Panel title={title} subtitle={`${label}. Credit goes to the employee who originally acquired or created each account, not whoever edited it last.`}
      action={<Button variant="outline" size="sm" disabled={rows.length === 0} onClick={() => downloadCsv(`employee-performance-${range.from}.csv`, [["employee", "states", ...cols.map((c) => c[0])], ...rows.map((r) => [r.user.name, r.perf.states.join(" "), ...cols.map((c) => r.perf[c[0]])])])}><Download /> CSV</Button>}>
      {rows.length === 0 ? <p className="text-sm text-muted-foreground">No employees are assigned to these regions yet.</p> : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[46rem] text-sm">
            <thead className="text-left text-xs text-muted-foreground"><tr className="border-b"><th className="py-2 pr-3 font-medium">Employee</th><th className="px-3 py-2 font-medium">Assigned states</th>{cols.map(([, l]) => <th key={l} className="px-3 py-2 text-right font-medium">{l}</th>)}</tr></thead>
            <tbody>
              {rows.map(({ user, perf }) => (
                <tr key={user.id} className="border-b align-top">
                  <td className="py-2 pr-3"><AdminMemberLink userId={user.id} name={user.name} /></td>
                  <td className="px-3 py-2 text-xs text-muted-foreground">{perf.states.length > 8 ? `${perf.states.slice(0, 8).join(", ")} +${perf.states.length - 8}` : perf.states.join(", ")}</td>
                  {cols.map(([k]) => <td key={k} className="px-3 py-2 text-right tabular-nums">{k === "sponsorshipSales" ? `${formatPrice(perf.sponsorshipSales)} (${perf.sponsorshipCount})` : perf[k]}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Panel>
  );
}

function EngagementTable({ rows, factsOf, range }: { rows: { id: string; name: string }[]; factsOf: (id: string) => Facts; range: DateRange }) {
  const data = useMemo(() => rows.map((r) => ({ ...r, summary: engagementSummary(factsOf(r.id), range) })), [rows, factsOf, range]);
  const kinds = data[0]?.summary.counts ?? [];
  return (
    <Panel title="Member engagement & services" subtitle="Are members using the platform after signing up? Directory searches, profile, resource and benefit views are sample tracking data plus anything recorded in this browser; appointments and service purchases come from their own records.">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[48rem] text-sm">
          <thead className="text-left text-xs text-muted-foreground"><tr className="border-b"><th className="py-2 pr-3 font-medium">Scope</th>{kinds.map((k) => <th key={k.key} className="px-3 py-2 text-right font-medium">{k.label}</th>)}<th className="py-2 pl-3 text-right font-medium">Active members</th></tr></thead>
          <tbody>
            {data.map((r) => (
              <tr key={r.id} className="border-b">
                <td className="py-2 pr-3 font-medium text-olive-950">{r.name}</td>
                {r.summary.counts.map((c) => <td key={c.key} className="px-3 py-2 text-right tabular-nums">{c.value.toLocaleString("en-US")}</td>)}
                <td className="py-2 pl-3 text-right tabular-nums">{r.summary.activeMembers}{r.summary.activeShare !== null ? <span className="ml-1 text-xs text-muted-foreground">({r.summary.activeShare.toFixed(0)}%)</span> : null}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Panel>
  );
}
