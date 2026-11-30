import { daysFromToday } from "../date.ts";
import { subscriptions } from "./subscriptions.ts";
import type { SubscriptionAdjustment, SubscriptionDiscount } from "../../types/index.ts";

/** DEMO DATA — two discounts already applied, including "one month free" for a Business Pro member. */
const renews = (id: string) => subscriptions.find((s) => s.id === id)?.renewsOn ?? daysFromToday(30);

const base = { status: "active", appliedById: "usr_001", appliedByName: "Demo Admin" } as const;

export const subscriptionDiscounts: SubscriptionDiscount[] = [
  { ...base, id: "dsc_001", subscriptionId: "sub_007", label: "One month free", type: "free_months", value: 1, duration: "next_payment", firstChargeOn: renews("sub_007"), reason: "Thank-you for hosting a community event.", appliedAt: `${daysFromToday(-6)}T16:20:00Z` },
  { ...base, id: "dsc_002", subscriptionId: "sub_001", label: "Welcome back: 25% off", type: "percent", value: 25, duration: "cycles", cycles: 3, firstChargeOn: renews("sub_001"), reason: "Returning member offer.", appliedAt: `${daysFromToday(-12)}T14:05:00Z` },
];

export const subscriptionAdjustments: SubscriptionAdjustment[] = subscriptionDiscounts.map((d) => ({
  id: `adj_${d.id}`, subscriptionId: d.subscriptionId, action: "discount_applied", actorId: d.appliedById, actorName: d.appliedByName, at: d.appliedAt,
  summary: d.id === "dsc_001" ? "One month free · next payment only" : "25% off · 3 billing cycles",
}));
