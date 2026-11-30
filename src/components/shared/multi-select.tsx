"use client";

import { ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuCheckboxItem, DropdownMenuContent, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";

export interface Option {
  value: string;
  label: string;
}

/** A compact "pick several" control: the menu stays open while options are ticked. */
export function MultiSelect({ label, options, value, onChange, anyLabel = "Any", id }: { label: string; options: Option[]; value: string[]; onChange: (next: string[]) => void; anyLabel?: string; id?: string }) {
  const summary = value.length === 0 ? anyLabel : value.length === 1 ? (options.find((o) => o.value === value[0])?.label ?? value[0]) : `${value.length} selected`;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button id={id} type="button" variant="outline" className="w-full justify-between gap-2 px-3 font-normal" aria-label={`${label}: ${summary}`} />}>
        <span className="truncate">{summary}</span>
        <ChevronDown className="text-muted-foreground" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="max-h-72 w-60">
        {options.length === 0 && <p className="px-2 py-1.5 text-sm text-muted-foreground">Nothing to choose from.</p>}
        {options.map((o) => (
          <DropdownMenuCheckboxItem key={o.value} className="min-h-9" checked={value.includes(o.value)} onCheckedChange={(on) => onChange(on ? [...value, o.value] : value.filter((v) => v !== o.value))}>
            {o.label}
          </DropdownMenuCheckboxItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** Visible label above a filter control. */
export function FilterField({ label, children, htmlFor }: { label: string; children: React.ReactNode; htmlFor?: string }) {
  return (
    <div className="min-w-0">
      {htmlFor ? <label htmlFor={htmlFor} className="mb-1 block text-xs font-medium text-muted-foreground">{label}</label> : <p className="mb-1 text-xs font-medium text-muted-foreground">{label}</p>}
      {children}
    </div>
  );
}
