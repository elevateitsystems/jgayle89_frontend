"use client";

import { useState } from "react";
import { MapPin } from "lucide-react";
import { SearchInput } from "./search-input";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { US_STATES, stateName } from "@/data/us-states";

/** Searchable checklist of every state — no limit on how many can be selected. */
export function StateChecklist({ value, onChange }: { value: string[]; onChange: (next: string[]) => void }) {
  const [q, setQ] = useState("");
  const needle = q.trim().toLowerCase();
  const shown = US_STATES.filter((s) => !needle || s.name.toLowerCase().includes(needle) || s.code.toLowerCase() === needle);
  const allShown = shown.length > 0 && shown.every((s) => value.includes(s.code));
  return (
    <div className="space-y-2">
      <SearchInput value={q} onChange={setQ} label="Find a state" />
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <p aria-live="polite" className="font-semibold text-olive-950">{value.length} of {US_STATES.length} selected</p>
        <span className="flex gap-1">
          <Button type="button" size="sm" variant="ghost" disabled={allShown || shown.length === 0} onClick={() => onChange([...new Set([...value, ...shown.map((s) => s.code)])])}>
            Select {needle ? "shown" : "all"}
          </Button>
          <Button type="button" size="sm" variant="ghost" disabled={value.length === 0} onClick={() => onChange([])}>Clear</Button>
        </span>
      </div>
      <ul className="grid max-h-56 grid-cols-1 overflow-y-auto rounded-md border bg-white p-1 min-[400px]:grid-cols-2" aria-label="States">
        {shown.map((s) => (
          <li key={s.code}>
            <label className="flex min-h-9 cursor-pointer items-center gap-2.5 rounded px-2 py-1 text-sm hover:bg-olive-50">
              <Checkbox checked={value.includes(s.code)} onCheckedChange={(c) => onChange(c ? [...value, s.code] : value.filter((x) => x !== s.code))} />
              <span className="min-w-0 truncate">{s.name}</span>
            </label>
          </li>
        ))}
        {shown.length === 0 && <li className="col-span-full px-2 py-3 text-sm text-muted-foreground">No state matches “{q}”.</li>}
      </ul>
    </div>
  );
}

/** Filter-bar control: a button that opens the state checklist. */
export function StatePickerButton({ value, onChange, id }: { value: string[]; onChange: (next: string[]) => void; id?: string }) {
  const [open, setOpen] = useState(false);
  const summary = value.length === 0 ? "Any state" : value.length === 1 ? stateName(value[0]) : `${value.length} states`;
  return (
    <>
      <Button id={id} type="button" variant="outline" className="w-full justify-between gap-2 px-3 font-normal" onClick={() => setOpen(true)} aria-label={`States: ${summary}`}>
        <span className="truncate">{summary}</span>
        <MapPin className="text-muted-foreground" />
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader><DialogTitle>Choose states</DialogTitle><DialogDescription>Select one or more. Results update as you tick.</DialogDescription></DialogHeader>
          <StateChecklist value={value} onChange={onChange} />
          <DialogFooter><Button type="button" onClick={() => setOpen(false)}>Done</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
