"use client";

import { useState } from "react";
import { Download, ReceiptText } from "lucide-react";
import { DataTable, type Column } from "@/components/dashboard/data-table";
import { InvoiceStatusPill } from "@/components/dashboard/status-pill";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { formatPrice } from "@/features/membership/access";
import { formatDate } from "@/lib/date";
import type { Invoice } from "@/types";

/**
 * Billing history. Receipts open as clearly labelled samples; once Stripe is connected they come from
 * Stripe-hosted invoice URLs (`reference` holds the Stripe invoice / payment-intent id).
 */
export function BillingHistory({ invoices, showKind = false, loading }: { invoices: Invoice[]; showKind?: boolean; loading?: boolean }) {
  const [receipt, setReceipt] = useState<Invoice | null>(null);
  const columns: Column<Invoice>[] = [
    { id: "date", header: "Date", sort: (i) => i.date, cell: (i) => <span className="whitespace-nowrap">{formatDate(i.date)}</span> },
    {
      id: "desc",
      header: "Description",
      cell: (i) => (
        <span className="block sm:min-w-40">
          <span className="block font-medium text-olive-950">{i.description}</span>
          {showKind && <span className="block text-xs capitalize text-muted-foreground">{i.kind}</span>}
        </span>
      ),
    },
    { id: "amount", header: "Amount", sort: (i) => i.amount, cell: (i) => <span className="tabular-nums">{formatPrice(i.amount)}</span> },
    { id: "status", header: "Status", cell: (i) => <InvoiceStatusPill status={i.status} /> },
    {
      id: "receipt",
      header: "Receipt",
      srOnlyHeader: true,
      // A receipt exists once money has moved.
      cell: (i) => (i.status === "paid" || i.status === "refunded" ? (
        <Button variant="ghost" size="sm" onClick={() => setReceipt(i)} aria-label={`View receipt for ${i.description}, ${formatDate(i.date)}`}>
          <ReceiptText /> <span className="hidden sm:inline">Receipt</span>
        </Button>
      ) : <span className="text-xs text-muted-foreground">Not available</span>),
    },
  ];

  return (
    <>
    <ReceiptDialog invoice={receipt} onClose={() => setReceipt(null)} />
    <DataTable
      rows={invoices}
      columns={columns}
      rowKey={(i) => i.id}
      label="Billing history"
      loading={loading}
      pageSize={6}
      defaultSort={{ id: "date", dir: "desc" }}
      search={{ placeholder: "Search billing history", text: (i) => `${i.description} ${i.kind} ${i.status}` }}
      empty={{ title: "No payments yet", description: "Charges for paid plans and advertising will appear here." }}
    />
    </>
  );
}

function ReceiptDialog({ invoice: i, onClose }: { invoice: Invoice | null; onClose: () => void }) {
  function download() {
    if (!i) return;
    const text = ["Mission: SITREP — SAMPLE RECEIPT (demo, not a tax document)", "", `Receipt: ${i.id}`, `Date: ${formatDate(i.date)}`, `Description: ${i.description}`, `Amount: ${formatPrice(i.amount)}`, `Status: ${i.status}`, `Reference: ${i.reference}`].join("\n");
    const url = URL.createObjectURL(new Blob([text], { type: "text/plain" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `sample-receipt-${i.id}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  }
  return (
    <Dialog open={!!i} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Sample receipt</DialogTitle>
          <DialogDescription>Demo data. Official receipts and invoices will come from Stripe once billing is connected.</DialogDescription>
        </DialogHeader>
        {i && (
          <dl className="divide-y divide-sand-200 rounded-md border bg-white text-sm">
            {[["Receipt", i.id], ["Date", formatDate(i.date)], ["Description", i.description], ["Amount", formatPrice(i.amount)], ["Status", i.status], ["Reference", i.reference]].map(([k, v]) => (
              <div key={k} className="flex justify-between gap-4 px-3 py-2"><dt className="text-muted-foreground">{k}</dt><dd className="min-w-0 break-all text-right font-medium">{v}</dd></div>
            ))}
          </dl>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Close</Button>
          <Button onClick={download}><Download /> Download sample</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
