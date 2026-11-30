import type { Metadata } from "next";
import { RegionsAdmin } from "@/components/admin/regions-admin";

export const metadata: Metadata = { title: "Regional Groups" };

export default function Page() {
  return <RegionsAdmin />;
}
