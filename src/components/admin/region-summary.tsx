"use client";

import { useMemo } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { AdminMemberLink } from "./entity-links";
import { Panel, PanelLink } from "@/components/dashboard/panel";
import { stateName } from "@/data/us-states";
import { useBusinessRecords, useMemberRecords, useRegions, useTeams } from "@/features/members/hooks";
import { inGroup } from "@/features/members/search";
import { groupsAssignedTo } from "@/features/regions/rules";
import { useSession } from "@/hooks/use-session";
import { useStore } from "@/hooks/use-store";
import { userStore } from "@/services/user-service";
import type { RegionalGroup } from "@/types";

/** Members and businesses that fall inside each regional group. */
export function useRegionCounts() {
  const members = useMemberRecords();
  const businesses = useBusinessRecords();
  return useMemo(
    () => (g: RegionalGroup) => ({
      members: members.filter((m) => inGroup(g, m.states, m.tiers)),
      businesses: businesses.filter((b) => inGroup(g, [b.state], [b.tier])),
    }),
    [members, businesses],
  );
}

export function StateChips({ states, max = 8 }: { states: string[]; max?: number }) {
  const shown = states.slice(0, max);
  return (
    <ul className="flex flex-wrap gap-1.5" aria-label={`${states.length} states`}>
      {shown.map((s) => <li key={s} className="rounded-full bg-sand-100 px-2.5 py-0.5 text-xs font-medium text-olive-900">{stateName(s)}</li>)}
      {states.length > shown.length && <li className="rounded-full bg-olive-100 px-2.5 py-0.5 text-xs font-semibold text-olive-900">+{states.length - shown.length} more</li>}
    </ul>
  );
}

export function RegionAssignees({ group }: { group: RegionalGroup }) {
  const users = useStore(userStore);
  const teams = useTeams();
  const people = group.assigneeIds.map((id) => users.find((u) => u.id === id)).filter((u) => !!u);
  const named = teams.filter((t) => group.teamIds.includes(t.id));
  if (people.length === 0 && named.length === 0) return <span className="text-muted-foreground">Unassigned</span>;
  return (
    <span className="break-words">
      {people.map((u, i) => <span key={u.id}>{i > 0 && ", "}<AdminMemberLink userId={u.id} name={u.name} /></span>)}
      {named.map((t, i) => <span key={t.id}>{(i > 0 || people.length > 0) && ", "}{t.name} <span className="text-xs text-muted-foreground">(team: {t.memberIds.map((id) => users.find((u) => u.id === id)?.name).filter(Boolean).join(", ") || "no members"})</span></span>)}
    </span>
  );
}

/** "The regions you're responsible for" — on the staff overview and profile pages. */
export function MyRegionsPanel({ className }: { className?: string }) {
  const user = useSession();
  const groups = useRegions();
  const teams = useTeams();
  const counts = useRegionCounts();
  if (!user || user.role === "user") return null;
  const mine = groupsAssignedTo(user.id, groups, teams);
  // Administrators see everything anyway, so only show the panel when something is assigned to them.
  if (user.role === "admin" && mine.length === 0) return null;
  return (
    <Panel title="Your assigned regions" subtitle="Members and businesses you're responsible for" className={className} action={<PanelLink href="/admin/regions">All details</PanelLink>}>
      {mine.length === 0 ? (
        <p className="text-sm text-muted-foreground">No regional group has been assigned to you yet.</p>
      ) : (
        <ul className="divide-y divide-sand-200">
          {mine.map((g) => {
            const c = counts(g);
            return (
              <li key={g.id}>
                <Link href={`/admin/regions/${g.id}`} className="flex items-center gap-3 py-3 hover:text-olive-700">
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold text-olive-950">{g.name}</span>
                    <span className="block text-xs text-muted-foreground">{g.states.length} states{g.tiers.length ? ` · ${g.tiers.join(", ")} only` : ""} · {c.members.length} members · {c.businesses.length} businesses</span>
                  </span>
                  <ArrowRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </Panel>
  );
}
