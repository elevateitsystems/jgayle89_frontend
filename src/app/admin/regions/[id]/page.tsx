import type { Metadata } from "next";
import { RegionDetail } from "@/components/admin/region-detail";

export const metadata: Metadata = { title: "Regional group" };

export default async function Page({ params }: PageProps<"/admin/regions/[id]">) {
  const { id } = await params;
  return <RegionDetail id={id} />;
}
