"use client";

import { useMemo } from "react";
import { useSession } from "@/hooks/use-session";
import { useStore } from "@/hooks/use-store";
import { businessStore } from "@/services/business-service";
import { activeBadgeIds, autoBadgeIds, badgesFor, visibleBadges } from "@/features/badges/rules";
import { resolvePlan } from "@/features/membership/access";
import { useAllPlans, useSubscriptions } from "@/features/membership/hooks";
import { assignmentStore, badgeRequestStore, badgeStore } from "@/services/badge-service";

/** Badge types the signed-in person is allowed to know about. Screens should use this, never the raw store. */
export function useBadges() {
  const all = useStore(badgeStore);
  const viewer = useSession();
  return useMemo(() => visibleBadges(all, viewer), [all, viewer]);
}

/** Assignments of badges the signed-in person may see. */
export function useBadgeAssignments() {
  const all = useStore(assignmentStore);
  const badges = useBadges();
  return useMemo(() => {
    const ids = new Set(badges.map((b) => b.id));
    return all.filter((a) => ids.has(a.badgeId));
  }, [all, badges]);
}

export function useBadgeRequests() {
  const all = useStore(badgeRequestStore);
  const badges = useBadges();
  return useMemo(() => {
    const ids = new Set(badges.map((b) => b.id));
    return all.filter((r) => ids.has(r.badgeId));
  }, [all, badges]);
}

/** businessId → is it on an active paid business plan? (drives auto-awarded badges like "Verified Business"). */
export function usePaidBusinessCheck() {
  const plans = useAllPlans();
  const subs = useSubscriptions();
  return useMemo(() => {
    // Only businesses with a subscription can be on a paid plan; everyone else resolves to Free.
    const paid = new Set(
      subs.filter((s) => s.audience === "business" && (resolvePlan(plans, subs, "business", s.subjectId)?.monthlyPrice ?? 0) > 0).map((s) => s.subjectId),
    );
    return (businessId: string) => paid.has(businessId);
  }, [plans, subs]);
}

/** Active badges a business holds that the current viewer may see (inactive types are hidden unless `includeInactive`). */
export function useBusinessBadges(businessId: string | undefined, opts: { includeInactive?: boolean } = {}) {
  const badges = useBadges();
  const assignments = useBadgeAssignments();
  const viewer = useSession();
  const isPaid = usePaidBusinessCheck();
  const includeInactive = !!opts.includeInactive;
  return useMemo(
    () => (businessId ? badgesFor(badges, assignments, businessId, { includeInactive, viewer, onPaidPlan: isPaid(businessId) }) : []),
    [badges, assignments, viewer, businessId, includeInactive, isPaid],
  );
}

/** The same, for an individual member account. */
export function useMemberBadges(memberId: string | undefined) {
  const badges = useBadges();
  const assignments = useBadgeAssignments();
  const viewer = useSession();
  return useMemo(() => (memberId ? badgesFor(badges, assignments, memberId, { viewer }) : []), [badges, assignments, viewer, memberId]);
}

/** Lookup used by search screens and cards: subject → held badge ids (visible, active badge types only). */
export function useBadgeLookup() {
  const badges = useBadges();
  const assignments = useBadgeAssignments();
  const isPaid = usePaidBusinessCheck();
  const businesses = useStore(businessStore);
  return useMemo(() => {
    const live = new Set(badges.filter((b) => b.active).map((b) => b.id));
    const bySubject = new Map<string, Set<string>>();
    const add = (subject: string, badgeId: string) => bySubject.set(subject, (bySubject.get(subject) ?? new Set()).add(badgeId));
    for (const a of assignments) {
      const subject = a.businessId ?? a.memberId;
      if (!subject || a.status !== "active" || a.hidden || !live.has(a.badgeId)) continue;
      add(subject, a.badgeId);
    }
    // Auto-awarded badges (e.g. "Verified Business" on paid plans) count too.
    for (const b of businesses) for (const id of autoBadgeIds(badges, isPaid(b.id))) if (live.has(id)) add(b.id, id);
    // How many listed (active) businesses hold each badge — for filter counts.
    const counts: Record<string, number> = {};
    for (const b of businesses) if (b.status === "active") for (const id of bySubject.get(b.id) ?? []) counts[id] = (counts[id] ?? 0) + 1;
    return {
      badges,
      /** Badge ids held by a business or member id. */
      idsFor: (subjectId: string): string[] => [...(bySubject.get(subjectId) ?? [])],
      counts,
    };
  }, [badges, assignments, isPaid, businesses]);
}

export { activeBadgeIds };
