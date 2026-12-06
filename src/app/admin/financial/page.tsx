import { Suspense } from "react";
import type { Metadata } from "next";
import { FinancialAdmin } from "@/components/admin/financial/financial-admin";

export const metadata: Metadata = { title: "Financial Snapshots" };

export default function Page() {
  return (
    <Suspense>
      <FinancialAdmin />
    </Suspense>
  );
}
