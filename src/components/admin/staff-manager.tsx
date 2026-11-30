"use client";

import { AdminMemberLink } from "@/components/admin/entity-links";
import { useEffect, useMemo, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Ban, CheckCircle2, LayoutPanelLeft, Loader2, MoreHorizontal, Pencil, Plus, ShieldCheck, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "./page-header";
import { StatusBadge } from "./status-badge";
import { EmptyState } from "@/components/shared/empty-state";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { NativeSelect } from "@/components/ui/native-select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { PermissionPicker } from "./permission-picker";
import { SectionAccess } from "./section-access";
import { StaffRoles, permissionLabel } from "./staff-roles";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { FormField, describedBy } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { useStore } from "@/hooks/use-store";
import { ADMIN_SECTIONS, GRANTABLE_SECTIONS, canAccessSection } from "@/lib/permissions";
import { followsRole, roleStore } from "@/services/staff-service";
import { staffSchema, type StaffFormValues } from "@/schemas/staff";
import { userService, userStore } from "@/services/user-service";
import type { AppUser } from "@/types";


export function StaffManager() {
  const all = useStore(userStore);
  const admins = useMemo(() => all.filter((u) => u.role === "admin"), [all]);
  const staff = useMemo(() => all.filter((u) => u.role === "staff").sort((a, b) => a.name.localeCompare(b.name)), [all]);
  const [editing, setEditing] = useState<AppUser | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [toRemove, setToRemove] = useState<AppUser | null>(null);
  const [busy, setBusy] = useState(false);
  const roles = useStore(roleStore);
  const [tab, setTab] = useState("employees");
  const [accessId, setAccessId] = useState("");

  async function toggleStatus(u: AppUser) {
    const next = u.status === "active" ? "suspended" : "active";
    try {
      await userService.setStatus(u.id, next);
      toast.success(next === "suspended" ? `${u.name}'s staff access is suspended` : `${u.name}'s staff access is restored`);
    } catch (e) {
      toast.error("Couldn't update the staff member", { description: e instanceof Error ? e.message : undefined });
    }
  }

  async function confirmRemove() {
    if (!toRemove) return;
    setBusy(true);
    try {
      await userService.removeUser(toRemove.id);
      toast.success(`Removed ${toRemove.name}`);
      setToRemove(null);
    } catch (e) {
      toast.error("Couldn't remove the staff member", { description: e instanceof Error ? e.message : undefined });
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <PageHeader
        title="Staff & permissions"
        description="Staff only see the dashboard sections their permissions allow. Administrators always have full access."
        actions={
          <Button onClick={() => { setEditing(null); setFormOpen(true); }}>
            <Plus /> Add staff
          </Button>
        }
      />

      <Tabs value={tab} onValueChange={(v) => setTab(v as string)}>
      <TabsList className="mb-4 grid !h-10 w-full max-w-md grid-cols-3 bg-sand-100 p-1">
        {[["employees", "Employees"], ["roles", "Roles"], ["sections", "Section access"]].map(([v, l]) => <TabsTrigger key={v} value={v} className="h-8 w-full data-active:bg-white data-active:shadow-sm">{l}</TabsTrigger>)}
      </TabsList>
      <TabsContent value="roles"><StaffRoles /></TabsContent>
      <TabsContent value="sections"><SectionAccess key={accessId} initialId={accessId} /></TabsContent>
      <TabsContent value="employees">
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <section aria-label="Staff members" className="space-y-3 xl:col-span-2">
          {staff.length === 0 ? (
            <EmptyState title="No staff yet" description="Add a staff member and choose what they can manage." actionLabel="Add staff" onAction={() => setFormOpen(true)} />
          ) : (
            <ul className="space-y-3">
              {staff.map((u) => (
                <li key={u.id} className="rounded-lg border bg-card p-4 shadow-card sm:p-5">
                  <div className="flex items-start gap-3">
                    <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-olive-600 text-sm font-semibold text-white" aria-hidden>
                      {u.name.slice(0, 1).toUpperCase()}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p><AdminMemberLink userId={u.id} name={u.name} /></p>
                        <StatusBadge status={u.status} />
                      </div>
                      <p className="truncate text-sm text-muted-foreground">{u.email}</p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {(() => {
                          const role = roles.find((r) => r.id === u.roleId);
                          return role ? <><span className="font-semibold text-olive-900">{role.name}</span>{!followsRole(u.permissions, role) && " (customised)"}</> : "Custom permissions";
                        })()}
                        {" · "}{GRANTABLE_SECTIONS.filter((sec) => canAccessSection(u, sec)).length} admin sections
                        {(u.blockedSections?.length ?? 0) > 0 && <> · switched off: {u.blockedSections!.map((id) => ADMIN_SECTIONS.find((sec) => sec.id === id)?.label ?? id).join(", ")}</>}
                      </p>
                      <ul className="mt-3 flex flex-wrap gap-1.5" aria-label={`Permissions for ${u.name}`}>
                        {u.permissions.length === 0 ? (
                          <li className="text-xs text-muted-foreground">No permissions assigned</li>
                        ) : (
                          u.permissions.map((p) => (
                            <li key={p} className="rounded-full bg-olive-100 px-2.5 py-1 text-xs font-medium text-olive-900">
                              {permissionLabel(p)}
                            </li>
                          ))
                        )}
                      </ul>
                    </div>
                    <DropdownMenu>
                      <DropdownMenuTrigger render={<Button variant="ghost" size="icon-sm" aria-label={`Actions for ${u.name}`} />}>
                        <MoreHorizontal />
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="w-52">
                        <DropdownMenuItem onClick={() => { setEditing(u); setFormOpen(true); }}>
                          <Pencil /> Edit permissions
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => { setAccessId(u.id); setTab("sections"); }}>
                          <LayoutPanelLeft /> Section access
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => toggleStatus(u)}>
                          {u.status === "active" ? <Ban /> : <CheckCircle2 />}
                          {u.status === "active" ? "Suspend access" : "Restore access"}
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem variant="destructive" onClick={() => setToRemove(u)}>
                          <Trash2 /> Remove staff
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <aside className="space-y-6">
          <div className="rounded-lg border bg-card p-5 shadow-card">
            <h2 className="flex items-center gap-2 font-sans text-base font-semibold text-olive-950">
              <ShieldCheck className="size-4 text-olive-600" aria-hidden /> Administrators
            </h2>
            <ul className="mt-3 space-y-2 text-sm">
              {admins.map((a) => (
                <li key={a.id}>
                  <AdminMemberLink userId={a.id} name={a.name} /> <span className="break-all text-muted-foreground">· {a.email}</span>
                </li>
              ))}
            </ul>
            <p className="mt-3 text-xs text-muted-foreground">Admins have every permission and can&apos;t be edited here.</p>
          </div>

          <div className="rounded-lg border bg-card p-5 shadow-card">
            <h2 className="font-sans text-base font-semibold text-olive-950">How access works</h2>
            <p className="mt-2 text-sm text-muted-foreground">Give an employee a role, or pick individual permissions. Use Section access to switch single areas on or off.</p>
            <p className="mt-3 text-xs text-muted-foreground">Real enforcement happens on the server; this preview controls the interface.</p>
          </div>
        </aside>
      </div>

      </TabsContent>
      </Tabs>

      <StaffFormSheet open={formOpen} onOpenChange={setFormOpen} staff={editing} />

      <AlertDialog open={!!toRemove} onOpenChange={(o) => !o && setToRemove(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remove this staff member?</AlertDialogTitle>
            <AlertDialogDescription>
              <strong>{toRemove?.name}</strong> will lose all dashboard access. Their account is deleted in this demo.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={busy}>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={confirmRemove} disabled={busy} className="bg-destructive text-white hover:bg-destructive/90">
              {busy ? "Removing…" : "Remove staff"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

function StaffFormSheet({ open, onOpenChange, staff }: { open: boolean; onOpenChange: (o: boolean) => void; staff: AppUser | null }) {
  const editing = !!staff;
  const {
    register, control, handleSubmit, reset, setValue,
    formState: { errors, isSubmitting },
  } = useForm<StaffFormValues>({ resolver: zodResolver(staffSchema), defaultValues: { name: "", email: "", roleId: "", permissions: [] } });
  const roles = useStore(roleStore);

  useEffect(() => {
    if (open) reset(staff ? { name: staff.name, email: staff.email, roleId: staff.roleId ?? "", permissions: staff.permissions } : { name: "", email: "", roleId: "", permissions: [] });
  }, [open, staff, reset]);

  async function onSubmit(v: StaffFormValues) {
    try {
      if (staff) await userService.updateStaff(staff.id, { name: v.name, roleId: v.roleId, permissions: v.permissions as AppUser["permissions"] });
      else await userService.createStaff({ name: v.name, email: v.email, roleId: v.roleId, permissions: v.permissions as AppUser["permissions"] });
      toast.success(editing ? "Staff updated" : "Staff member added", {
        description: editing ? v.name : `${v.name} can sign in with ${v.email} in this demo.`,
      });
      onOpenChange(false);
    } catch (e) {
      toast.error("Couldn't save the staff member", { description: e instanceof Error ? e.message : undefined });
    }
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full gap-0 bg-sand-50 p-0 data-[side=right]:w-full sm:max-w-md">
        <SheetHeader className="border-b border-sand-200 p-5">
          <SheetTitle>{editing ? "Edit staff member" : "Add staff member"}</SheetTitle>
          <SheetDescription>Choose exactly what this person can manage.</SheetDescription>
        </SheetHeader>
        <form id="staff-form" onSubmit={handleSubmit(onSubmit)} noValidate className="flex-1 space-y-5 overflow-y-auto p-5">
          <FormField label="Full name" htmlFor="staff-name" error={errors.name?.message} required>
            <Input id="staff-name" aria-invalid={!!errors.name} aria-describedby={describedBy("staff-name", errors.name?.message)} {...register("name")} />
          </FormField>
          <FormField label="Email" htmlFor="staff-email" error={errors.email?.message} hint={editing ? "The email can't be changed here." : undefined} required>
            <Input id="staff-email" type="email" disabled={editing} aria-invalid={!!errors.email} aria-describedby={describedBy("staff-email", errors.email?.message)} {...register("email")} />
          </FormField>

          <FormField label="Role" htmlFor="staff-role" hint="Choosing a role fills in its permissions. You can still adjust them below.">
            <NativeSelect id="staff-role" {...register("roleId", { onChange: (e) => { const role = roles.find((r) => r.id === e.target.value); if (role) setValue("permissions", role.permissions, { shouldValidate: true }); } })}>
              <option value="">Custom (no role)</option>
              {roles.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
            </NativeSelect>
          </FormField>

          <fieldset>
            <legend className="mb-2 text-sm font-medium text-olive-950">Permissions <span className="text-destructive" aria-hidden>*</span></legend>
            <Controller control={control} name="permissions" render={({ field }) => <PermissionPicker value={field.value} onChange={field.onChange} />} />
            {errors.permissions && <p role="alert" className="mt-1.5 text-xs font-medium text-destructive">{errors.permissions.message}</p>}
          </fieldset>
        </form>
        <SheetFooter className="flex-row justify-end gap-2 border-t border-sand-200 p-4">
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button type="submit" form="staff-form" disabled={isSubmitting}>
            {isSubmitting ? <><Loader2 className="animate-spin" /> Saving…</> : editing ? "Save changes" : "Add staff"}
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
