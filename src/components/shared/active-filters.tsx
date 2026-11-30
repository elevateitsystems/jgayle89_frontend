"use client";

import { X } from "lucide-react";
import { cn } from "@/lib/utils";

export interface FilterChip {
  key: string;
  label: string;
  clear: () => void;
}

/** The filters in effect right now: each can be removed on its own, or all at once. */
export function ActiveFilters({ chips, onClearAll, className }: { chips: FilterChip[]; onClearAll: () => void; className?: string }) {
  if (chips.length === 0) return null;
  return (
    <div className={cn("flex flex-wrap items-center gap-2", className)}>
      <ul className="contents" aria-label="Active filters">
        {chips.map((c) => (
          <li key={c.key} className="max-w-full">
            <button type="button" onClick={c.clear} aria-label={`Remove filter: ${c.label}`} className="inline-flex min-h-8 max-w-full items-center gap-1.5 rounded-full bg-olive-100 px-3 py-1 text-left text-xs font-medium text-olive-900 hover:bg-olive-200">
              <span className="min-w-0 break-words">{c.label}</span> <X className="size-3 shrink-0" aria-hidden />
            </button>
          </li>
        ))}
      </ul>
      <button type="button" onClick={onClearAll} className="min-h-8 px-1 text-xs font-semibold text-olive-700 underline underline-offset-2 hover:text-olive-900">
        Clear all
      </button>
    </div>
  );
}
