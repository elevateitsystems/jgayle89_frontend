"use client";

import { useState } from "react";
import type { TimeseriesPoint } from "@/types";

/** Vertical bar chart built with plain markup — crisp at every size, no chart lib needed. */
export function BarChart({ data, label }: { data: TimeseriesPoint[]; label: string }) {
  const max = Math.max(...data.map((d) => d.value), 1);
  return (
    <div role="img" aria-label={`${label}: ${data.map((d) => `${d.label} ${d.value}`).join(", ")}`}>
      <div className="flex h-48 items-end gap-2 border-b border-sand-300 sm:gap-4">
        {data.map((d, i) => (
          <div key={d.label} className="flex h-full flex-1 flex-col items-center justify-end">
            <span className="mb-1.5 text-xs font-semibold tabular-nums text-olive-900">{d.value}</span>
            <div
              className="w-full max-w-14 rounded-t-sm bg-olive-600 transition-all hover:bg-olive-500"
              style={{ height: `${(d.value / max) * 82}%`, opacity: i === data.length - 1 ? 1 : 0.78 }}
            />
          </div>
        ))}
      </div>
      <div className="mt-2 flex gap-2 sm:gap-4">
        {data.map((d) => (
          <span key={d.label} className="flex-1 text-center text-xs text-muted-foreground">
            {d.label}
          </span>
        ))}
      </div>
    </div>
  );
}

/** Area/line chart. Axis labels are HTML so text never distorts when the SVG stretches. */
export function AreaChart({ data, label }: { data: TimeseriesPoint[]; label: string }) {
  const max = Math.max(...data.map((d) => d.value));
  const min = Math.min(...data.map((d) => d.value));
  const pad = (max - min) * 0.25 || 1;
  const lo = min - pad;
  const hi = max + pad;
  const W = 100;
  const H = 50;
  const pts = data.map((d, i) => [(i / (data.length - 1)) * W, H - ((d.value - lo) / (hi - lo)) * H] as const);
  const line = pts.map(([x, y], i) => `${i === 0 ? "M" : "L"}${x.toFixed(2)},${y.toFixed(2)}`).join(" ");
  const area = `${line} L${W},${H} L0,${H} Z`;

  return (
    <div role="img" aria-label={`${label}: ${data.map((d) => `${d.label} ${d.value}`).join(", ")}`}>
      <div className="relative h-48">
        <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="h-full w-full overflow-visible">
          {[0.25, 0.5, 0.75].map((t) => (
            <line key={t} x1="0" x2={W} y1={H * t} y2={H * t} stroke="var(--color-sand-300)" strokeWidth="0.3" vectorEffect="non-scaling-stroke" strokeDasharray="2 2" />
          ))}
          <path d={area} fill="var(--color-olive-500)" fillOpacity="0.14" />
          <path d={line} fill="none" stroke="var(--color-olive-700)" strokeWidth="2" vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
        </svg>
        {pts.map(([x, y], i) => (
          <span
            key={i}
            className="absolute size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-olive-700 shadow"
            style={{ left: `${x}%`, top: `${(y / H) * 100}%` }}
            title={`${data[i].label}: ${data[i].value.toLocaleString()}`}
          />
        ))}
      </div>
      <div className="mt-2 flex justify-between text-xs text-muted-foreground">
        {data.map((d) => (
          <span key={d.label}>{d.label}</span>
        ))}
      </div>
    </div>
  );
}

