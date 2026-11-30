"use client";

import { useCallback } from "react";
import { billingSummary, type BillingSummary } from "@/features/subscriptions/discounts";
import { useAllPlans } from "@/features/membership/hooks";
import { useStore } from "@/hooks/use-store";
import { todayISO } from "@/lib/date";
import { adjustmentStore, discountStore } from "@/services/discount-service";
import type { Subscription } from "@/types";

export const useDiscounts = () => useStore(discountStore);
export const useAdjustments = () => useStore(adjustmentStore);

/** What each subscription costs right now, with any running or upcoming discount. */
export function useBilling(): (sub: Subscription | undefined) => BillingSummary {
  const plans = useAllPlans();
  const discounts = useDiscounts();
  return useCallback(
    (sub) => billingSummary(plans.find((p) => p.id === sub?.planId), sub, discounts, todayISO(), plans.find((p) => p.id === sub?.scheduledPlanId)),
    [plans, discounts],
  );
}
