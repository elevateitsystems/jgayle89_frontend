"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { StateChecklist } from "@/components/shared/state-picker";
import { US_STATES } from "@/data/us-states";
import { useRegions, useTeams } from "@/features/members/hooks";
import { MEMBERSHIP_TIERS } from "@/features/members/search";
import { regionIssues, type RegionInput } from "@/features/regions/rules";
import { useSession } from "@/hooks/use-session";
import { useStore } from "@/hooks/use-store";
import { regionService } from "@/services/region-service";
import { userStore } from "@/services/user-service";
import type { RegionalGroup } from "@/types";

const BLANK: RegionInput = { name: "", description: "", states: [], tiers: [], assigneeIds: [], teamIds: [] };
const toggle = (list: string[], id: string, on: boolean) => (on ? [...list, id] : list.filter((x) => x !== id));

function CheckGroup({ legend, hint, options, value, onChange, empty }: { legend: string; hint?: string; options: { id: string; label: string }[]; value: string[]; onChange: (v: string[]) => void; empty: string }) {
  return (
    <fieldset>
      <legend className="text-sm font-medium text-olive-950">{legend}</legend>
      {hint && <p className="mb-2 text-xs text-muted-foreground">{hint}</p>}
      {options.length === 0 ? <p className="text-sm text-muted-foreground">{empty}</p> : (
        <ul className="grid gap-1 rounded-md border bg-white p-2 min-[400px]:grid-cols-2">
          {options.map((o) => (
            <li key={o.id}>
              <label className="flex min-h-9 cursor-pointer items-center gap-2.5 rounded px-1.5 text-sm hover:bg-olive-50">
                <Checkbox checked={value.includes(o.id)} onCheckedChange={(c) => onChange(toggle(value, o.id, !!c))} />
                <span className="min-w-0 break-words">{o.label}</span>
              </label>
            </li>
          ))}
        </ul>
      )}
    </fieldset>
  );
}

/** Create or edit a regional group: name, states (any number), optional tiers and who is responsible. */
export function RegionFormSheet({ open, onOpenChange, group }: { open: boolean; onOpenChange: (o: boolean) => void; group: RegionalGroup | null }) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full gap-0 bg-sand-50 p-0 data-[side=right]:w-full data-[side=right]:sm:max-w-xl">
        {/* Keyed so the fields reset for each group without an effect. */}
        {open && <RegionForm key={group?.id ?? "new"} group={group} onDone={() => onOpenChange(false)} />}
      </SheetContent>
    </Sheet>
  );
}

function RegionForm({ group, onDone }: { group: RegionalGroup | null; onDone: () => void }) {
  const user = useSession();
  const groups = useRegions();
  const teams = useTeams();
  const staff = useStore(userStore).filter((u) => u.role === "staff" && u.status === "active");
  const [v, setV] = useState<RegionInput>(group ? { name: group.name, description: group.description, states: group.states, tiers: group.tiers, assigneeIds: group.assigneeIds, teamIds: group.teamIds } : BLANK);
  const [errors, setErrors] = useState<ReturnType<typeof regionIssues>>({});
  const [busy, setBusy] = useState(false);
  const set = (patch: Partial<RegionInput>) => { setV((c) => ({ ...c, ...patch })); setErrors({}); };

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!user) return;
    const issues = regionIssues(v, groups, US_STATES.map((s) => s.code), group?.id);
    if (issues.name || issues.states) return setErrors(issues);
    setBusy(true);
    try {
      if (group) await regionService.update(group.id, v, user);
      else await regionService.create(v, user);
      toast.success(group ? "Group saved" : "Group created", { description: v.name });
      onDone();
    } catch (err) {
      toast.error("Couldn't save the group", { description: err instanceof Error ? err.message : undefined });
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <SheetHeader className="border-b border-sand-200 p-5"><SheetTitle>{group ? "Edit regional group" : "New regional group"}</SheetTitle><SheetDescription>Groups can be reused in member and business search, reports and employee assignments.</SheetDescription></SheetHeader>
      <form id="region-form" onSubmit={submit} noValidate className="flex-1 space-y-5 overflow-y-auto p-5">
        <FormField label="Group name" htmlFor="rg-name" error={errors.name} required><Input id="rg-name" value={v.name} onChange={(e) => set({ name: e.target.value })} placeholder="e.g. Southeast Pro Members" aria-invalid={!!errors.name} /></FormField>
        <FormField label="Description" htmlFor="rg-desc"><Input id="rg-desc" value={v.description} onChange={(e) => set({ description: e.target.value })} /></FormField>
        <fieldset>
          <legend className="mb-2 text-sm font-medium text-olive-950">States <span className="text-destructive" aria-hidden>*</span></legend>
          <StateChecklist value={v.states} onChange={(states) => set({ states })} />
          {errors.states && <p role="alert" className="mt-1.5 text-xs font-medium text-destructive">{errors.states}</p>}
        </fieldset>
        <CheckGroup legend="Limit to membership tiers" hint="Leave all unticked to include every tier." options={MEMBERSHIP_TIERS.map((t) => ({ id: t, label: t }))} value={v.tiers} onChange={(tiers) => set({ tiers })} empty="" />
        <CheckGroup legend="Assign to employees" options={staff.map((u) => ({ id: u.id, label: u.name }))} value={v.assigneeIds} onChange={(assigneeIds) => set({ assigneeIds })} empty="Add staff in Staff Management first." />
        <CheckGroup legend="Assign to teams" options={teams.map((t) => ({ id: t.id, label: t.name }))} value={v.teamIds} onChange={(teamIds) => set({ teamIds })} empty="Create a team on the Teams tab first." />
      </form>
      <SheetFooter className="flex-row justify-end gap-2 border-t border-sand-200 p-4">
        <Button type="button" variant="outline" onClick={onDone}>Cancel</Button>
        <Button type="submit" form="region-form" disabled={busy}>{busy ? <><Loader2 className="animate-spin" /> Saving…</> : group ? "Save changes" : "Create group"}</Button>
      </SheetFooter>
    </>
  );
}