export function HBarList({ items }: { items: { label: string; value: number }[] }) {
  const max = Math.max(...items.map((i) => i.value), 1);
  return (
    <ul className="space-y-3">
      {items.map((i) => (
        <li key={i.label}>
          <div className="mb-1 flex items-center justify-between text-sm">
            <span className="truncate pr-2 font-medium">{i.label}</span>
            <span className="tabular-nums text-muted-foreground">{i.value}</span>
          </div>
          <div className="h-2 rounded-full bg-sand-200">
            <div className="h-full rounded-full bg-olive-600" style={{ width: `${(i.value / max) * 100}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

/** Categorical series colours, in fixed order (validated for colour-vision deficiency on a white surface). */
export const SERIES_COLORS = ["#257de0", "#f47230", "#00b894", "#f2a600", "#ee7fac", "#008a17"] as const;

export interface TrendSeries { id: string; label: string; values: number[] }

/**
 * Multi-series trend chart (line or grouped bar) with a legend, hover tooltip and a table view.
 * Colours follow the series' position in `allIds` so a series keeps its colour when others are hidden.
 */
export function TrendChart({ labels, series, mode, format = (n) => n.toLocaleString("en-US"), label, colorIds }: {
  labels: string[]; series: TrendSeries[]; mode: "line" | "bar"; format?: (n: number) => string; label: string; colorIds?: string[];
}) {
  const [hover, setHover] = useState<number | null>(null);
  const [table, setTable] = useState(false);
  const colorOf = (id: string, i: number) => SERIES_COLORS[((colorIds ?? series.map((s) => s.id)).indexOf(id) + SERIES_COLORS.length) % SERIES_COLORS.length] ?? SERIES_COLORS[i % SERIES_COLORS.length];
  const max = Math.max(1, ...series.flatMap((s) => s.values));
  const min = Math.min(0, ...series.flatMap((s) => s.values));
  const span = max - min || 1;
  const W = 100;
  const H = 60;
  const n = labels.length;
  // Points sit at the centre of each period column so they line up with the labels and hover targets.
  const x = (i: number) => ((i + 0.5) / n) * W;
  const y = (v: number) => H - ((v - min) / span) * H;
  const ticks = [0, 0.5, 1].map((t) => min + span * t);
  const every = Math.max(1, Math.ceil(n / 8));

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs" aria-label="Legend">
          {series.map((s, i) => (
            <li key={s.id} className="flex items-center gap-1.5 text-olive-950">
              <span className="inline-block h-0.5 w-4 rounded-full" style={{ background: colorOf(s.id, i), height: mode === "bar" ? 8 : 2, width: mode === "bar" ? 8 : 16, borderRadius: 2 }} aria-hidden />
              {s.label}
            </li>
          ))}
        </ul>
        <button type="button" onClick={() => setTable((t) => !t)} className="text-xs font-medium text-olive-700 underline-offset-2 hover:underline">{table ? "Show chart" : "Show as table"}</button>
      </div>
      {table ? (
        <div className="max-h-72 overflow-auto rounded-md border">
          <table className="w-full text-sm">
            <caption className="sr-only">{label}</caption>
            <thead className="sticky top-0 bg-sand-50 text-left text-xs text-muted-foreground"><tr><th className="px-3 py-2 font-medium">Period</th>{series.map((s) => <th key={s.id} className="px-3 py-2 text-right font-medium">{s.label}</th>)}</tr></thead>
            <tbody>{labels.map((l, i) => <tr key={l} className="border-t"><td className="px-3 py-1.5">{l}</td>{series.map((s) => <td key={s.id} className="px-3 py-1.5 text-right tabular-nums">{format(s.values[i] ?? 0)}</td>)}</tr>)}</tbody>
          </table>
        </div>
      ) : (
        <div className="flex gap-2" role="img" aria-label={`${label}. ${series.map((s) => `${s.label}: ${s.values.map((v, i) => `${labels[i]} ${format(v)}`).join(", ")}`).join(". ")}`}>
          <div className="flex h-56 w-14 shrink-0 flex-col justify-between py-0 text-right text-[11px] tabular-nums text-muted-foreground" aria-hidden>
            {[...ticks].reverse().map((t, i) => <span key={i} className="-translate-y-1/2 first:translate-y-0 last:translate-y-0">{format(Math.round(t))}</span>)}
          </div>
          <div className="min-w-0 flex-1">
            <div className="relative h-56" onMouseLeave={() => setHover(null)}>
              <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="h-full w-full overflow-visible">
                {[0, 0.5, 1].map((t) => <line key={t} x1="0" x2={W} y1={H * t} y2={H * t} stroke="var(--color-sand-300)" strokeWidth="1" vectorEffect="non-scaling-stroke" strokeDasharray={t === 1 ? undefined : "3 3"} />)}
                {mode === "line"
                  ? series.map((s, si) => (
                      <path key={s.id} d={s.values.map((v, i) => `${i === 0 ? "M" : "L"}${x(i).toFixed(2)},${y(v).toFixed(2)}`).join(" ")} fill="none" stroke={colorOf(s.id, si)} strokeWidth="2" vectorEffect="non-scaling-stroke" strokeLinejoin="round" strokeLinecap="round" />
                    ))
                  : null}
                {hover !== null && mode === "line" && <line x1={x(hover)} x2={x(hover)} y1="0" y2={H} stroke="var(--color-olive-700)" strokeWidth="1" vectorEffect="non-scaling-stroke" />}
              </svg>
              {mode === "bar" && (
                <div className="absolute inset-0 flex items-end gap-[2px]">
                  {labels.map((l, i) => (
                    <div key={l} className="flex h-full flex-1 items-end justify-center gap-[2px] px-[6%]">
                      {series.map((s, si) => (
                        <div key={s.id} className="min-w-[3px] flex-1 rounded-t-[4px]" style={{ height: `${(Math.max(0, s.values[i] ?? 0) - Math.max(0, min)) / span * 100}%`, background: colorOf(s.id, si), opacity: hover === null || hover === i ? 1 : 0.45 }} />
                      ))}
                    </div>
                  ))}
                </div>
              )}
              {mode === "line" && hover !== null && series.map((s, si) => (
                <span key={s.id} className="pointer-events-none absolute size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white" style={{ left: `${x(hover)}%`, top: `${(y(s.values[hover] ?? 0) / H) * 100}%`, background: colorOf(s.id, si) }} />
              ))}
              {/* Hit targets: one column per period, wider than the marks. */}
              <div className="absolute inset-0 flex">
                {labels.map((l, i) => <div key={l} className="h-full flex-1" onMouseEnter={() => setHover(i)} onFocus={() => setHover(i)} />)}
              </div>
              {hover !== null && (
                <div className="pointer-events-none absolute top-1 z-10 min-w-36 rounded-md border bg-white px-3 py-2 text-xs shadow-lg" style={{ left: `${Math.min(70, Math.max(0, ((hover + 0.5) / n) * 100 - 10))}%` }}>
                  <p className="mb-1 font-semibold text-olive-950">{labels[hover]}</p>
                  {series.map((s, si) => (
                    <p key={s.id} className="flex items-center justify-between gap-3 text-olive-950">
                      <span className="flex items-center gap-1.5"><span className="inline-block size-2 rounded-full" style={{ background: colorOf(s.id, si) }} />{s.label}</span>
                      <span className="tabular-nums">{format(s.values[hover] ?? 0)}</span>
                    </p>
                  ))}
                </div>
              )}
            </div>
            <div className="mt-2 flex text-[11px] text-muted-foreground" aria-hidden>
              {labels.map((l, i) => <span key={l} className="flex-1 truncate text-center">{i % every === 0 || i === n - 1 ? l : ""}</span>)}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
