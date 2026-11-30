"use client";

import { useState } from "react";
import Link from "next/link";
import { Loader2, MapPinned, Pencil, Plus, Trash2, UsersRound } from "lucide-react";
import { toast } from "sonner";
import { AuditLogPanel } from "./audit-log";
import { PageHeader } from "./page-header";
import { RegionFormSheet } from "./region-form";
import { RegionAssignees, StateChips, useRegionCounts } from "./region-summary";
import { ConfirmDialog } from "@/components/dashboard/confirm-dialog";
import { EmptyState } from "@/components/shared/empty-state";
import { Button, buttonVariants } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useRegions, useTeams } from "@/features/members/hooks";
import { groupsAssignedTo } from "@/features/regions/rules";
import { useSession } from "@/hooks/use-session";
import { useStore } from "@/hooks/use-store";
import { hasPermission } from "@/lib/permissions";
import { cn } from "@/lib/utils";
import { regionService } from "@/services/region-service";
import { userStore } from "@/services/user-service";
import type { RegionalGroup, StaffTeam } from "@/types";

/** Admin → Regional Groups. Managers create and assign groups; other staff see the regions assigned to them. */
export function RegionsAdmin() {
  const user = useSession();
  const manage = hasPermission(user, "regions.manage");
  const groups = useRegions();
  const teams = useTeams();
  const counts = useRegionCounts();
  const [editing, setEditing] = useState<RegionalGroup | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [deleting, setDeleting] = useState<RegionalGroup | null>(null);
  const shown = manage ? groups : user ? groupsAssignedTo(user.id, groups, teams) : [];
  const openNew = () => { setEditing(null); setFormOpen(true); };

  const list = shown.length === 0 ? (
    <EmptyState icon={MapPinned} title={manage ? "No regional groups yet" : "No region assigned yet"} description={manage ? "Create a group, pick its states and assign it to an employee or team." : "An administrator hasn't assigned a regional group to you."} actionLabel={manage ? "New group" : undefined} onAction={manage ? openNew : undefined} />
  ) : (
    <ul className="grid gap-4 lg:grid-cols-2">
      {shown.map((g) => {
        const c = counts(g);
        return (
          <li key={g.id} className="flex min-w-0 flex-col rounded-lg border bg-card p-4 shadow-card sm:p-5">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h2 className="break-words text-lg font-semibold text-olive-950">{g.name}</h2>
                {g.description && <p className="text-sm text-muted-foreground">{g.description}</p>}
              </div>
              {manage && (
                <span className="flex shrink-0 gap-1">
                  <Button variant="ghost" size="icon-sm" aria-label={`Edit ${g.name}`} onClick={() => { setEditing(g); setFormOpen(true); }}><Pencil /></Button>
                  <Button variant="ghost" size="icon-sm" aria-label={`Delete ${g.name}`} onClick={() => setDeleting(g)}><Trash2 /></Button>
                </span>
              )}
            </div>
            <div className="mt-3"><StateChips states={g.states} /></div>
            <dl className="mt-4 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
              <div><dt className="text-xs text-muted-foreground">States</dt><dd className="font-semibold tabular-nums">{g.states.length}</dd></div>
              <div><dt className="text-xs text-muted-foreground">Tiers</dt><dd className="font-semibold">{g.tiers.join(", ") || "All"}</dd></div>
              <div><dt className="text-xs text-muted-foreground">Members</dt><dd className="font-semibold tabular-nums">{c.members.length}</dd></div>
              <div><dt className="text-xs text-muted-foreground">Businesses</dt><dd className="font-semibold tabular-nums">{c.businesses.length}</dd></div>
            </dl>
            <p className="mt-3 text-sm"><span className="text-xs text-muted-foreground">Responsible: </span><RegionAssignees group={g} /></p>
            <div className="mt-auto flex flex-wrap gap-2 pt-4">
              <Link href={`/admin/regions/${g.id}`} className={buttonVariants({ size: "sm" })}>View members & businesses</Link>
              {hasPermission(user, "users.manage") && <Link href={`/admin/users?region=${g.id}`} className={cn(buttonVariants({ size: "sm", variant: "outline" }))}>Search in User Management</Link>}
            </div>
          </li>
        );
      })}
    </ul>
  );

  return (
    <>
      <PageHeader
        title={manage ? "Regional groups" : "My regions"}
        description={manage ? "Group states together, reuse them in searches and reports, and assign them to employees or teams." : "The regional groups you're responsible for."}
        actions={manage ? <Button onClick={openNew}><Plus /> New group</Button> : undefined}
      />
      {manage ? (
        <Tabs defaultValue="groups">
          <TabsList className="mb-4 grid !h-10 w-full max-w-sm grid-cols-3 bg-sand-100 p-1">
            {[["groups", "Groups"], ["teams", "Teams"], ["history", "History"]].map(([v, l]) => <TabsTrigger key={v} value={v} className="h-8 w-full data-active:bg-white data-active:shadow-sm">{l}</TabsTrigger>)}
          </TabsList>
          <TabsContent value="groups">{list}</TabsContent>
          <TabsContent value="teams"><Teams /></TabsContent>
          <TabsContent value="history"><AuditLogPanel areas={["regions"]} limit={25} /></TabsContent>
        </Tabs>
      ) : list}

      <RegionFormSheet open={formOpen} onOpenChange={setFormOpen} group={editing} />
      <ConfirmDialog
        open={!!deleting}
        onOpenChange={(o) => !o && setDeleting(null)}
        destructive
        title={`Delete “${deleting?.name ?? ""}”?`}
        description="Employees lose this assignment and saved searches that use the group will return no results. Members and businesses aren't affected."
        confirmLabel="Delete group"
        busyLabel="Deleting…"
        successMessage="Group deleted"
        onConfirm={async () => { if (deleting && user) await regionService.remove(deleting.id, user); }}
      />
    </>
  );
}

