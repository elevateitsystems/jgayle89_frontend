"use client";

import { useMemo } from "react";
import { useSimulatedLoading, useStore } from "@/hooks/use-store";
import { todayISO } from "@/lib/date";
import { promotionStore } from "@/services/marketplace-service";

/** Approved, active promotions running today. Dates are relative sample data, so they load in the browser. */
export function useLivePromotions() {
  const all = useStore(promotionStore);
  const loading = useSimulatedLoading(450, { dateRelative: true });
  const promotions = useMemo(() => {
    const today = todayISO();
    return all.filter((p) => p.active && p.approval === "approved" && p.startsOn <= today && (!p.endsOn || p.endsOn >= today));
  }, [all]);
  return { promotions, loading };
}
