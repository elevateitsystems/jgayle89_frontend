"use client";

import { useMemo, useState } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Panel } from "@/components/dashboard/panel";
import { FilterField } from "@/components/shared/multi-select";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { formatPrice } from "@/features/membership/access";
import { useRegions, useTeams } from "@/features/members/hooks";
import {
  EMPLOYEE_TARGET_FIELD, TARGET_METRIC_LABEL, TARGET_TO_METRIC, employeePerformance, periodKeyFor, regionMetrics, scopeFacts, scoreTarget,
  type DateRange, type Facts,
} from "@/features/regions/analytics";
import { groupsAssignedTo } from "@/features/regions/rules";
import { ALL_REPORTS, useReportAccess, useTargets } from "@/features/regions/use-region-analytics";
import { useSession } from "@/hooks/use-session";
import { useStore } from "@/hooks/use-store";
import { hasPermission, isAdmin } from "@/lib/permissions";
import { todayISO } from "@/lib/date";
import { downloadCsv } from "@/lib/download";
import { analyticsService } from "@/services/analytics-service";
import { userStore } from "@/services/user-service";
import { ProgressBar, TargetStatusPill } from "./shared";
import type { PerformanceTarget, RegionalGroup, RegionReportKey, TargetMetric, TargetPeriod } from "@/types";

const PERIOD_LABEL: Record<TargetPeriod, string> = { monthly: "Monthly", quarterly: "Quarterly", annual: "Annual" };
const isMoney = (m: TargetMetric) => m === "revenue" || m === "sponsorship_revenue";

/** Actual value for a target over its own period, using the same metric functions as the dashboard. */
export function useTargetActuals(facts: Facts, regionFacts: Map<string, Facts>, regions: RegionalGroup[]) {
  const teams = useTeams();
  return useMemo(() => (t: PerformanceTarget, r: DateRange) => {
    if (t.subject === "region") {
      const f = regionFacts.get(t.subjectId);
      return f ? regionMetrics(f, r)[TARGET_TO_METRIC[t.metric]] ?? 0 : 0;
    }
    const states = [...new Set(groupsAssignedTo(t.subjectId, regions, teams).flatMap((g) => g.states))];
    const scoped = states.length ? scopeFacts(facts, { kind: "region", group: { states, tiers: [] } }) : facts;
    return Number(employeePerformance(scoped, t.subjectId, states, r)[EMPLOYEE_TARGET_FIELD[t.metric]]) || 0;
  }, [facts, regionFacts, regions, teams]);
}

