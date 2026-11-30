"use client";

import { useId, useState } from "react";
import { ChevronDown, SlidersHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/**
 * Keeps filters out of the way on phones: below `sm` they sit behind a "Filters" button; from `sm` up they are
 * always visible. `lead` (usually the keyword search) stays visible next to the button.
 */
export function CollapsibleFilters({ lead, count, children, className }: { lead?: React.ReactNode; count: number; children: React.ReactNode; className?: string }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    <div className={cn("space-y-3", className)}>
      <div className="flex items-center gap-2">
        {lead && <div className="min-w-0 flex-1">{lead}</div>}
        <Button type="button" variant="outline" className={cn("shrink-0 sm:hidden", !lead && "w-full")} aria-expanded={open} aria-controls={id} onClick={() => setOpen((o) => !o)}>
          <SlidersHorizontal /> Filters
          {count > 0 && <span className="rounded-full bg-olive-700 px-1.5 text-xs text-white">{count}</span>}
          <ChevronDown className={cn("transition-transform", open && "rotate-180")} />
        </Button>
      </div>
      <div id={id} className={cn("space-y-3", !open && "max-sm:hidden")}>
        {children}
      </div>
    </div>
  );
}
