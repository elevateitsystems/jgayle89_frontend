"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, Download } from "lucide-react";
import { AdminBusinessLink, AdminMemberLink } from "@/components/admin/entity-links";
import { PageHeader } from "@/components/admin/page-header";
import { RegionAssignees, StateChips } from "@/components/admin/region-summary";
import { Panel } from "@/components/dashboard/panel";
import { Button, buttonVariants } from "@/components/ui/button";
import { NativeSelect } from "@/components/ui/native-select";
import { stateName } from "@/data/us-states";
import { formatPrice } from "@/features/membership/access";
import { useTeams } from "@/features/members/hooks";
import { METRIC_INFO, compareMetrics, employeePerformance, netReceived, regionMetrics, scopeFacts, within, type MetricKey } from "@/features/regions/analytics";
import { groupsAssignedTo } from "@/features/regions/rules";
import { useRegionAccess, useRegionFacts } from "@/features/regions/use-region-analytics";
import { useStore } from "@/hooks/use-store";
import { formatDate } from "@/lib/date";
import { cn } from "@/lib/utils";
import { userStore } from "@/services/user-service";
import { OVERVIEW_METRICS, RevenueTable, EmployeeTable, RegionTrend } from "./region-analytics";
import { DeltaText, DrillSheet, MetricCard, PeriodFilter, exportMetricsCsv, formatMetric, usePeriod, type DrillTarget } from "./shared";
import { TargetsBoard } from "./targets";

const STATE_COLUMNS: MetricKey[] = ["totalMembers", "newMembers", "activePaid", "totalBusinesses", "mrr", "revenue", "conversions", "cancellations"];

