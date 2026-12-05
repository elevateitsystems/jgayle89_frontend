import { Suspense } from "react";
import type { Metadata } from "next";
import { connection } from "next/server";
import { BenefitsClient } from "@/components/benefits/benefits-client";
import { Skeleton } from "@/components/ui/skeleton";
import { FeatureGate } from "@/components/features/feature-gate";
export const metadata: Metadata = {
  title: "Veteran Benefits",
  description: "Search federal and state veteran benefits by keyword, state and category, with links to official sources.",
};

export default async function BenefitsPage() {
  // Rendered per request: the content depends on the query string and on today\'s sample dates.
  await connection();
  return (
    <FeatureGate feature="benefits" serverRender>
      <Suspense fallback={<div className="container-page py-16"><Skeleton className="h-64 w-full" /></div>}>
        <BenefitsClient />
      </Suspense>
    </FeatureGate>
  );
}