export function TargetsBoard({ facts, regionFacts, regions, subjectFilter }: { facts: Facts; regionFacts: Map<string, Facts>; regions: RegionalGroup[]; subjectFilter?: { regionId: string; staffIds: string[] } }) {
  const user = useSession();
  const targets = useTargets();
  const users = useStore(userStore);
  const actualFor = useTargetActuals(facts, regionFacts, regions);
  const today = todayISO();
  const [editing, setEditing] = useState<Partial<PerformanceTarget> | null>(null);
  const canEdit = hasPermission(user, "regional_targets.manage");
  const visibleRegionIds = useMemo(() => new Set(regions.map((g) => g.id)), [regions]);
  const scored = useMemo(() => targets
    .filter((t) => (subjectFilter ? (t.subject === "region" ? t.subjectId === subjectFilter.regionId : subjectFilter.staffIds.includes(t.subjectId)) : t.subject === "employee" || visibleRegionIds.has(t.subjectId)))
    .map((t) => scoreTarget(t, actualFor, today))
    .sort((a, b) => b.range.to.localeCompare(a.range.to)), [targets, subjectFilter, actualFor, today, visibleRegionIds]);
  const subjectName = (t: PerformanceTarget) => (t.subject === "region" ? regions.find((g) => g.id === t.subjectId)?.name : users.find((u) => u.id === t.subjectId)?.name) ?? t.subjectId;

  // Leaderboard: average pace across each region's current (not finished) targets.
  const leaderboard = useMemo(() => {
    if (subjectFilter) return [];
    return regions.map((g) => {
      const mine = scored.filter((s) => s.target.subject === "region" && s.target.subjectId === g.id && s.status !== "upcoming");
      const live = mine.filter((s) => s.status !== "met" && s.status !== "missed");
      const pace = live.length ? live.reduce((n, s) => n + (s.expected > 0 ? s.actual / s.expected : 1), 0) / live.length : null;
      return { group: g, pace, ahead: mine.filter((s) => s.status === "ahead" || s.status === "met").length, behind: mine.filter((s) => s.status === "behind" || s.status === "missed").length, count: mine.length };
    }).sort((a, b) => (b.pace ?? -1) - (a.pace ?? -1));
  }, [regions, scored, subjectFilter]);

  return (
    <div className="space-y-6">
      {!subjectFilter && (
        <Panel title="Regional scoreboard" subtitle="Ranked by average pace against each region's current targets.">
          {leaderboard.every((r) => r.count === 0) ? <p className="text-sm text-muted-foreground">No targets set yet.</p> : (
            <ol className="divide-y">
              {leaderboard.map((r, i) => {
                const status = r.pace === null ? null : r.pace >= 1.1 ? "ahead" : r.pace >= 0.9 ? "on_track" : "behind";
                return (
                  <li key={r.group.id} className="flex flex-wrap items-center gap-3 py-3">
                    <span className="w-6 font-heading text-lg font-semibold tabular-nums text-muted-foreground">{i + 1}</span>
                    <span className="min-w-0 flex-1"><span className="block font-semibold text-olive-950">{r.group.name}</span><span className="block text-xs text-muted-foreground">{r.count} target{r.count === 1 ? "" : "s"} · {r.ahead} ahead or met · {r.behind} behind or missed</span></span>
                    <span className="text-sm tabular-nums text-muted-foreground">{r.pace === null ? "No live targets" : `${Math.round(r.pace * 100)}% of expected pace`}</span>
                    {status && <TargetStatusPill status={status} />}
                  </li>
                );
              })}
            </ol>
          )}
        </Panel>
      )}

      <Panel title={subjectFilter ? "Goals" : "Targets"} subtitle="Monthly, quarterly and annual targets for regions and individual employees."
        action={
          <div className="flex gap-2">
            <Button variant="outline" size="sm" disabled={scored.length === 0} onClick={() => downloadCsv("targets.csv", [["subject", "name", "metric", "period", "target", "actual", "expected_to_date", "progress_pct", "status"], ...scored.map((s) => [s.target.subject, subjectName(s.target), s.target.metric, s.target.periodKey, s.target.target, s.actual, Math.round(s.expected * 100) / 100, s.progress === null ? "" : Math.round(s.progress), s.status])])}>CSV</Button>
            {canEdit && <Button size="sm" onClick={() => setEditing({ subject: subjectFilter ? "region" : "region", subjectId: subjectFilter?.regionId ?? regions[0]?.id, metric: "new_members", period: "monthly", periodKey: periodKeyFor("monthly", today), target: 5 })}><Plus /> Add target</Button>}
          </div>
        }>
        {scored.length === 0 ? <p className="text-sm text-muted-foreground">No targets yet.{canEdit ? " Add one to start tracking progress." : ""}</p> : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[46rem] text-sm">
              <thead className="text-left text-xs text-muted-foreground"><tr className="border-b"><th className="py-2 pr-3 font-medium">For</th><th className="px-3 py-2 font-medium">Metric</th><th className="px-3 py-2 font-medium">Period</th><th className="px-3 py-2 text-right font-medium">Actual / target</th><th className="px-3 py-2 font-medium">Progress</th><th className="px-3 py-2 font-medium">Status</th>{canEdit && <th className="py-2 pl-3"><span className="sr-only">Actions</span></th>}</tr></thead>
              <tbody>
                {scored.map((s) => {
                  const fmt = (v: number) => (isMoney(s.target.metric) ? formatPrice(Math.round(v)) : Math.round(v * 10) / 10);
                  return (
                    <tr key={s.target.id} className="border-b align-middle">
                      <td className="py-2 pr-3"><span className="font-medium text-olive-950">{subjectName(s.target)}</span><span className="block text-xs text-muted-foreground">{s.target.subject === "region" ? "Region" : "Employee"}</span></td>
                      <td className="px-3 py-2">{TARGET_METRIC_LABEL[s.target.metric]}</td>
                      <td className="px-3 py-2">{PERIOD_LABEL[s.target.period]} · {s.target.periodKey}</td>
                      <td className="px-3 py-2 text-right tabular-nums">{fmt(s.actual)} / {fmt(s.target.target)}<span className="block text-xs text-muted-foreground">expected by now {fmt(s.expected)}</span></td>
                      <td className="px-3 py-2"><ProgressBar value={s.progress} label={`${Math.round(s.progress ?? 0)}% of target`} /><span className="text-xs text-muted-foreground">{s.progress === null ? "—" : `${Math.round(s.progress)}%`}</span></td>
                      <td className="px-3 py-2"><TargetStatusPill status={s.status} /></td>
                      {canEdit && (
                        <td className="py-2 pl-3 text-right whitespace-nowrap">
                          <Button variant="ghost" size="icon-sm" aria-label={`Edit target for ${subjectName(s.target)}`} onClick={() => setEditing(s.target)}><Pencil /></Button>
                          <Button variant="ghost" size="icon-sm" aria-label={`Delete target for ${subjectName(s.target)}`} onClick={() => { if (user) { analyticsService.removeTarget(s.target.id, user); toast.success("Target deleted"); } }}><Trash2 /></Button>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <details className="mt-4 rounded-md bg-sand-50 p-3 text-xs text-muted-foreground">
          <summary className="cursor-pointer font-medium text-olive-950">How status is calculated</summary>
          <p className="mt-2">Expected to date = target × (days elapsed ÷ days in the period). Pace = actual ÷ expected. <strong>Ahead</strong> at 110% or more, <strong>On track</strong> from 90%, otherwise <strong>Behind</strong>. Once a period ends the target is <strong>Met</strong> (actual ≥ target) or <strong>Missed</strong>. Region targets count everything in the region&apos;s states; employee targets count only accounts the employee originally acquired or created (sponsorship targets count sales they closed). Every input is listed under Overview by clicking the number.</p>
        </details>
      </Panel>
      {editing && <TargetDialog initial={editing} regions={regions} onClose={() => setEditing(null)} />}
    </div>
  );
}

function TargetDialog({ initial, regions, onClose }: { initial: Partial<PerformanceTarget>; regions: RegionalGroup[]; onClose: () => void }) {
  const user = useSession();
  const users = useStore(userStore);
  const staff = users.filter((u) => u.role !== "user");
  const [v, setV] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const today = todayISO();
  const keyOptions = (p: TargetPeriod) => {
    const out = new Set<string>();
    for (let i = -2; i <= 12; i++) {
      const d = new Date(`${today}T00:00:00Z`);
      d.setUTCMonth(d.getUTCMonth() + i);
      out.add(periodKeyFor(p, d.toISOString().slice(0, 10)));
    }
    return [...out];
  };
  function save(e: React.FormEvent) {
    e.preventDefault();
    if (!user) return;
    try {
      analyticsService.saveTarget({ id: v.id, subject: v.subject!, subjectId: v.subjectId!, metric: v.metric!, period: v.period!, periodKey: v.periodKey!, target: Number(v.target) }, user);
      toast.success(v.id ? "Target updated" : "Target added");
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't save the target.");
    }
  }
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader><DialogTitle>{v.id ? "Edit target" : "Add target"}</DialogTitle><DialogDescription>Targets are compared with the same figures shown on the dashboard.</DialogDescription></DialogHeader>
        <form onSubmit={save} className="grid gap-4 sm:grid-cols-2">
          <FilterField label="Target for" htmlFor="tg-subject">
            <NativeSelect id="tg-subject" value={v.subject} onChange={(e) => setV({ ...v, subject: e.target.value as PerformanceTarget["subject"], subjectId: e.target.value === "region" ? regions[0]?.id : staff[0]?.id })}><option value="region">A region</option><option value="employee">An employee</option></NativeSelect>
          </FilterField>
          <FilterField label={v.subject === "region" ? "Region" : "Employee"} htmlFor="tg-id">
            <NativeSelect id="tg-id" value={v.subjectId} onChange={(e) => setV({ ...v, subjectId: e.target.value })}>
              {(v.subject === "region" ? regions.map((g) => ({ id: g.id, name: g.name })) : staff).map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
            </NativeSelect>
          </FilterField>
          <FilterField label="Metric" htmlFor="tg-metric">
            <NativeSelect id="tg-metric" value={v.metric} onChange={(e) => setV({ ...v, metric: e.target.value as TargetMetric })}>
              {(Object.keys(TARGET_METRIC_LABEL) as TargetMetric[]).filter((m) => v.subject === "region" || m !== "revenue").map((m) => <option key={m} value={m}>{TARGET_METRIC_LABEL[m]}</option>)}
            </NativeSelect>
          </FilterField>
          <FilterField label="Target" htmlFor="tg-target"><Input id="tg-target" type="number" min={1} step={1} value={v.target ?? ""} onChange={(e) => setV({ ...v, target: Number(e.target.value) })} required /></FilterField>
          <FilterField label="Period" htmlFor="tg-period">
            <NativeSelect id="tg-period" value={v.period} onChange={(e) => { const p = e.target.value as TargetPeriod; setV({ ...v, period: p, periodKey: periodKeyFor(p, today) }); }}>
              {(Object.keys(PERIOD_LABEL) as TargetPeriod[]).map((p) => <option key={p} value={p}>{PERIOD_LABEL[p]}</option>)}
            </NativeSelect>
          </FilterField>
          <FilterField label="Which period" htmlFor="tg-key">
            <NativeSelect id="tg-key" value={v.periodKey} onChange={(e) => setV({ ...v, periodKey: e.target.value })}>{keyOptions(v.period ?? "monthly").map((k) => <option key={k} value={k}>{k}</option>)}</NativeSelect>
          </FilterField>
          {error && <p role="alert" className="text-sm text-destructive sm:col-span-2">{error}</p>}
          <DialogFooter className="sm:col-span-2"><Button type="button" variant="outline" onClick={onClose}>Cancel</Button><Button type="submit">Save target</Button></DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

const REPORT_LABEL: Record<RegionReportKey, string> = { overview: "Overview", trends: "Trends", revenue: "Revenue", employees: "Employees", engagement: "Engagement", targets: "Goals & scoreboard" };

/** Admin control: which regions and report sections each employee may open. */
export function ReportAccessManager() {
  const user = useSession();
  const users = useStore(userStore);
  const regions = useRegions();
  const teams = useTeams();
  const access = useReportAccess();
  const staff = users.filter((u) => u.role === "staff");
  if (!isAdmin(user)) return <p className="text-sm text-muted-foreground">Only administrators can change report access.</p>;
  function save(id: string, patch: { regions?: "all" | "assigned" | string[]; reports?: RegionReportKey[] }) {
    if (!user) return;
    const current = access.find((a) => a.id === id) ?? { regions: "assigned" as const, reports: ["overview", "trends", "employees", "engagement", "targets"] as RegionReportKey[] };
    analyticsService.saveReportAccess({ id, regions: patch.regions ?? current.regions, reports: patch.reports ?? current.reports }, user);
    toast.success("Report access updated");
  }
  return (
    <Panel title="Report access" subtitle="Choose which regions and report sections each employee can open. Employees also need “View reports” to open Reports & Analytics.">
      <ul className="divide-y">
        {staff.map((s) => {
          const a = access.find((x) => x.id === s.id);
          const mode = !a || a.regions === "assigned" ? "assigned" : a.regions === "all" ? "all" : "custom";
          const picked = Array.isArray(a?.regions) ? a.regions : [];
          const reports = a?.reports ?? ["overview", "trends", "employees", "engagement", "targets"];
          return (
            <li key={s.id} className="space-y-3 py-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span><span className="font-semibold text-olive-950">{s.name}</span><span className="block text-xs text-muted-foreground">{hasPermission(s, "reports.view") ? "Can open Reports" : "No “View reports” permission yet"} · assigned to {groupsAssignedTo(s.id, regions, teams).length} region(s)</span></span>
                <NativeSelect aria-label={`Regions ${s.name} can see`} value={mode} className="w-56" onChange={(e) => save(s.id, { regions: e.target.value === "custom" ? groupsAssignedTo(s.id, regions, teams).map((g) => g.id) : (e.target.value as "all" | "assigned") })}>
                  <option value="assigned">Only their assigned regions</option><option value="all">All regions and company totals</option><option value="custom">Selected regions</option>
                </NativeSelect>
              </div>
              {mode === "custom" && (
                <fieldset className="flex flex-wrap gap-x-4 gap-y-2"><legend className="sr-only">Regions</legend>
                  {regions.map((g) => <label key={g.id} className="flex items-center gap-2 text-sm"><Checkbox checked={picked.includes(g.id)} onCheckedChange={(on) => save(s.id, { regions: on ? [...picked, g.id] : picked.filter((x) => x !== g.id) })} />{g.name}</label>)}
                </fieldset>
              )}
              <fieldset className="flex flex-wrap gap-x-4 gap-y-2"><legend className="mb-1 text-xs font-medium text-muted-foreground">Report sections</legend>
                {ALL_REPORTS.map((r) => <label key={r} className="flex items-center gap-2 text-sm"><Checkbox checked={reports.includes(r)} onCheckedChange={(on) => save(s.id, { reports: on ? [...reports, r] : reports.filter((x) => x !== r) })} />{REPORT_LABEL[r]}</label>)}
              </fieldset>
            </li>
          );
        })}
      </ul>
    </Panel>
  );
}