/** Reports → Regions → one region: summary, trends, states, employees and goals. `?state=FL` drills into one state. */
export function RegionPerformance({ id }: { id: string }) {
  const access = useRegionAccess();
  const facts = useRegionFacts();
  const users = useStore(userStore);
  const teams = useTeams();
  const period = usePeriod();
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const [drill, setDrill] = useState<DrillTarget | null>(null);
  const [metric, setMetric] = useState<MetricKey>("newMembers");
  const group = access.regions.find((g) => g.id === id);
  const state = params.get("state") ?? "";

  const regionFacts = useMemo(() => (group ? scopeFacts(facts, { kind: "region", group }) : facts), [facts, group]);
  const regionMap = useMemo(() => new Map(group ? [[group.id, regionFacts]] : []), [group, regionFacts]);
  const metrics = useMemo(() => compareMetrics(regionFacts, period.range, period.previous), [regionFacts, period.range, period.previous]);
  const stateRows = useMemo(() => (group ? group.states.map((s) => {
    const f = scopeFacts(regionFacts, { kind: "state", state: s });
    return { state: s, facts: f, metrics: compareMetrics(f, period.range, period.previous) };
  }) : []), [group, regionFacts, period.range, period.previous]);
  const staffIds = useMemo(() => (group ? users.filter((u) => u.role !== "user" && groupsAssignedTo(u.id, [group], teams).length > 0).map((u) => u.id) : []), [group, users, teams]);

  if (!group) {
    return (
      <>
        <PageHeader title="Region not available" description="This region doesn't exist or isn't one you have access to." />
        <Link href="/admin/reports" className={buttonVariants({ variant: "outline" })}><ArrowLeft /> Back to reports</Link>
      </>
    );
  }
  const can = (k: (typeof access.reports)[number]) => access.reports.includes(k);
  const setState = (s: string) => router.replace(s ? `${pathname}?state=${s}` : pathname, { scroll: false });

  return (
    <>
      <Link href="/admin/reports" className="mb-3 inline-flex items-center gap-1 text-sm font-medium text-olive-700 hover:underline"><ArrowLeft className="size-4" /> Reports &amp; analytics</Link>
      <PageHeader title={group.name} description={group.description || `${group.states.length} states`}
        actions={<Button variant="outline" onClick={() => exportMetricsCsv(`${group.name.replace(/\W+/g, "-").toLowerCase()}-${period.range.from}.csv`, [{ name: group.name, metrics }, ...stateRows.map((r) => ({ name: `${group.name} · ${r.state}`, metrics: r.metrics }))], [...OVERVIEW_METRICS, "revenue", "conversions"], period.range)}><Download /> Export CSV</Button>} />
      <div className="mb-5 grid gap-4 lg:grid-cols-[1fr_auto]">
        <div className="space-y-2 text-sm"><StateChips states={group.states} max={12} /><p className="text-muted-foreground">Responsible: <RegionAssignees group={group} /></p></div>
        <div className="grid gap-3 sm:grid-cols-2 lg:w-[28rem]"><PeriodFilter period={period} /></div>
      </div>

      <div className="space-y-6">
        {can("overview") && (
          <section aria-label="Regional overview" className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
            {OVERVIEW_METRICS.map((m) => <MetricCard key={m} metric={m} d={metrics[m]} previousLabel={period.previousLabel} onOpen={() => setDrill({ metric: m, title: group.name, facts: regionFacts, range: period.range })} />)}
          </section>
        )}

        {can("trends") && (
          <Panel title="Trend" subtitle={`${period.label} and the periods before it`} action={
            <NativeSelect aria-label="Trend metric" value={metric} onChange={(e) => setMetric(e.target.value as MetricKey)} className="w-52">
              {(["newMembers", "conversions", "newBusinesses", "revenue", "mrr", "cancellations", "appointmentsCompleted"] as MetricKey[]).map((m) => <option key={m} value={m}>{METRIC_INFO[m].label}</option>)}
            </NativeSelect>
          }>
            <RegionTrend facts={facts} regionFacts={regionMap} regions={[group]} allIds={access.regions.map((g) => g.id)} granularity={period.state.granularity} range={period.range} metric={metric} mode="bar" />
          </Panel>
        )}

        <Panel title="States in this region" subtitle="Select a state to review its members, businesses, revenue and employee activity.">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[52rem] text-sm">
              <thead className="text-left text-xs text-muted-foreground"><tr className="border-b"><th className="py-2 pr-3 font-medium">State</th>{STATE_COLUMNS.map((m) => <th key={m} className="px-3 py-2 text-right font-medium" title={METRIC_INFO[m].definition}>{METRIC_INFO[m].label}</th>)}</tr></thead>
              <tbody>
                {stateRows.map((r) => (
                  <tr key={r.state} className={cn("border-b", state === r.state && "bg-olive-50")}>
                    <td className="py-2 pr-3"><button type="button" onClick={() => setState(state === r.state ? "" : r.state)} aria-expanded={state === r.state} className="font-semibold text-olive-950 hover:underline">{stateName(r.state)}</button></td>
                    {STATE_COLUMNS.map((m) => (
                      <td key={m} className="px-3 py-2 text-right">
                        <button type="button" className="tabular-nums hover:underline" onClick={() => setDrill({ metric: m, title: stateName(r.state), facts: r.facts, range: period.range })}>{formatMetric(m, r.metrics[m].value)}</button>
                        <span className="block"><DeltaText metric={m} d={r.metrics[m]} /></span>
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>

        {state && group.states.includes(state) && <StateDetail state={state} facts={stateRows.find((r) => r.state === state)!.facts} range={period.range} staffIds={staffIds} onClose={() => setState("")} canRevenue={can("revenue")} />}

        {can("employees") && <EmployeeTable facts={facts} regions={[group]} range={period.range} label={period.label} title="Assigned employees" />}
        {can("revenue") && <Panel title="Revenue" subtitle={period.label}><RevenueTable facts={regionFacts} range={period.range} /></Panel>}
        {can("targets") && <TargetsBoard facts={facts} regionFacts={regionMap} regions={access.regions} subjectFilter={{ regionId: group.id, staffIds }} />}
      </div>
      <DrillSheet target={drill} onClose={() => setDrill(null)} />
    </>
  );
}

function StateDetail({ state, facts, range, staffIds, onClose, canRevenue }: { state: string; facts: ReturnType<typeof scopeFacts>; range: { from: string; to: string }; staffIds: string[]; onClose: () => void; canRevenue: boolean }) {
  const users = useStore(userStore);
  const [tab, setTab] = useState<"members" | "businesses" | "employees">("members");
  const m = regionMetrics(facts, range);
  const staff = users.filter((u) => staffIds.includes(u.id) || facts.members.some((x) => x.acquiredBy === u.id) || facts.businesses.some((b) => b.createdBy === u.id));
  return (
    <Panel title={`${stateName(state)} — detail`} subtitle={`${formatDate(range.from)} – ${formatDate(range.to)}`} action={<Button variant="ghost" size="sm" onClick={onClose}>Close</Button>}>
      <dl className="mb-4 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
        <div><dt className="text-xs text-muted-foreground">Members</dt><dd className="font-heading text-2xl font-semibold tabular-nums">{m.totalMembers}</dd></div>
        <div><dt className="text-xs text-muted-foreground">Businesses</dt><dd className="font-heading text-2xl font-semibold tabular-nums">{m.totalBusinesses}</dd></div>
        {canRevenue && <div><dt className="text-xs text-muted-foreground">Revenue received</dt><dd className="font-heading text-2xl font-semibold tabular-nums">{formatPrice(netReceived(facts.payments.filter((p) => within(p.date, range))))}</dd></div>}
        <div><dt className="text-xs text-muted-foreground">Recurring (MRR)</dt><dd className="font-heading text-2xl font-semibold tabular-nums">{formatPrice(Math.round(m.mrr * 100) / 100)}</dd></div>
      </dl>
      <div role="tablist" aria-label={`${stateName(state)} records`} className="mb-3 inline-flex rounded-md border bg-white p-0.5">
        {(["members", "businesses", "employees"] as const).map((t) => <button key={t} role="tab" type="button" aria-selected={tab === t} onClick={() => setTab(t)} className={cn("h-9 rounded-[5px] px-3 text-sm font-medium capitalize", tab === t ? "bg-olive-700 text-white" : "hover:bg-sand-100")}>{t === "employees" ? "Employee activity" : t}</button>)}
      </div>
      {tab === "members" && (
        <ul className="divide-y text-sm">{facts.members.length === 0 ? <li className="py-2 text-muted-foreground">No members in this state.</li> : facts.members.map((x) => (
          <li key={x.id} className="flex flex-wrap justify-between gap-2 py-2"><span><AdminMemberLink userId={x.id} name={x.name} /><span className="block text-xs text-muted-foreground">{x.tiers.join(", ")} · joined {formatDate(x.joined)}</span></span><span className="text-xs text-muted-foreground">Acquired by {users.find((u) => u.id === x.acquiredBy)?.name ?? "self sign-up"}{x.maintainedBy && x.maintainedBy !== x.acquiredBy ? ` · maintained by ${users.find((u) => u.id === x.maintainedBy)?.name ?? x.maintainedBy}` : ""}</span></li>
        ))}</ul>
      )}
      {tab === "businesses" && (
        <ul className="divide-y text-sm">{facts.businesses.length === 0 ? <li className="py-2 text-muted-foreground">No businesses in this state.</li> : facts.businesses.map((b) => (
          <li key={b.id} className="flex flex-wrap justify-between gap-2 py-2"><span><AdminBusinessLink businessId={b.id} name={b.name} /><span className="block text-xs text-muted-foreground">{b.tier} · added {formatDate(b.added)}{b.verifiedOn ? ` · verified ${formatDate(b.verifiedOn)}` : ""}</span></span><span className="text-xs text-muted-foreground">Created by {users.find((u) => u.id === b.createdBy)?.name ?? "—"}{b.updatedBy && b.updatedBy !== b.createdBy ? ` · maintained by ${users.find((u) => u.id === b.updatedBy)?.name ?? b.updatedBy}` : ""}</span></li>
        ))}</ul>
      )}
      {tab === "employees" && (
        <ul className="divide-y text-sm">{staff.length === 0 ? <li className="py-2 text-muted-foreground">No employee activity in this state.</li> : staff.map((u) => {
          const p = employeePerformance(facts, u.id, [state], range);
          return <li key={u.id} className="flex flex-wrap justify-between gap-2 py-2"><AdminMemberLink userId={u.id} name={u.name} /><span className="text-xs text-muted-foreground">{p.newMembers} new members · {p.conversions} conversions · {p.businessesAdded} businesses · {p.verifiedListings} verified · {p.appointmentsCompleted} appointments · {formatPrice(p.sponsorshipSales)} sponsorships</span></li>;
        })}</ul>
      )}
    </Panel>
  );
}
