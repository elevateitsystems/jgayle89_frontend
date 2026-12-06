"use client";

import { useMemo } from "react";
import { useBadgeAssignments } from "@/features/badges/hooks";
import { useBusinessRecords, useMemberRecords, useRegions, useTeams } from "@/features/members/hooks";
import { useAllPlans, useInvoices, useSubscriptions } from "@/features/membership/hooks";
import { discountAmount } from "@/features/subscriptions/discounts";
import { useDiscounts } from "@/features/subscriptions/hooks";
import { groupsAssignedTo } from "@/features/regions/rules";
import { useSession } from "@/hooks/use-session";
import { useStore } from "@/hooks/use-store";
import { isAdmin } from "@/lib/permissions";
import { sampleEngagement } from "@/lib/mock-data/region-analytics";
import { attributionStore, engagementStore, reportAccessStore, targetStore } from "@/services/analytics-service";
import { businessStore } from "@/services/business-service";
import { orderStore } from "@/services/marketplace-service";
import { appointmentStore } from "@/services/member-service";
import { userStore } from "@/services/user-service";
import type { Facts, PaymentFact, SubscriptionFact } from "@/features/regions/analytics";
import type { RegionalGroup, RegionReportKey } from "@/types";

let sampleCache: ReturnType<typeof sampleEngagement> | null = null;
const samples = () => (sampleCache ??= sampleEngagement());

/**
 * Flattens every store the analytics need into `Facts`. This is the one place that knows where each figure comes
 * from; with a backend the API returns the same shapes (ideally pre-aggregated).
 */
