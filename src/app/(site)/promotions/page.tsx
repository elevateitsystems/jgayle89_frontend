import type { Metadata } from "next";
import { PromotionsClient } from "@/components/promotions/promotions-client";
import { FeatureGate } from "@/components/features/feature-gate";
export const metadata: Metadata = { title: "Promotions" };

export default function Page() {
  return (
    <FeatureGate feature="promotions">
      <PromotionsClient />
    </FeatureGate>
  );
}
