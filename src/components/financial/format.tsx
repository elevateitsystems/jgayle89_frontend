"use client";

import { FlaskConical, PencilLine, ShieldCheck } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { IndicatorLevel } from "@/features/financial/engine";
import { cn } from "@/lib/utils";

/** Currency to two decimals (spec: display currency to two decimals). Missing values show “N/A”, never $0. */
export const money = (n: number | null | undefined) => (typeof n === "number" && Number.isFinite(n) ? n.toLocaleString("en-US", { style: "currency", currency: "USD" }) : "N/A");
export const money0 = (n: number | null | undefined) => (typeof n === "number" && Number.isFinite(n) ? n.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }) : "N/A");
export const pctText = (n: number | null | undefined, digits = 1) => (typeof n === "number" && Number.isFinite(n) ? `${n.toFixed(digits)}%` : "N/A");
export const monthsText = (n: number | null | undefined) => (typeof n === "number" && Number.isFinite(n) ? `${n.toFixed(n < 10 ? 1 : 0)} months` : "N/A");

/** Three kinds of numbers the member must never confuse (spec §4). */
export function SourceTag({ kind, className }: { kind: "published" | "live" | "hypothetical"; className?: string }) {
  const map = {
    published: { Icon: ShieldCheck, text: "Published · staff-reviewed", cls: "bg-olive-100 text-olive-900" },
    live: { Icon: PencilLine, text: "Live · member-updated, not staff-reviewed", cls: "bg-sand-200 text-sand-700" },
    hypothetical: { Icon: FlaskConical, text: "Hypothetical projection", cls: "bg-sky-50 text-sky-800" },
  }[kind];
  return <span className={cn("inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold", map.cls, className)}><map.Icon className="size-3.5" aria-hidden />{map.text}</span>;
}

const LEVEL: Record<IndicatorLevel, { label: string; cls: string }> = {
  priority: { label: "Priority", cls: "bg-red-50 text-red-800" },
  critical: { label: "Critical", cls: "bg-red-50 text-red-800" },
  attention: { label: "Needs attention", cls: "bg-amber-50 text-amber-800" },
  stable: { label: "Stable", cls: "bg-sand-200 text-sand-700" },
  strong: { label: "Strong", cls: "bg-olive-100 text-olive-900" },
  low: { label: "Low", cls: "bg-olive-100 text-olive-900" },
  moderate: { label: "Moderate", cls: "bg-sand-200 text-sand-700" },
  elevated: { label: "Elevated", cls: "bg-amber-50 text-amber-800" },
  high: { label: "High", cls: "bg-red-50 text-red-800" },
  na: { label: "N/A", cls: "bg-sand-100 text-muted-foreground" },
};
export function Indicator({ level }: { level: IndicatorLevel }) {
  return <span className={cn("inline-flex rounded-full px-2 py-0.5 text-xs font-semibold", LEVEL[level].cls)}>{LEVEL[level].label}</span>;
}

/** Numeric input that keeps “empty” distinct from zero. */
export function NumField({ id, label, value, onChange, suffix, step = 1, hint, min = 0 }: { id: string; label: string; value: number | null | undefined; onChange: (v: number | null) => void; suffix?: string; step?: number; hint?: string; min?: number }) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id} className="text-sm font-medium text-olive-950">{label}</Label>
      <div className="relative">
        <Input id={id} type="number" inputMode="decimal" min={min} step={step} value={value ?? ""} placeholder="Not provided" onChange={(e) => onChange(e.target.value === "" ? null : Number(e.target.value))} className={suffix ? "pr-14" : undefined} aria-describedby={hint ? `${id}-hint` : undefined} />
        {suffix && <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">{suffix}</span>}
      </div>
      {hint && <p id={`${id}-hint`} className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

/** Percent input stored as a decimal (5 → 0.05). */
export function RateField({ id, label, value, onChange, hint }: { id: string; label: string; value: number | null | undefined; onChange: (v: number | null) => void; hint?: string }) {
  return <NumField id={id} label={label} value={value === null || value === undefined ? null : Math.round(value * 100000) / 1000} onChange={(v) => onChange(v === null ? null : v / 100)} suffix="%" step={0.1} hint={hint} />;
}

export function Stat({ label, value, hint, tone }: { label: string; value: React.ReactNode; hint?: React.ReactNode; tone?: "bad" | "good" }) {
  return (
    <div className="rounded-lg border bg-white p-3.5">
      <dt className="text-xs font-medium text-muted-foreground">{label}</dt>
      <dd className={cn("mt-1 font-heading text-xl font-semibold tabular-nums", tone === "bad" ? "text-red-700" : tone === "good" ? "text-olive-800" : "text-olive-950")}>{value}</dd>
      {hint && <dd className="mt-0.5 text-xs text-muted-foreground">{hint}</dd>}
    </div>
  );
}
