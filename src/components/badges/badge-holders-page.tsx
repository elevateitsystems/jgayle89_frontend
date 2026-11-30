"use client";

import Link from "next/link";
import { ArrowLeft, Mail, MapPin, Users } from "lucide-react";
import { BadgePill, badgeDirectoryHref } from "./business-badge";
import { AdminBusinessLink, AdminMemberLink } from "@/components/admin/entity-links";
import { PageHeader } from "@/components/admin/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { BusinessAvatar } from "@/components/shared/monogram";
import { buttonVariants } from "@/components/ui/button";
import { useBadgeAssignments, useBadges, usePaidBusinessCheck } from "@/features/badges/hooks";
import { appliesToBusiness, autoBadgeIds } from "@/features/badges/rules";
import { useBusinesses } from "@/hooks/use-businesses";
import { useSession } from "@/hooks/use-session";
import { useStore } from "@/hooks/use-store";
import { USER_TYPE_LABEL, hasPermission } from "@/lib/permissions";
import { userStore } from "@/services/user-service";
import type { Business } from "@/types";
import { cn } from "@/lib/utils";

/** Everyone holding one badge: business accounts and individual members. */
export function BadgeHoldersPage({ badgeId }: { badgeId: string }) {
  const badges = useBadges();
  const badge = badges.find((b) => b.id === badgeId);
  const assignments = useBadgeAssignments().filter((a) => a.badgeId === badgeId && a.status === "active" && !a.hidden);
  const { businesses } = useBusinesses();
  const users = useStore(userStore);
  const viewer = useSession();
  const isPaid = usePaidBusinessCheck();

  const back = <Link href="/admin/badges" className="mb-5 inline-flex items-center gap-1.5 text-sm font-semibold text-olive-700 hover:underline"><ArrowLeft className="size-4" aria-hidden /> Back to badges</Link>;
  // Badges the viewer may not see are reported the same way as missing ones.
  if (!badge) return <>{back}<EmptyState icon={Users} title="Badge not found" description="It may have been removed." /></>;

  const auto = autoBadgeIds(badges, true).includes(badge.id);
  const holding = new Set(assignments.map((a) => a.businessId));
  const heldBusinesses: Business[] = businesses.filter((b) => holding.has(b.id) || (auto && isPaid(b.id)));
  const members = users.filter((u) => assignments.some((a) => a.memberId === u.id));

  return (
    <>
      {back}
      <PageHeader
        title={`${badge.name} holders`}
        description={`${heldBusinesses.length} business(es) and ${members.length} member(s).`}
        actions={appliesToBusiness(badge) ? <Link href={badgeDirectoryHref(badge.id)} className={cn(buttonVariants({ variant: "outline" }))}>View in directory</Link> : undefined}
      />
      <div className="mb-5 rounded-lg border border-sand-300 bg-sand-100 p-4"><BadgePill badge={badge} size="md" /><p className="mt-2 max-w-3xl text-sm leading-relaxed text-muted-foreground">{badge.description}</p></div>
      {heldBusinesses.length + members.length === 0 && <EmptyState icon={Users} title="No holders yet" description="Assign this badge from the Badges page." />}
      {heldBusinesses.length > 0 && (
        <section aria-labelledby="holder-biz" className="mb-6">
          <h2 id="holder-biz" className="mb-3 text-lg font-semibold text-olive-950">Businesses</h2>
          <ul className="grid gap-4 lg:grid-cols-2">
            {heldBusinesses.map((b) => {
              const owner = users.find((u) => u.id === b.ownerId);
              return (
                <li key={b.id} className="flex gap-4 rounded-lg border bg-card p-4 shadow-card">
                  <BusinessAvatar name={b.name} src={b.profileImage} className="size-12 shrink-0 rounded-md" textClassName="text-base" />
                  <div className="min-w-0 flex-1">
                    <p><AdminBusinessLink businessId={b.id} name={b.name} /></p>
                    <p className="mt-1 flex items-center gap-1 text-xs text-muted-foreground"><MapPin className="size-3" aria-hidden /> {b.city}, {b.state}</p>
                    <p className="mt-1 text-xs text-muted-foreground">Owner: {owner ? <AdminMemberLink userId={owner.id} name={owner.name} className="font-medium" /> : "Staff-maintained listing"}</p>
                    {hasPermission(viewer, "businesses.manage") && <Link href={`/admin/businesses/${b.id}/edit`} className={`${buttonVariants({ variant: "outline", size: "sm" })} mt-3`}>Manage listing</Link>}
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      )}
      {members.length > 0 && (
        <section aria-labelledby="holder-mem">
          <h2 id="holder-mem" className="mb-3 text-lg font-semibold text-olive-950">Members</h2>
          <ul className="grid gap-4 lg:grid-cols-2">
            {members.map((u) => (
              <li key={u.id} className="flex gap-4 rounded-lg border bg-card p-4 shadow-card">
                <BusinessAvatar name={u.name} className="size-12 shrink-0 rounded-full" textClassName="text-base" />
                <div className="min-w-0 flex-1">
                  <p><AdminMemberLink userId={u.id} name={u.name} /></p>
                  <p className="text-xs text-muted-foreground">{u.userType ? USER_TYPE_LABEL[u.userType] : "Member"}</p>
                  <p className="mt-1 flex items-center gap-1 break-all text-xs text-muted-foreground"><Mail className="size-3 shrink-0" aria-hidden /> {u.email}</p>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
