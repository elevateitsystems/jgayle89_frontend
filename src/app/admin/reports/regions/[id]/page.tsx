import { Suspense } from "react";
import type { Metadata } from "next";
import { RegionPerformance } from "@/components/admin/region-analytics/region-performance";

export const metadata: Metadata = { title: "Regional performance" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <Suspense>
      <RegionPerformance id={id} />
    </Suspense>
  );
}