function Teams() {
  const user = useSession();
  const teams = useTeams();
  const users = useStore(userStore);
  const staff = users.filter((u) => u.role === "staff");
  const [editing, setEditing] = useState<{ id?: string; name: string; memberIds: string[] } | null>(null);
  const [deleting, setDeleting] = useState<StaffTeam | null>(null);
  const [busy, setBusy] = useState(false);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!editing || !user) return;
    setBusy(true);
    try {
      await regionService.saveTeam(editing, user);
      toast.success(editing.id ? "Team saved" : "Team created");
      setEditing(null);
    } catch (err) {
      toast.error("Couldn't save the team", { description: err instanceof Error ? err.message : undefined });
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <Button className="mb-4" onClick={() => setEditing({ name: "", memberIds: [] })}><Plus /> New team</Button>
      {teams.length === 0 ? <EmptyState icon={UsersRound} title="No teams yet" description="Teams let you assign one region to several employees." /> : (
        <ul className="grid gap-3 md:grid-cols-2">
          {teams.map((t) => (
            <li key={t.id} className="flex items-start justify-between gap-3 rounded-lg border bg-card p-4 shadow-card">
              <div className="min-w-0">
                <p className="font-semibold text-olive-950">{t.name}</p>
                <p className="break-words text-sm text-muted-foreground">{t.memberIds.map((id) => users.find((u) => u.id === id)?.name).filter(Boolean).join(", ") || "No members"}</p>
              </div>
              <span className="flex shrink-0 gap-1">
                <Button variant="ghost" size="icon-sm" aria-label={`Edit ${t.name}`} onClick={() => setEditing({ ...t })}><Pencil /></Button>
                <Button variant="ghost" size="icon-sm" aria-label={`Delete ${t.name}`} onClick={() => setDeleting(t)}><Trash2 /></Button>
              </span>
            </li>
          ))}
        </ul>
      )}
      <Dialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent className="max-h-[85dvh] overflow-y-auto sm:max-w-md">
          <DialogHeader><DialogTitle>{editing?.id ? "Edit team" : "New team"}</DialogTitle><DialogDescription>Choose the employees on this team.</DialogDescription></DialogHeader>
          {editing && (
            <form id="team-form" onSubmit={save} className="space-y-4">
              <FormField label="Team name" htmlFor="team-name" required><Input id="team-name" value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} /></FormField>
              <ul className={cn("space-y-1")} aria-label="Team members">
                {staff.map((u) => (
                  <li key={u.id}>
                    <label className="flex min-h-9 cursor-pointer items-center gap-2.5 rounded px-1.5 text-sm hover:bg-olive-50">
                      <Checkbox checked={editing.memberIds.includes(u.id)} onCheckedChange={(c) => setEditing({ ...editing, memberIds: c ? [...editing.memberIds, u.id] : editing.memberIds.filter((x) => x !== u.id) })} />
                      {u.name}
                    </label>
                  </li>
                ))}
              </ul>
            </form>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditing(null)}>Cancel</Button>
            <Button type="submit" form="team-form" disabled={busy}>{busy ? <><Loader2 className="animate-spin" /> Saving…</> : "Save team"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <ConfirmDialog open={!!deleting} onOpenChange={(o) => !o && setDeleting(null)} destructive title={`Delete “${deleting?.name ?? ""}”?`} description="Regions assigned to this team lose the assignment." confirmLabel="Delete team" busyLabel="Deleting…" successMessage="Team deleted" onConfirm={async () => { if (deleting && user) await regionService.removeTeam(deleting.id, user); }} />
    </>
  );
}
