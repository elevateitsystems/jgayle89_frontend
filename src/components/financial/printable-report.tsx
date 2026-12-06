"use client";

import { Printer } from "lucide-react";
import { usePathname } from "next/navigation";
import { AccessDenied } from "@/components/auth/access-gate";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useActionProgress, useFinancialCases, usePublishedSnapshots } from "@/features/financial/hooks";
import { useSession } from "@/hooks/use-session";
import { useHydrated } from "@/hooks/use-store";
import { hasPermission, isAdmin } from "@/lib/permissions";
import { canOpenCase } from "@/services/financial-service";
import { SnapshotReport } from "./snapshot-report";

/**
 * Print / PDF view of one published snapshot. Members can open only their own reports; staff need
 * `financial.export` and access to the member's case. The browser print dialog saves it as a PDF — a server-side
 * PDF renderer and stored file are a backend task (see docs).
 */
export function PrintableReport({ id }: { id: string }) {
  const user = useSession();
  const hydrated = useHydrated();
  const pathname = usePathname();
  const reports = usePublishedSnapshots();
  const cases = useFinancialCases();
  const progress = useActionProgress();
  if (!hydrated) return <div className="p-8"><Skeleton className="h-96 w-full" /></div>;
  if (!user) return <AccessDenied state="signed-out" pathname={pathname} variant="member" />;
  const report = reports.find((r) => r.id === id);
  const c = report && cases.find((x) => x.id === report.caseId);
  const own = report?.memberId === user.id;
  const staff = !!c && (isAdmin(user) || (hasPermission(user, "financial.export") && canOpenCase(user, c)));
  if (!report || (!own && !staff)) return <AccessDenied state="forbidden-permission" pathname={pathname} variant={own ? "member" : "staff"} />;
  return (
    <main className="mx-auto max-w-4xl bg-white p-6 sm:p-10 print:max-w-none print:p-0">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3 print:hidden">
        <p className="text-sm text-muted-foreground">Use “Save as PDF” in the print dialog to download.</p>
        <Button onClick={() => window.print()}><Printer /> Print or save as PDF</Button>
      </div>
      <header className="mb-6 border-b pb-4">
        <p className="text-xs font-semibold uppercase tracking-widest text-olive-800">Mission: SITREP</p>
        <h1 className="font-heading text-2xl font-semibold text-olive-950">Financial Snapshot</h1>
        <p className="text-sm text-muted-foreground">Report {report.id} · version {report.version}{report.status !== "published" ? ` · ${report.status}` : ""}</p>
      </header>
      <SnapshotReport report={report} statusOf={(a) => progress.find((p) => p.id === `${report.id}:${a.id}`)?.status ?? a.status} />
    </main>
  );
}
