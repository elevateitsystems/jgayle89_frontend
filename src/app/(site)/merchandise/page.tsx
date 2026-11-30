import type { Metadata } from "next";
import { FeatureGate } from "@/components/features/feature-gate";
import { MerchandiseCatalog } from "@/components/merchandise/merchandise-catalog";

export const metadata: Metadata = { title: "Merchandise" };

export default function Page() {
  return (
    <FeatureGate feature="merchandise">
      <MerchandiseCatalog />
    </FeatureGate>
  );
}
