import { Suspense } from "react";
import type { Metadata } from "next";
import { FeatureGate } from "@/components/features/feature-gate";
import { ResourcesPage } from "@/components/resources/resources-page";
import { Skeleton } from "@/components/ui/skeleton";

export const metadata: Metadata = {
  title: "Community Resources",
  description: "Free state, federal, nonprofit and food bank resources for veterans and their families, with Near Me search.",
};

export default function Page() {
  return (
    <FeatureGate feature="resources">
      <Suspense fallback={<div className="container-page py-16"><Skeleton className="h-64 w-full" /></div>}>
        <ResourcesPage />
      </Suspense>
    </FeatureGate>
  );
}
