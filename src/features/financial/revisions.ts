/**
 * Field-level differences between two versions of a member's financial inputs, so staff changes can be recorded
 * as revisions (original value, revised value, reason, staff, time). Pure.
 */
import type { FinancialData } from "../../types/financial.ts";

export interface InputChange { path: string; label: string; original: string; revised: string }

const show = (v: unknown) => (v === null || v === undefined || v === "" ? "(empty)" : typeof v === "boolean" ? (v ? "Yes" : "No") : String(v));

function flatten(value: unknown, prefix: string, out: Map<string, unknown>) {
  if (Array.isArray(value)) {
    // Items are keyed by id so re-ordering doesn't look like a change.
    for (const item of value) {
      const key = item && typeof item === "object" && "id" in item ? String((item as { id: unknown }).id) : JSON.stringify(item);
      flatten(item, `${prefix}[${key}]`, out);
    }
    if (value.length === 0) out.set(`${prefix}[]`, "");
  } else if (value && typeof value === "object") {
    for (const [k, v] of Object.entries(value)) if (k !== "id") flatten(v, prefix ? `${prefix}.${k}` : k, out);
  } else out.set(prefix, value);
}

const words = (s: string) => s.replace(/([a-z])([A-Z])/g, "$1 $2").replace(/_/g, " ").toLowerCase();

/** A readable label: "incomes › Riley — wages › net". */
function labelFor(path: string, data: FinancialData, prev: FinancialData) {
  return path
    .replace(/\[\]$/, "")
    .split(/\.(?![^[]*\])/)
    .map((part) => {
      const m = part.match(/^(\w+)\[(.+)\]$/);
      if (!m) return words(part);
      const list = ((data as unknown as Record<string, unknown>)[m[1]] ?? (prev as unknown as Record<string, unknown>)[m[1]]) as { id?: string; label?: string; nickname?: string; name?: string }[] | undefined;
      const item = Array.isArray(list) ? list.find((x) => x?.id === m[2]) : undefined;
      return `${words(m[1])} › ${item?.label || item?.nickname || item?.name || "item"}`;
    })
    .join(" › ");
}

export function diffInputs(before: FinancialData, after: FinancialData): InputChange[] {
  const a = new Map<string, unknown>();
  const b = new Map<string, unknown>();
  flatten(before, "", a);
  flatten(after, "", b);
  const out: InputChange[] = [];
  for (const path of new Set([...a.keys(), ...b.keys()])) {
    const x = a.get(path);
    const y = b.get(path);
    if (show(x) === show(y)) continue;
    if (path.endsWith("[]")) continue;
    out.push({ path, label: labelFor(path, after, before), original: a.has(path) ? show(x) : "(added)", revised: b.has(path) ? show(y) : "(removed)" });
  }
  return out;
}
