import type { Metadata } from "next";
import { CaseWorkspace } from "@/components/admin/financial/case-workspace";

export const metadata: Metadata = { title: "Financial Snapshot case" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <CaseWorkspace id={id} />;
}
