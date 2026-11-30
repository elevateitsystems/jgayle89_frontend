"use client";

import { Checkbox } from "@/components/ui/checkbox";
import { PERMISSION_AREAS, STAFF_PERMISSIONS } from "@/lib/permissions";
import type { Permission } from "@/types";

/** Every grantable permission, grouped by area, with "select all" per area. */
export function PermissionPicker({ value, onChange }: { value: string[]; onChange: (next: Permission[]) => void }) {
  const current = value as Permission[];
  return (
    <div className="space-y-2">
      {PERMISSION_AREAS.map((area) => {
        const items = STAFF_PERMISSIONS.filter((p) => p.area === area);
        const chosen = items.filter((p) => current.includes(p.id)).length;
        const all = chosen === items.length;
        return (
          <details key={area} className="rounded-md border bg-white" open={chosen > 0}>
            <summary className="flex min-h-11 cursor-pointer items-center justify-between gap-2 px-3 text-sm font-semibold text-olive-950">
              <span>{area}</span>
              <span className="text-xs font-medium text-muted-foreground">{chosen} of {items.length}</span>
            </summary>
            <div className="border-t border-sand-200 p-2">
              <button type="button" className="mb-1 px-1 text-xs font-semibold text-olive-700 underline underline-offset-2" onClick={() => onChange(all ? current.filter((id) => !items.some((p) => p.id === id)) : [...new Set([...current, ...items.map((p) => p.id)])])}>
                {all ? `Clear ${area}` : `Select all in ${area}`}
              </button>
              <ul>
                {items.map((p) => (
                  <li key={p.id}>
                    <label className="flex cursor-pointer items-start gap-3 rounded px-1 py-2 hover:bg-sand-100">
                      <Checkbox className="mt-0.5" checked={current.includes(p.id)} onCheckedChange={(c) => onChange(c ? [...current, p.id] : current.filter((x) => x !== p.id))} />
                      <span>
                        <span className="block text-sm font-medium text-olive-950">{p.label}</span>
                        <span className="block text-xs text-muted-foreground">{p.description}</span>
                      </span>
                    </label>
                  </li>
                ))}
              </ul>
            </div>
          </details>
        );
      })}
    </div>
  );
}
