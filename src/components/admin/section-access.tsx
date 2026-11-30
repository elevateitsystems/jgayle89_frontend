"use client";

import { useState } from "react";
import { Lock } from "lucide-react";
import { toast } from "sonner";
import { EmptyState } from "@/components/shared/empty-state";
import { NativeSelect } from "@/components/ui/native-select";
import { Switch } from "@/components/ui/switch";
import { useStore } from "@/hooks/use-store";
import { ADMIN_GROUPS, ADMIN_SECTIONS, GRANTABLE_SECTIONS, canAccessSection } from "@/lib/permissions";
import { userService, userStore } from "@/services/user-service";

/** Switch individual admin sections on or off for one employee. */
export function SectionAccess({ initialId }: { initialId?: string }) {
  const staff = useStore(userStore).filter((u) => u.role === "staff").sort((a, b) => a.name.localeCompare(b.name));
  const [id, setId] = useState(initialId ?? "");
  const [busy, setBusy] = useState(false);
  const user = staff.find((u) => u.id === id) ?? staff[0];

  if (!user) return <EmptyState title="No staff yet" description="Add a staff member first." />;
  const open = GRANTABLE_SECTIONS.filter((s) => canAccessSection(user, s)).length;

  async function change(sectionId: (typeof GRANTABLE_SECTIONS)[number]["id"], label: string, allowed: boolean) {
    setBusy(true);
    try {
      await userService.setSection(user.id, sectionId, allowed);
      toast.success(`${user.name} ${allowed ? "can now open" : "can no longer open"} ${label}`);
    } catch (e) {
      toast.error("Couldn't change access", { description: e instanceof Error ? e.message : undefined });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <label className="block text-sm font-medium text-olive-950">
          Employee
          <NativeSelect className="mt-1.5 sm:w-72" value={user.id} onChange={(e) => setId(e.target.value)} aria-label="Employee">
            {staff.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
          </NativeSelect>
        </label>
        <p className="text-sm text-muted-foreground" aria-live="polite"><span className="font-semibold text-foreground">{open}</span> of {GRANTABLE_SECTIONS.length} sections open. Overview and their own regions are always available.</p>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        {ADMIN_GROUPS.map((group) => {
          const sections = GRANTABLE_SECTIONS.filter((s) => s.group === group);
          if (sections.length === 0) return null;
          return (
            <section key={group} aria-label={group} className="rounded-lg border bg-card p-4 shadow-card">
              <h2 className="font-sans text-sm font-semibold uppercase tracking-[0.12em] text-olive-700">{group}</h2>
              <ul className="mt-2 divide-y divide-sand-200">
                {sections.map((s) => (
                  <li key={s.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                    <span className="min-w-0">{s.label}</span>
                    <Switch checked={canAccessSection(user, s)} disabled={busy} onCheckedChange={(v) => change(s.id, s.label, v)} aria-label={`${user.name}: ${s.label}`} />
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>
      <p className="flex items-start gap-2 text-xs text-muted-foreground">
        <Lock className="mt-0.5 size-3.5 shrink-0" aria-hidden />
        {ADMIN_SECTIONS.filter((s) => s.requires.kind === "admin").map((s) => s.label).join(" and ")} stay administrator-only, so nobody can raise their own access.
      </p>
    </div>
  );
}
