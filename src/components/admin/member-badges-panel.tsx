"use client";

import { useState } from "react";
import { Plus, ShieldOff } from "lucide-react";
import { AssignDialog, RevokeDialog } from "@/components/badges/badges-admin";
import { BadgePill } from "@/components/badges/business-badge";
import { Panel } from "@/components/dashboard/panel";
import { Button } from "@/components/ui/button";
import { useBadgeAssignments, useBadges } from "@/features/badges/hooks";
import { useSession } from "@/hooks/use-session";
import { hasPermission } from "@/lib/permissions";
import type { BadgeAssignment } from "@/types";

/** A member's badges on their management page, with assign and remove for staff who manage badges. */
export function MemberBadgesPanel({ memberId }: { memberId: string }) {
  const user = useSession();
  const badges = useBadges();
  const held = useBadgeAssignments().filter((a) => a.memberId === memberId && a.status === "active");
  const canManage = hasPermission(user, "badges.manage");
  const [assigning, setAssigning] = useState(false);
  const [revoking, setRevoking] = useState<BadgeAssignment | null>(null);
  return (
    <Panel title="Badges" subtitle="Internal badges are marked with a lock" action={canManage ? <Button size="sm" variant="outline" onClick={() => setAssigning(true)}><Plus /> Assign</Button> : undefined}>
      {held.length === 0 ? <p className="text-sm text-muted-foreground">No badges.</p> : (
        <ul className="space-y-2">
          {held.map((a) => {
            const b = badges.find((x) => x.id === a.badgeId);
            return b ? (
              <li key={a.id} className="flex items-center justify-between gap-2">
                <span className="min-w-0"><BadgePill badge={b} />{a.hidden && <span className="ml-1.5 text-xs text-muted-foreground">(off)</span>}</span>
                {canManage && <Button variant="ghost" size="icon-sm" aria-label={`Remove ${b.name}`} onClick={() => setRevoking(a)}><ShieldOff /></Button>}
              </li>
            ) : null;
          })}
        </ul>
      )}
      <AssignDialog open={assigning} onOpenChange={setAssigning} memberId={memberId} />
      <RevokeDialog key={revoking?.id ?? "none"} assignment={revoking} onClose={() => setRevoking(null)} label={badges.find((b) => b.id === revoking?.badgeId)?.name ?? "badge"} user={user} />
    </Panel>
  );
}
