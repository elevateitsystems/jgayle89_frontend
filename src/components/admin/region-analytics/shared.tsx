"use client";

import { useMemo, useState } from "react";
import { ArrowDownRight, ArrowUpRight, Minus } from "lucide-react";
import { AdminBusinessLink, AdminMemberLink } from "@/components/admin/entity-links";
import { FilterField } from "@/components/shared/multi-select";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { formatPrice } from "@/features/membership/access";
import {
  METRIC_INFO, TARGET_STATUS_LABEL, drillDown, periodLabel, periodRange, previousRange, type DateRange, type Delta, type Facts, type MetricKey, type TargetStatus,
} from "@/features/regions/analytics";
import { formatDate, todayISO } from "@/lib/date";
import { downloadCsv } from "@/lib/download";
import { cn } from "@/lib/utils";
import type { ReportGranularity } from "@/types";

export const GRANULARITY_LABEL: Record<ReportGranularity, string> = { day: "Daily", week: "Weekly", month: "Monthly", quarter: "Quarterly", year: "Yearly", custom: "Custom" };

export interface PeriodState { granularity: ReportGranularity; anchor: string; from: string; to: string }

export function usePeriod(initial?: Partial<PeriodState>) {
  const today = todayISO();
  const [state, setState] = useState<PeriodState>({ granularity: "month", anchor: today, from: `${today.slice(0, 7)}-01`, to: today, ...initial });
  const range: DateRange = useMemo(() => {
    if (state.granularity !== "custom") return periodRange(state.granularity, state.anchor || today);
    const from = state.from || today;
    const to = state.to && state.to >= from ? state.to : from;
    return { from, to };
  }, [state, today]);
  const previous = useMemo(() => previousRange(state.granularity, range), [state.granularity, range]);
  return { state, setState, range, previous, label: periodLabel(state.granularity, range), previousLabel: periodLabel(state.granularity, previous) };
}

export function PeriodFilter({ period }: { period: ReturnType<typeof usePeriod> }) {
  const { state, setState } = period;
  return (
    <>
      <FilterField label="Reporting period" htmlFor="rp-gran">
        <NativeSelect id="rp-gran" value={state.granularity} onChange={(e) => setState((s) => ({ ...s, granularity: e.target.value as ReportGranularity }))}>
          {(Object.keys(GRANULARITY_LABEL) as ReportGranularity[]).map((g) => <option key={g} value={g}>{GRANULARITY_LABEL[g]}</option>)}
        </NativeSelect>
      </FilterField>
      {state.granularity === "custom" ? (
        <>
          <FilterField label="From" htmlFor="rp-from"><Input id="rp-from" type="date" value={state.from} max={state.to || undefined} onChange={(e) => setState((s) => ({ ...s, from: e.target.value }))} /></FilterField>
          <FilterField label="To" htmlFor="rp-to"><Input id="rp-to" type="date" value={state.to} min={state.from || undefined} onChange={(e) => setState((s) => ({ ...s, to: e.target.value }))} /></FilterField>
        </>
      ) : (
        <FilterField label="Period containing" htmlFor="rp-anchor"><Input id="rp-anchor" type="date" value={state.anchor} onChange={(e) => setState((s) => ({ ...s, anchor: e.target.value || todayISO() }))} /></FilterField>
      )}
    </>
  );
}

export function formatMetric(key: MetricKey, v: number | null): string {
  if (v === null) return "N/A";
  const info = METRIC_INFO[key];
  if (info.money) return formatPrice(Math.round(v * 100) / 100);
  if (info.percent) return `${v.toFixed(1)}%`;
  return v.toLocaleString("en-US");
}

/** "+3 (+20%) vs previous" with a direction arrow; green when the change is good for the business. */
export function DeltaText({ metric, d, className }: { metric: MetricKey; d: Delta; className?: string }) {
  if (d.change === null) return <span className={cn("text-xs text-muted-foreground", className)}>No comparison</span>;
  const info = METRIC_INFO[metric];
  const good = info.lowerIsBetter ? d.change < 0 : d.change > 0;
  const Icon = d.change === 0 ? Minus : d.change > 0 ? ArrowUpRight : ArrowDownRight;
  const amount = info.percent ? `${d.change > 0 ? "+" : ""}${d.change.toFixed(1)} pts` : `${d.change > 0 ? "+" : d.change < 0 ? "−" : ""}${formatMetric(metric, Math.abs(d.change))}`;
  return (
    <span className={cn("inline-flex items-center gap-0.5 text-xs font-medium", d.change === 0 ? "text-muted-foreground" : good ? "text-olive-700" : "text-red-700", className)}>
      <Icon className="size-3.5" aria-hidden />
      {amount}{!info.percent && d.percent !== null ? ` (${d.percent > 0 ? "+" : ""}${d.percent.toFixed(0)}%)` : ""}
      <span className="sr-only"> compared with the previous period</span>
    </span>
  );
}

