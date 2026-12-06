import type { Metadata } from "next";
import { PrintableReport } from "@/components/financial/printable-report";

export const metadata: Metadata = { title: "Financial Snapshot", robots: { index: false } };

/** Printable Financial Snapshot. "Save as PDF" in the browser's print dialog produces the PDF copy. */
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <PrintableReport id={id} />;
}
