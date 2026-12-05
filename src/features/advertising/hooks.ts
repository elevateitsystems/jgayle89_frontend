"use client";

import { useMemo } from "react";
import { useHydrated, useStore } from "@/hooks/use-store";
import { useFeatureAccess } from "@/hooks/use-features";
import { canUseFeature } from "@/lib/site-features";
import { liveCampaigns, ofKind } from "@/features/advertising/rules";
import { todayISO } from "@/lib/date";
import { adProductStore, campaignStore, creditStore } from "@/services/ad-service";
import { promotionAssignmentStore, sponsorshipAssignmentStore, sponsorshipRequestStore } from "@/services/sponsorship-service";
import type { AdProduct } from "@/types";

export function useAdProducts() {
  return useStore(adProductStore);
}
export function useCampaigns() {
  return useStore(campaignStore);
}
export function useCredits() {
  return useStore(creditStore);
}

export function useSponsorshipRequests() {
  return useStore(sponsorshipRequestStore);
}

export function useSponsorshipAssignments() {
  return useStore(sponsorshipAssignmentStore);
}

export function usePromotionAssignments() {
  return useStore(promotionAssignmentStore);
}

/**
 * Campaigns that are live right now, paired with their product. Every public placement reads this,
 * and every public placement must show the product's `label` ("Sponsored" / "Advertisement").
 */
export function useLiveCampaigns() {
  const campaigns = useCampaigns();
  const products = useAdProducts();
  const sponsorships = useFeatureAccess("sponsorships");
  // Switching the Sponsorships feature off also takes sponsorship placements off the public site.
  const showSponsorships = canUseFeature(sponsorships);
  // Which campaigns are live depends on today's date, so placements are added once running in the browser.
  const hydrated = useHydrated();
  return useMemo(
    () => (hydrated ? liveCampaigns(campaigns, showSponsorships ? products : products.filter((p) => p.family !== "sponsorship"), todayISO()) : []),
    [campaigns, products, showSponsorships, hydrated],
  );
}

export function useLiveCampaignsOfKind(kind: AdProduct["kind"]) {
  const live = useLiveCampaigns();
  return useMemo(() => ofKind(live, kind), [live, kind]);
}