/** A metric card that opens the records behind it. */
export function MetricCard({ metric, d, onOpen, previousLabel }: { metric: MetricKey; d: Delta; onOpen?: () => void; previousLabel: string }) {
  const info = METRIC_INFO[metric];
  const body = (
    <>
      <span className="block text-xs font-medium text-muted-foreground">{info.label}</span>
      <span className="mt-1 block font-heading text-2xl font-semibold tabular-nums text-olive-950">{formatMetric(metric, d.value)}</span>
      <span className="mt-1 flex flex-wrap items-center gap-x-1.5 text-xs text-muted-foreground"><DeltaText metric={metric} d={d} /> <span>vs {previousLabel}</span></span>
    </>
  );
  return onOpen ? (
    <button type="button" onClick={onOpen} title={info.definition} className="rounded-lg border bg-card p-4 text-left shadow-card transition-colors hover:border-olive-400 focus-visible:outline-2 focus-visible:outline-olive-500">
      {body}
      <span className="sr-only">. Show the records behind this number.</span>
    </button>
  ) : (
    <div className="rounded-lg border bg-card p-4 shadow-card" title={info.definition}>{body}</div>
  );
}

export interface DrillTarget { metric: MetricKey; title: string; facts: Facts; range: DateRange }

/** Slide-over listing the records behind a metric, with CSV export. */
export function DrillSheet({ target, onClose }: { target: DrillTarget | null; onClose: () => void }) {
  const rows = useMemo(() => (target ? drillDown(target.facts, target.metric, target.range) : []), [target]);
  const info = target ? METRIC_INFO[target.metric] : null;
  return (
    <Sheet open={!!target} onOpenChange={(o) => !o && onClose()}>
      <SheetContent side="right" className="w-full gap-0 overflow-y-auto bg-sand-50 p-0 data-[side=right]:w-full data-[side=right]:sm:max-w-2xl">
        {target && info && (
          <>
            <SheetHeader className="border-b bg-white p-5">
              <SheetTitle>{info.label} · {target.title}</SheetTitle>
              <SheetDescription>{formatDate(target.range.from)} – {formatDate(target.range.to)} · {rows.length} record{rows.length === 1 ? "" : "s"}. {info.definition}</SheetDescription>
            </SheetHeader>
            <div className="space-y-3 p-5">
              <button type="button" className="text-sm font-medium text-olive-700 underline-offset-2 hover:underline disabled:opacity-50" disabled={rows.length === 0} onClick={() => downloadCsv(`${target.metric}-${target.range.from}.csv`, [["id", "name", "detail", "date", "amount"], ...rows.map((r) => [r.id, r.name, r.detail, r.date, r.amount ?? ""])])}>Export these records (CSV)</button>
              {rows.length === 0 ? (
                <p className="rounded-md border border-dashed bg-white p-6 text-center text-sm text-muted-foreground">No records in this period.</p>
              ) : (
                <ul className="divide-y rounded-lg border bg-white">
                  {rows.map((r) => (
                    <li key={r.id} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5 px-4 py-2.5 text-sm">
                      <span className="min-w-0">
                        {r.subjectId.startsWith("biz_") ? <AdminBusinessLink businessId={r.subjectId} name={r.name} /> : r.subjectId.startsWith("usr_") ? <AdminMemberLink userId={r.subjectId} name={r.name} /> : <span className="font-semibold">{r.name}</span>}
                        <span className="block text-xs text-muted-foreground">{r.detail}</span>
                      </span>
                      <span className="text-right text-xs text-muted-foreground">
                        {formatDate(r.date)}
                        {r.amount !== undefined && <span className={cn("ml-2 font-semibold tabular-nums", r.amount < 0 ? "text-red-700" : "text-olive-950")}>{formatPrice(r.amount)}{target.metric === "mrr" || target.metric === "activePaid" ? "/mo" : ""}</span>}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}

const STATUS_TONE: Record<TargetStatus, string> = {
  ahead: "bg-olive-100 text-olive-900", met: "bg-olive-100 text-olive-900", on_track: "bg-sand-200 text-sand-700", behind: "bg-red-50 text-red-800", missed: "bg-red-50 text-red-800", upcoming: "bg-sand-100 text-muted-foreground",
};
export function TargetStatusPill({ status }: { status: TargetStatus }) {
  return <span className={cn("inline-flex rounded-full px-2 py-0.5 text-xs font-semibold", STATUS_TONE[status])}>{TARGET_STATUS_LABEL[status]}</span>;
}

export function ProgressBar({ value, label }: { value: number | null; label: string }) {
  const v = Math.max(0, Math.min(100, value ?? 0));
  return (
    <div className="h-2 w-full min-w-16 rounded-full bg-sand-200" role="progressbar" aria-label={label} aria-valuenow={Math.round(value ?? 0)} aria-valuemin={0} aria-valuemax={100}>
      <div className="h-full rounded-full bg-olive-600" style={{ width: `${v}%` }} />
    </div>
  );
}

export function exportMetricsCsv(filename: string, rows: { name: string; metrics: Record<MetricKey, Delta> }[], keys: MetricKey[], range: DateRange) {
  downloadCsv(filename, [
    ["scope", "period_from", "period_to", ...keys.flatMap((k) => [k, `${k}_previous`])],
    ...rows.map((r) => [r.name, range.from, range.to, ...keys.flatMap((k) => [r.metrics[k].value ?? "", r.metrics[k].previous ?? ""])]),
  ]);
}
