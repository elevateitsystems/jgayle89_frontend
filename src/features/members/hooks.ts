"use client";

import { useMemo } from "react";
import { useBadgeLookup } from "@/features/badges/hooks";
import type { BusinessRecord, MemberRecord } from "@/features/members/search";
import { resolvePlan } from "@/features/membership/access";
import { useAllPlans, useSubscriptions } from "@/features/membership/hooks";
import { useStore } from "@/hooks/use-store";
import { businessStore } from "@/services/business-service";
import { regionStore, teamStore } from "@/services/region-service";
import { userStore } from "@/services/user-service";

export const useRegions = () => useStore(regionStore);
export const useTeams = () => useStore(teamStore);

/** Every registered member flattened for search: tier, states and badges are gathered from their own stores. */
export function useMemberRecords(): MemberRecord[] {
  const users = useStore(userStore);
  const businesses = useStore(businessStore);
  const plans = useAllPlans();
  const subs = useSubscriptions();
  const { idsFor } = useBadgeLookup();
  return useMemo(
    () =>
      users
        .filter((u) => u.role === "user")
        .map((u) => {
          const category = u.userType ?? "civilian";
          const owned = category === "business_owner" ? businesses.filter((b) => b.ownerId === u.id) : [];
          const tiers = category === "business_owner"
            ? owned.map((b) => resolvePlan(plans, subs, "business", b.id)?.name ?? "Free")
            : [resolvePlan(plans, subs, category, u.id)?.name ?? "Free"];
          return {
            id: u.id, name: u.name, email: u.email, category,
            tiers: [...new Set(tiers.length ? tiers : ["Free"])],
            states: [...new Set([...(u.location ? [u.location.state] : []), ...owned.map((b) => b.state)])],
            joined: u.createdAt, status: u.status, dob: u.dob, birthdayOptIn: !!u.birthdayOptIn,
            badgeIds: idsFor(u.id),
          };
        }),
    [users, businesses, plans, subs, idsFor],
  );
}

/** Every business listing flattened for search. */
export function useBusinessRecords(): BusinessRecord[] {
  const businesses = useStore(businessStore);
  const plans = useAllPlans();
  const subs = useSubscriptions();
  const { idsFor } = useBadgeLookup();
  return useMemo(
    () =>
      businesses.map((b) => ({
        id: b.id, name: b.name, email: b.email, city: b.city, state: b.state,
        tier: resolvePlan(plans, subs, "business", b.id)?.name ?? "Free",
        categoryIds: [b.category, ...(b.secondaryCategories ?? []), ...(b.subcategories ?? [])],
        added: b.createdAt, status: b.status, badgeIds: idsFor(b.id),
      })),
    [businesses, plans, subs, idsFor],
  );
}
