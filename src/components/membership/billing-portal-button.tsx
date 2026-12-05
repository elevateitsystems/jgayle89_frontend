"use client";

import { useState } from "react";
import { ExternalLink, Info, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { createBillingPortalSession } from "@/services/payments-service";

/** Opens Stripe's billing portal (payment method, invoices). Placeholder until Stripe is connected. */
export function BillingPortalButton({ subscriptionId, label = "Update payment method", variant = "outline" }: { subscriptionId: string; label?: string; variant?: "outline" | "default" }) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function open() {
    setBusy(true);
    try {
      const result = await createBillingPortalSession(subscriptionId);
      if (result.status === "redirect") window.location.assign(result.url);
      else setMessage(result.message);
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "The billing portal couldn't be opened.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <Button type="button" variant={variant} onClick={open} disabled={busy}>
        {busy ? <Loader2 className="animate-spin" /> : <ExternalLink />} {label}
      </Button>
      <Dialog open={!!message} onOpenChange={(o) => !o && setMessage(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Billing portal not connected</DialogTitle>
            <DialogDescription>Payment methods and invoices are managed in Stripe&apos;s secure portal.</DialogDescription>
          </DialogHeader>
          <p className="flex items-start gap-2 rounded-md border border-brass/40 bg-brass-soft px-3 py-2.5 text-sm text-sand-700">
            <Info className="mt-0.5 size-4 shrink-0" aria-hidden /> {message}
          </p>
          <DialogFooter><Button variant="outline" onClick={() => setMessage(null)}>Close</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
