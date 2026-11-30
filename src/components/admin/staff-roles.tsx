"use client";

import { useState } from "react";
import { Loader2, Pencil, Plus, ShieldCheck, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { AdminMemberLink } from "./entity-links";
import { PermissionPicker } from "./permission-picker";
import { ConfirmDialog } from "@/components/dashboard/confirm-dialog";
import { EmptyState } from "@/components/shared/empty-state";
import { Button } from "@/components/ui/button";
import { FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { useSession } from "@/hooks/use-session";
import { useStore } from "@/hooks/use-store";
import { STAFF_PERMISSIONS } from "@/lib/permissions";
import { followsRole, roleService, roleStore, type RoleInput } from "@/services/staff-service";
import { userStore } from "@/services/user-service";
import type { StaffRole } from "@/types";

export const permissionLabel = (id: string) => STAFF_PERMISSIONS.find((p) => p.id === id)?.label ?? id;

/** Staff roles: predefined permission sets that can be given to employees. */
export function StaffRoles() {
  const admin = useSession();
  const roles = useStore(roleStore);
  const staff = useStore(userStore).filter((u) => u.role === "staff");
  const [editing, setEditing] = useState<StaffRole | "new" | null>(null);
  const [deleting, setDeleting] = useState<StaffRole | null>(null);

  return (
    <>
      <Button className="mb-4" onClick={() => setEditing("new")}><Plus /> New role</Button>
      {roles.length === 0 ? <EmptyState icon={ShieldCheck} title="No roles yet" description="Create a role to give several employees the same permissions." actionLabel="New role" onAction={() => setEditing("new")} /> : (
        <ul className="grid gap-3 lg:grid-cols-2">
          {roles.map((r) => {
            const members = staff.filter((u) => u.roleId === r.id);
            return (
              <li key={r.id} className="rounded-lg border bg-card p-4 shadow-card">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h2 className="font-sans text-base font-semibold text-olive-950">{r.name}</h2>
                    {r.description && <p className="text-sm text-muted-foreground">{r.description}</p>}
                  </div>
                  <span className="flex shrink-0 gap-1">
                    <Button variant="ghost" size="icon-sm" aria-label={`Edit role ${r.name}`} onClick={() => setEditing(r)}><Pencil /></Button>
                    <Button variant="ghost" size="icon-sm" aria-label={`Delete role ${r.name}`} onClick={() => setDeleting(r)}><Trash2 /></Button>
                  </span>
                </div>
                <ul className="mt-3 flex flex-wrap gap-1.5" aria-label={`Permissions in ${r.name}`}>
                  {r.permissions.map((p) => <li key={p} className="rounded-full bg-olive-100 px-2.5 py-1 text-xs font-medium text-olive-900">{permissionLabel(p)}</li>)}
                </ul>
                <p className="mt-3 text-xs text-muted-foreground">
                  {members.length === 0 ? "Nobody has this role." : <>Held by {members.map((u, i) => <span key={u.id}>{i > 0 && ", "}<AdminMemberLink userId={u.id} name={u.name} className="font-medium" />{!followsRole(u.permissions, r) && " (customised)"}</span>)}</>}
                </p>
              </li>
            );
          })}
        </ul>
      )}
      <Sheet open={!!editing} onOpenChange={(o) => !o && setEditing(null)}>
        <SheetContent side="right" className="w-full gap-0 bg-sand-50 p-0 data-[side=right]:w-full data-[side=right]:sm:max-w-md">
          {editing && <RoleForm key={editing === "new" ? "new" : editing.id} role={editing === "new" ? null : editing} onDone={() => setEditing(null)} />}
        </SheetContent>
      </Sheet>
      <ConfirmDialog
        open={!!deleting}
        onOpenChange={(o) => !o && setDeleting(null)}
        destructive
        title={`Delete the “${deleting?.name ?? ""}” role?`}
        description="Employees keep their current permissions; they just stop following this role."
        confirmLabel="Delete role"
        busyLabel="Deleting…"
        successMessage="Role deleted"
        onConfirm={async () => { if (deleting && admin) await roleService.remove(deleting.id, admin); }}
      />
    </>
  );
}

function RoleForm({ role, onDone }: { role: StaffRole | null; onDone: () => void }) {
  const admin = useSession();
  const [v, setV] = useState<RoleInput>({ name: role?.name ?? "", description: role?.description ?? "", permissions: role?.permissions ?? [] });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!admin) return;
    setBusy(true);
    setError(null);
    try {
      if (role) {
        const updated = await roleService.update(role.id, v, admin);
        toast.success("Role saved", { description: updated ? `${updated} employee(s) updated.` : undefined });
      } else {
        await roleService.create(v, admin);
        toast.success("Role created");
      }
      onDone();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't save the role.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <SheetHeader className="border-b border-sand-200 p-5"><SheetTitle>{role ? "Edit role" : "New role"}</SheetTitle><SheetDescription>{role ? "Employees who still match this role are updated when you save." : "Choose what this role can do."}</SheetDescription></SheetHeader>
      <form id="role-form" onSubmit={submit} noValidate className="flex-1 space-y-5 overflow-y-auto p-5">
        {error && <p role="alert" className="rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive">{error}</p>}
        <FormField label="Role name" htmlFor="role-name" required><Input id="role-name" value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} /></FormField>
        <FormField label="Description" htmlFor="role-desc"><Input id="role-desc" value={v.description} onChange={(e) => setV({ ...v, description: e.target.value })} /></FormField>
        <fieldset>
          <legend className="mb-2 text-sm font-medium text-olive-950">Permissions <span className="text-destructive" aria-hidden>*</span></legend>
          <PermissionPicker value={v.permissions} onChange={(permissions) => setV({ ...v, permissions })} />
        </fieldset>
      </form>
      <SheetFooter className="flex-row justify-end gap-2 border-t border-sand-200 p-4">
        <Button type="button" variant="outline" onClick={onDone}>Cancel</Button>
        <Button type="submit" form="role-form" disabled={busy}>{busy ? <><Loader2 className="animate-spin" /> Saving…</> : "Save role"}</Button>
      </SheetFooter>
    </>
  );
}
