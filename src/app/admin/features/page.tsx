import type { Metadata } from "next";
import { FeatureVisibilityAdmin } from "@/components/admin/feature-visibility-admin";

export const metadata: Metadata = { title: "Feature Visibility" };

export default function Page() {
  return <FeatureVisibilityAdmin />;
}
