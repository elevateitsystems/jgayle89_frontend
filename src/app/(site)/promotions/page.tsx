import type { Metadata } from "next";
import { connection } from "next/server";
import { PromotionsClient } from "@/components/promotions/promotions-client";
import { FeatureGate } from "@/components/features/feature-gate";
export const metadata: Metadata = { title: "Promotions" };

export default async function Page() {
  // Rendered per request: the content depends on the query string and on today\'s sample dates.
  await connection();
  return (
    <FeatureGate feature="promotions" serverRender>
      <PromotionsClient />
    </FeatureGate>
  );
}
