import type { Metadata } from "next";
import { ResourcesAdmin } from "@/components/admin/resources-admin";

export const metadata: Metadata = { title: "Resources" };

export default function Page() {
  return <ResourcesAdmin />;
}
