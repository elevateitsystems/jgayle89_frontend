"use client";

/**
 * Financial Readiness settings (spec Step 15): pricing, plan discounts, included appointments, availability,
 * modules, planning assumptions, indicator thresholds and reference data. Every save creates a new version — older
 * versions stay so published reports keep the assumptions they were calculated with.
 */
import { useState } from "react";
import { toast } from "sonner";
import { Panel } from "@/components/dashboard/panel";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NumField, RateField } from "@/components/financial/format";
import { ALL_MODULES, MODULE_LABEL, assessmentInfo } from "@/features/financial/assessments";
import { useFinancialSettings, useReferenceRules, useSettingsVersions } from "@/features/financial/hooks";
import { useSession } from "@/hooks/use-session";
import { formatDate } from "@/lib/date";
import { hasPermission, isAdmin } from "@/lib/permissions";
import { cn } from "@/lib/utils";
import { financialService } from "@/services/financial-service";
import type { FinancialSettings, PlanningAssumptions, ReferenceRule } from "@/types";

const TIERS = ["Free", "Plus", "Pro"];
const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const n0 = (v: number | null) => v ?? 0;

export function FinancialSettingsAdmin() {
  const user = useSession();
  const current = useFinancialSettings();
  const versions = useSettingsVersions();
  const [s, setS] = useState<FinancialSettings>(current);
  const [times, setTimes] = useState(current.availability.times.join(", "));
  const canEdit = !!user && (isAdmin(user) || hasPermission(user, "financial.settings"));
  const dirty = JSON.stringify({ ...s, availability: { ...s.availability, times: times.split(",").map((t) => t.trim()).filter(Boolean) } }) !== JSON.stringify(current);
  if (!user) return null;

  const setA = (patch: Partial<PlanningAssumptions>) => setS({ ...s, assumptions: { ...s.assumptions, ...patch } });
  const setOffer = (i: number, patch: Partial<FinancialSettings["offerings"][number]>) => setS({ ...s, offerings: s.offerings.map((o, j) => (j === i ? { ...o, ...patch } : o)) });
  const save = () => {
    const parsed = times.split(",").map((t) => t.trim()).filter(Boolean);
    if (parsed.some((t) => !/^\d{2}:\d{2}$/.test(t))) return toast.error("Times must look like 09:00, 13:30.");
    try {
      const { assumptions, thresholds, offerings, modules, appointmentMinutes, actionPlanDays } = s;
      financialService.saveSettings({ assumptions, thresholds, offerings, modules, appointmentMinutes, actionPlanDays, availability: { ...s.availability, times: parsed } }, user);
      toast.success("Settings saved as a new version. Existing reports keep their original assumptions.");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't save.");
    }
  };

  return (
    <div className="space-y-6">
      {!canEdit && <p className="rounded-md bg-sand-50 p-3 text-sm text-muted-foreground">You can view these settings. Changing them needs “Manage financial settings”.</p>}
      <fieldset disabled={!canEdit} className="space-y-6">
        <Panel title="Assessments, pricing and included appointments" subtitle="Discounts are a percentage off the price. Included appointments are per plan per calendar year.">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] text-sm">
              <thead><tr className="border-b text-left text-xs text-muted-foreground"><th className="py-2 pr-2 font-medium">Offered</th><th className="py-2 pr-2 font-medium">Assessment</th><th className="py-2 pr-2 font-medium">Price (USD)</th>{TIERS.map((t) => <th key={t} className="py-2 pr-2 font-medium">{t} discount %</th>)}{TIERS.map((t) => <th key={`i${t}`} className="py-2 pr-2 font-medium">{t} included</th>)}</tr></thead>
              <tbody>
                {s.offerings.map((o, i) => (
                  <tr key={o.type} className="border-b last:border-0">
                    <td className="py-2 pr-2"><Checkbox aria-label={`Offer ${assessmentInfo(o.type).label}`} checked={o.enabled} onCheckedChange={(v) => setOffer(i, { enabled: !!v })} /></td>
                    <td className="py-2 pr-2 font-medium">{assessmentInfo(o.type).label}</td>
                    <td className="py-2 pr-2"><Input aria-label={`${assessmentInfo(o.type).label} price`} type="number" min={0} className="h-9 w-24" value={o.price} onChange={(e) => setOffer(i, { price: Math.max(0, Number(e.target.value)) })} /></td>
                    {TIERS.map((t) => <td key={t} className="py-2 pr-2"><Input aria-label={`${t} discount for ${assessmentInfo(o.type).label}`} type="number" min={0} max={100} className="h-9 w-20" value={o.discounts[t] ?? 0} onChange={(e) => setOffer(i, { discounts: { ...o.discounts, [t]: Math.min(100, Math.max(0, Number(e.target.value))) } })} /></td>)}
                    {TIERS.map((t) => <td key={`i${t}`} className="py-2 pr-2"><Input aria-label={`${t} included per year for ${assessmentInfo(o.type).label}`} type="number" min={0} className="h-9 w-20" value={o.included[t] ?? 0} onChange={(e) => setOffer(i, { included: { ...o.included, [t]: Math.max(0, Math.floor(Number(e.target.value))) } })} /></td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>

        <Panel title="Appointments and availability">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <NumField id="fs-min" label="Appointment length (minutes)" value={s.appointmentMinutes} onChange={(v) => setS({ ...s, appointmentMinutes: n0(v) })} />
            <NumField id="fs-days" label="Action plan window (days)" value={s.actionPlanDays} onChange={(v) => setS({ ...s, actionPlanDays: n0(v) })} />
            <div className="space-y-1.5 sm:col-span-2"><Label htmlFor="fs-times" className="text-sm font-medium">Daily start times</Label><Input id="fs-times" value={times} onChange={(e) => setTimes(e.target.value)} /></div>
          </div>
          <fieldset className="mt-4"><legend className="mb-2 text-sm font-medium">Days offered</legend>
            <div className="flex flex-wrap gap-3">{DAYS.map((d, i) => <label key={d} className="flex items-center gap-1.5 text-sm"><Checkbox checked={s.availability.weekdays.includes(i)} onCheckedChange={(v) => setS({ ...s, availability: { ...s.availability, weekdays: v ? [...s.availability.weekdays, i].sort() : s.availability.weekdays.filter((x) => x !== i) } })} />{d}</label>)}</div>
          </fieldset>
        </Panel>

        <Panel title="Modules" subtitle="Turned-off modules aren't added to new cases.">
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">{ALL_MODULES.map((m) => <label key={m} className="flex items-center gap-2 text-sm"><Checkbox checked={s.modules[m]} onCheckedChange={(v) => setS({ ...s, modules: { ...s.modules, [m]: !!v } })} />{MODULE_LABEL[m]}</label>)}</div>
        </Panel>

        <Panel title="Planning assumptions" subtitle="Defaults for new drafts. Staff with permission can adjust them per case.">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <RateField id="fa-hnc" label="Housing ÷ take-home (comfortable)" value={s.assumptions.housingNetComfortable} onChange={(v) => setA({ housingNetComfortable: n0(v) })} />
            <RateField id="fa-hnm" label="Housing ÷ take-home (maximum)" value={s.assumptions.housingNetMaximum} onChange={(v) => setA({ housingNetMaximum: n0(v) })} />
            <RateField id="fa-hgc" label="Debt ÷ gross (comfortable)" value={s.assumptions.housingGrossComfortable} onChange={(v) => setA({ housingGrossComfortable: n0(v) })} />
            <RateField id="fa-hgm" label="Debt ÷ gross (maximum)" value={s.assumptions.housingGrossMaximum} onChange={(v) => setA({ housingGrossMaximum: n0(v) })} />
            <RateField id="fa-tr" label="Transportation ÷ take-home" value={s.assumptions.transportationRatio} onChange={(v) => setA({ transportationRatio: n0(v) })} />
            <RateField id="fa-buf" label="Budget buffer" value={s.assumptions.bufferRate} onChange={(v) => setA({ bufferRate: n0(v) })} />
            <RateField id="fa-inf" label="Inflation" value={s.assumptions.inflation} onChange={(v) => setA({ inflation: n0(v) })} />
            <RateField id="fa-wr" label="Withdrawal rate" value={s.assumptions.withdrawalRate} onChange={(v) => setA({ withdrawalRate: n0(v) })} />
            {s.assumptions.growthRates.map((g, i) => <RateField key={i} id={`fa-g${i}`} label={`Growth scenario ${i + 1}`} value={g} onChange={(v) => setA({ growthRates: s.assumptions.growthRates.map((x, j) => (j === i ? n0(v) : x)) as [number, number, number] })} />)}
            <NumField id="fa-em" label="Emergency fund target (months)" value={s.assumptions.emergencyMonths} onChange={(v) => setA({ emergencyMonths: n0(v) })} />
            <RateField id="fa-mr" label="Mortgage rate" value={s.assumptions.mortgageRate} onChange={(v) => setA({ mortgageRate: n0(v) })} />
            <NumField id="fa-mt" label="Mortgage term (years)" value={s.assumptions.mortgageTermYears} onChange={(v) => setA({ mortgageTermYears: n0(v) })} />
            <RateField id="fa-vr" label="Vehicle rate" value={s.assumptions.vehicleRate} onChange={(v) => setA({ vehicleRate: n0(v) })} />
            <NumField id="fa-vt" label="Vehicle term (months)" value={s.assumptions.vehicleTermMonths} onChange={(v) => setA({ vehicleTermMonths: n0(v) })} />
            <RateField id="fa-tax" label="Effective tax rate (salary target)" value={s.assumptions.effectiveTaxRate} onChange={(v) => setA({ effectiveTaxRate: n0(v) })} />
          </div>
        </Panel>

        <Panel title="Indicator thresholds" subtitle="Cash-flow margin and DTI in percent; emergency coverage in months.">
          <div className="grid gap-4 sm:grid-cols-3">
            {(["cashFlow", "emergency", "dti"] as const).map((k) => (
              <fieldset key={k} className="space-y-2"><legend className="text-sm font-medium">{k === "cashFlow" ? "Cash-flow margin %" : k === "emergency" ? "Emergency months" : "Debt-to-income %"}</legend>
                <div className="flex gap-2">{s.thresholds[k].map((v, i) => <Input key={i} aria-label={`${k} threshold ${i + 1}`} type="number" className="h-9" value={v} onChange={(e) => setS({ ...s, thresholds: { ...s.thresholds, [k]: s.thresholds[k].map((x, j) => (j === i ? Number(e.target.value) : x)) as [number, number, number] } })} />)}</div>
              </fieldset>
            ))}
            <RateField id="ft-apr" label="High-interest APR flag" value={s.thresholds.highApr} onChange={(v) => setS({ ...s, thresholds: { ...s.thresholds, highApr: n0(v) } })} />
          </div>
        </Panel>
      </fieldset>

      {canEdit && (
        <div className="sticky bottom-4 z-10 flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-white p-3 shadow-card">
          <p className="text-sm text-muted-foreground">Current version {current.version} · saved {formatDate(current.updatedAt)} by {current.updatedByName}</p>
          <div className="flex gap-2"><Button variant="outline" disabled={!dirty} onClick={() => { setS(current); setTimes(current.availability.times.join(", ")); }}>Discard</Button><Button disabled={!dirty} onClick={save}>Save as version {current.version + 1}</Button></div>
        </div>
      )}

      <ReferenceData canEdit={canEdit} />

      <Panel title="Version history">
        <ol className="space-y-1 text-sm">{[...versions].sort((a, b) => b.version - a.version).map((v) => <li key={v.id} className="flex justify-between border-b py-1.5 last:border-0"><span>Version {v.version}{v.version === current.version ? " (current)" : ""}</span><span className="text-muted-foreground">{formatDate(v.updatedAt)} · {v.updatedByName}</span></li>)}</ol>
      </Panel>
    </div>
  );
}

function ReferenceData({ canEdit }: { canEdit: boolean }) {
  const user = useSession();
  const rules = useReferenceRules();
  const [editing, setEditing] = useState<ReferenceRule | null>(null);
  const save = () => {
    if (!editing || !user) return;
    try { financialService.saveReferenceRule(editing, user); toast.success("Reference rule reviewed and saved."); setEditing(null); } catch (e) { toast.error(e instanceof Error ? e.message : "Couldn't save."); }
  };
  return (
    <Panel title="Reference data" subtitle="Official rules kept separate from planning assumptions. Stale rules are shown as unavailable until reviewed against the official source.">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[760px] text-sm">
          <thead><tr className="border-b text-left text-xs text-muted-foreground"><th className="py-2 pr-3 font-medium">Rule</th><th className="py-2 pr-3 font-medium">Value</th><th className="py-2 pr-3 font-medium">Source</th><th className="py-2 pr-3 font-medium">Effective</th><th className="py-2 pr-3 font-medium">Reviewed</th><th className="py-2 pr-3 font-medium">Status</th><th /></tr></thead>
          <tbody>
            {rules.map((r) => (
              <tr key={r.id} className="border-b last:border-0">
                <td className="py-2 pr-3 font-medium">{r.name}<div className="text-xs font-normal text-muted-foreground">{r.population} · v{r.version}</div></td>
                <td className="py-2 pr-3">{r.value}</td>
                <td className="py-2 pr-3">{r.source}</td>
                <td className="py-2 pr-3 tabular-nums">{formatDate(r.effectiveDate)}</td>
                <td className="py-2 pr-3 tabular-nums">{formatDate(r.lastReviewed)}<div className="text-xs text-muted-foreground">{r.verifiedBy}</div></td>
                <td className="py-2 pr-3"><span className={cn("rounded-full px-2 py-0.5 text-xs font-semibold", r.status === "stale" ? "bg-amber-50 text-amber-800" : "bg-olive-100 text-olive-900")}>{r.status === "stale" ? "Stale — unavailable" : "Current"}</span></td>
                <td className="py-2 text-right">{canEdit && <Button variant="outline" size="sm" onClick={() => setEditing(r)}>Review</Button>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {editing && (
        <div className="mt-4 space-y-3 rounded-lg border bg-sand-50 p-4">
          <p className="text-sm font-semibold">Review: {editing.name}</p>
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="space-y-1.5"><Label htmlFor="rr-v" className="text-sm font-medium">Value</Label><Input id="rr-v" value={editing.value} onChange={(e) => setEditing({ ...editing, value: e.target.value })} /></div>
            <div className="space-y-1.5"><Label htmlFor="rr-s" className="text-sm font-medium">Official source</Label><Input id="rr-s" value={editing.source} onChange={(e) => setEditing({ ...editing, source: e.target.value })} /></div>
            <div className="space-y-1.5"><Label htmlFor="rr-e" className="text-sm font-medium">Effective date</Label><Input id="rr-e" type="date" value={editing.effectiveDate} onChange={(e) => setEditing({ ...editing, effectiveDate: e.target.value })} /></div>
          </div>
          <p className="text-xs text-muted-foreground">Saving records you as the reviewer with today’s date and marks the rule current.</p>
          <div className="flex gap-2"><Button onClick={save}>Mark reviewed</Button><Button variant="ghost" onClick={() => setEditing(null)}>Cancel</Button></div>
        </div>
      )}
    </Panel>
  );
}