export function useRegionFacts(): Facts {
  const memberRecords = useMemberRecords();
  const businessRecords = useBusinessRecords();
  const users = useStore(userStore);
  const businesses = useStore(businessStore);
  const plans = useAllPlans();
  const subs = useSubscriptions();
  const discounts = useDiscounts();
  const invoices = useInvoices();
  const orders = useStore(orderStore);
  const appointments = useStore(appointmentStore);
  const assignments = useBadgeAssignments();
  const attribution = useStore(attributionStore);
  const live = useStore(engagementStore);

  return useMemo(() => {
    const acquired = new Map(attribution.map((a) => [a.id, a]));
    const userById = new Map(users.map((u) => [u.id, u]));
    const memberById = new Map(memberRecords.map((m) => [m.id, m]));
    const bizRecById = new Map(businessRecords.map((b) => [b.id, b]));
    const bizById = new Map(businesses.map((b) => [b.id, b]));
    const staffIdByName = new Map(users.filter((u) => u.role !== "user").map((u) => [u.name, u.id]));
    const subById = new Map(subs.map((s) => [s.id, s]));
    const homeState = (userId: string) => userById.get(userId)?.location?.state ?? memberById.get(userId)?.states[0] ?? "";
    const tierOf = (userId?: string, businessId?: string) => (businessId ? bizRecById.get(businessId)?.tier : userId ? memberById.get(userId)?.tiers[0] : undefined) ?? "Free";
    const stateOf = (userId?: string, businessId?: string) => (businessId ? bizById.get(businessId)?.state ?? "" : userId ? homeState(userId) : "");

    const members = memberRecords.map((m) => ({
      id: m.id, name: m.name, category: m.category, state: m.states[0] ?? "", states: m.states, tiers: m.tiers, joined: m.joined,
      acquiredBy: acquired.get(`member:${m.id}`)?.acquiredBy, maintainedBy: acquired.get(`member:${m.id}`)?.maintainedBy,
    }));

    const verified = new Map(assignments.filter((a) => a.badgeId === "badge_verified" && a.businessId && a.status === "active").map((a) => [a.businessId!, a]));
    const businessFacts = businessRecords.map((b) => {
      const v = verified.get(b.id);
      const at = acquired.get(`business:${b.id}`);
      const raw = bizById.get(b.id);
      return {
        id: b.id, name: b.name, state: b.state, tier: b.tier, added: b.added,
        createdBy: raw?.createdBy ?? at?.acquiredBy, updatedBy: raw?.updatedBy ?? at?.maintainedBy,
        verifiedOn: v?.verifiedOn, verifiedBy: v ? staffIdByName.get(v.verifiedBy) : undefined,
      };
    });

    const subscriptionFacts: SubscriptionFact[] = subs.flatMap((s) => {
      const plan = plans.find((p) => p.id === s.planId);
      if (!plan || plan.monthlyPrice === 0 || s.status === "trialing") return [];
      const price = s.cycle === "annual" ? plan.annualPrice : plan.monthlyPrice;
      const d = discounts.find((x) => x.subscriptionId === s.id && x.status === "active");
      const off = d ? discountAmount(d, price, s.cycle) : 0;
      const perMonth = (v: number) => (s.cycle === "annual" ? v / 12 : v);
      const isBiz = s.audience === "business";
      const subjectName = isBiz ? bizById.get(s.subjectId)?.name ?? s.subjectId : userById.get(s.subjectId)?.name ?? s.subjectId;
      const end = s.canceledOn ?? (s.status === "canceled" || s.status === "expired" ? s.renewsOn ?? undefined : undefined);
      return [{
        id: s.id, subjectId: s.subjectId, subjectName, stream: s.audience, state: stateOf(isBiz ? undefined : s.subjectId, isBiz ? s.subjectId : undefined),
        tier: plan.name, start: s.startedOn, end, listMonthly: perMonth(price), monthly: perMonth(price - off),
        acquiredBy: acquired.get(`${isBiz ? "business" : "member"}:${s.subjectId}`)?.acquiredBy,
      }];
    });

    const payments: PaymentFact[] = [
      ...invoices.map((i): PaymentFact => {
        const sub = i.subscriptionId ? subById.get(i.subscriptionId) : undefined;
        const stream = i.kind === "advertising" ? "sponsorship" : sub?.audience ?? (i.businessId ? "business" : (userById.get(i.userId)?.userType === "veteran" ? "veteran" : "civilian"));
        return {
          id: i.id, subjectId: i.businessId ?? i.userId, date: i.date, amount: i.amount, status: i.status, stream,
          state: stateOf(i.userId, i.businessId), tier: tierOf(i.userId, i.businessId),
          subjectName: i.businessId ? bizById.get(i.businessId)?.name ?? i.businessId : userById.get(i.userId)?.name ?? i.userId,
          discount: 0, soldBy: i.campaignId ? acquired.get(`campaign:${i.campaignId}`)?.acquiredBy : undefined,
        };
      }),
      ...orders
        .filter((o) => o.paymentStatus === "paid" || o.paymentStatus === "refunded")
        .map((o): PaymentFact => ({
          id: o.id, subjectId: o.businessId ?? o.buyerId, date: o.createdAt.slice(0, 10), amount: o.total, status: o.paymentStatus === "paid" ? "paid" : "refunded", stream: "services",
          state: stateOf(o.buyerId, o.businessId), tier: tierOf(o.buyerId, o.businessId), subjectName: o.buyerName, discount: o.discount,
        })),
    ];

    const appointmentFacts = appointments.map((a) => ({
      id: a.id, memberId: a.userId, date: a.date, status: a.status, staffId: a.assignedTo, state: homeState(a.userId), tier: tierOf(a.userId), memberName: userById.get(a.userId)?.name ?? a.userId,
    }));

    const engagement = [...samples(), ...live, ...orders.map((o) => ({ id: `ev_${o.id}`, kind: "service_purchase" as const, date: o.createdAt.slice(0, 10), userId: o.buyerId, state: undefined as string | undefined }))].map((e) => ({
      ...e, state: e.state ?? (e.userId ? homeState(e.userId) : ""), tier: tierOf(e.userId),
    }));

    return { members, businesses: businessFacts, subscriptions: subscriptionFacts, payments, appointments: appointmentFacts, engagement };
  }, [memberRecords, businessRecords, users, businesses, plans, subs, discounts, invoices, orders, appointments, assignments, attribution, live]);
}

export const useTargets = () => useStore(targetStore);
export const useAttribution = () => useStore(attributionStore);
export const useReportAccess = () => useStore(reportAccessStore);

export const ALL_REPORTS: RegionReportKey[] = ["overview", "trends", "revenue", "employees", "engagement", "targets"];
const DEFAULT_STAFF_REPORTS: RegionReportKey[] = ["overview", "trends", "employees", "engagement", "targets"];

/** The regions and report sections the signed-in person may see. Administrators see everything. */
export function useRegionAccess(): { regions: RegionalGroup[]; reports: RegionReportKey[]; all: boolean } {
  const user = useSession();
  const groups = useRegions();
  const teams = useTeams();
  const access = useReportAccess();
  return useMemo(() => {
    if (!user || isAdmin(user)) return { regions: groups, reports: ALL_REPORTS, all: true };
    const mine = access.find((a) => a.id === user.id);
    const regions = !mine || mine.regions === "assigned" ? groupsAssignedTo(user.id, groups, teams) : mine.regions === "all" ? groups : groups.filter((g) => (mine.regions as string[]).includes(g.id));
    return { regions, reports: mine?.reports ?? DEFAULT_STAFF_REPORTS, all: mine?.regions === "all" };
  }, [user, groups, teams, access]);
}
