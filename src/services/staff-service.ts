import { createCollectionStore, delay } from "@/lib/demo-store";
import { todayISO } from "@/lib/date";
import { staffRoles as seedRoles } from "@/lib/mock-data/staff";
import { sanitizePermissions } from "@/lib/permissions";
import { newId } from "@/lib/slug";
import { requireAdmin, type Reviewer } from "@/services/actor";
import { auditService } from "@/services/audit-service";
import { userStore } from "@/services/user-service";
import type { Permission, StaffRole } from "@/types";

export const roleStore = createCollectionStore<StaffRole>("staff-roles", seedRoles);

export interface RoleInput {
  name: string;
  description: string;
  permissions: Permission[];
}

const samePermissions = (a: Permission[], b: Permission[]) => a.length === b.length && a.every((p) => b.includes(p));

/** Employees whose permissions still match their role exactly (others have been customised individually). */
export const followsRole = (permissions: Permission[], role: StaffRole) => samePermissions(permissions, role.permissions);

function validate(input: RoleInput, exceptId?: string) {
  const name = input.name.trim();
  if (name.length < 2) throw new Error("Give the role a name.");
  if (roleStore.getSnapshot().some((r) => r.id !== exceptId && r.name.toLowerCase() === name.toLowerCase())) throw new Error("A role with that name already exists.");
  const permissions = sanitizePermissions(input.permissions);
  if (permissions.length === 0) throw new Error("Choose at least one permission for the role.");
  return { name, description: input.description.trim(), permissions };
}

/** Staff roles (administrator only). The API must enforce the same restriction. */
export const roleService = {
  async create(input: RoleInput, admin: Reviewer): Promise<StaffRole> {
    await delay(300);
    requireAdmin(admin, "manage staff roles");
    const role: StaffRole = { id: newId("role"), createdAt: todayISO(), ...validate(input) };
    roleStore.set([...roleStore.getSnapshot(), role]);
    auditService.record(admin, "staff", "created role", { id: role.id, name: role.name });
    return role;
  },

  /** Saving a role also updates employees who still follow it; individually customised employees keep their own set. */
  async update(id: string, input: RoleInput, admin: Reviewer): Promise<number> {
    await delay(350);
    requireAdmin(admin, "manage staff roles");
    const current = roleStore.getSnapshot().find((r) => r.id === id);
    if (!current) throw new Error("Role not found.");
    const next: StaffRole = { ...current, ...validate(input, id) };
    roleStore.set(roleStore.getSnapshot().map((r) => (r.id === id ? next : r)));
    let updated = 0;
    userStore.set(userStore.getSnapshot().map((u) => {
      if (u.role !== "staff" || u.roleId !== id || !followsRole(u.permissions, current)) return u;
      updated++;
      return { ...u, permissions: next.permissions };
    }));
    auditService.record(admin, "staff", "edited role", { id, name: next.name }, updated ? `Updated ${updated} employee(s)` : undefined);
    return updated;
  },

  /** Employees keep their current permissions; they're just no longer linked to a role. */
  async remove(id: string, admin: Reviewer): Promise<void> {
    await delay(300);
    requireAdmin(admin, "manage staff roles");
    const current = roleStore.getSnapshot().find((r) => r.id === id);
    if (!current) throw new Error("Role not found.");
    roleStore.set(roleStore.getSnapshot().filter((r) => r.id !== id));
    userStore.set(userStore.getSnapshot().map((u) => (u.roleId === id ? { ...u, roleId: undefined } : u)));
    auditService.record(admin, "staff", "deleted role", { id, name: current.name });
  },

  reset() {
    roleStore.reset();
  },
};
