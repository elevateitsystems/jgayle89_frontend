import type { Metadata } from "next";
import { FeatureGate } from "@/components/features/feature-gate";
import { ResourceDetail } from "@/components/resources/resource-detail";

export const metadata: Metadata = { title: "Resource" };

export default async function Page({ params }: PageProps<"/resources/[id]">) {
  const { id } = await params;
  return (
    <FeatureGate feature="resources">
      <ResourceDetail id={id} />
    </FeatureGate>
  );
}
