"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { PriceBreakdown } from "./billing-overview";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import { formatPrice } from "@/features/membership/access";
import { DURATION_LABEL, billingSummary, describeDiscount, discountIssues, normalizeDiscount, type DiscountInput } from "@/features/subscriptions/discounts";
import { useDiscounts } from "@/features/subscriptions/hooks";
import { useSession } from "@/hooks/use-session";
import { todayISO } from "@/lib/date";
import { cn } from "@/lib/utils";
import { discountService } from "@/services/discount-service";
import type { DiscountDuration, DiscountType, MembershipPlan, Subscription } from "@/types";

const PRESETS: { id: string; label: string; type: DiscountType; value: string }[] = [
  { id: "p10", label: "10% off", type: "percent", value: "10" },
  { id: "p25", label: "25% off", type: "percent", value: "25" },
  { id: "p50", label: "50% off", type: "percent", value: "50" },
  { id: "free", label: "One month free", type: "free_months", value: "1" },
  { id: "amount", label: "Dollar amount off", type: "amount", value: "" },
  { id: "percent", label: "Custom percentage", type: "percent", value: "" },
  { id: "price", label: "Custom price", type: "custom_price", value: "" },
];

const VALUE_LABEL: Record<DiscountType, string> = { percent: "Percentage off", amount: "Dollars off each discounted charge", free_months: "Free months", custom_price: "Price per discounted charge ($)" };

export function DiscountDialog({ sub, plan, accountName, onClose }: { sub: Subscription | null; plan: MembershipPlan | undefined; accountName: string; onClose: () => void }) {
  return (
    <Dialog open={!!sub && !!plan} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-lg">
        {sub && plan && <DiscountForm key={sub.id} sub={sub} plan={plan} accountName={accountName} onClose={onClose} />}
      </DialogContent>
    </Dialog>
  );
}

function DiscountForm({ sub, plan, accountName, onClose }: { sub: Subscription; plan: MembershipPlan; accountName: string; onClose: () => void }) {
  const admin = useSession();
  const existing = useDiscounts().find((d) => d.subscriptionId === sub.id && d.status === "active");
  const regular = sub.cycle === "annual" ? plan.annualPrice : plan.monthlyPrice;
  const today = todayISO();
  const [preset, setPreset] = useState("p10");
  const [value, setValue] = useState("10");
  const [duration, setDuration] = useState<DiscountDuration>("next_payment");
  const [cycles, setCycles] = useState("3");
  const [startsOn, setStartsOn] = useState(today);
  const [endsOn, setEndsOn] = useState("");
  const [label, setLabel] = useState("");
  const [reason, setReason] = useState("");
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const chosen = PRESETS.find((p) => p.id === preset)!;
  const fixedValue = ["p10", "p25", "p50"].includes(preset);
  const freeMonths = chosen.type === "free_months";

  const input: DiscountInput = { type: chosen.type, value: value.trim() === "" ? NaN : Number(value), duration, cycles: Number(cycles), startsOn, endsOn, label, reason };
  const issues = discountIssues(input, regular, sub.cycle, today);
  const valid = Object.keys(issues).length === 0;
  // Preview the result exactly as the subscription table and the member would see it.
  const preview = valid && sub.renewsOn
    ? billingSummary(plan, sub, [{ ...normalizeDiscount(input, sub.cycle), id: "preview", subscriptionId: sub.id, label: label.trim() || describeDiscount(normalizeDiscount(input, sub.cycle)), firstChargeOn: sub.renewsOn, status: "active", appliedById: "", appliedByName: "", appliedAt: "" }], today)
    : null;
  const show = (k: keyof typeof issues) => (tried || (k === "value" && value !== "") ? issues[k] : undefined);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setTried(true);
    if (!valid || !admin) return;
    setBusy(true);
    try {
      const d = await discountService.apply(sub, plan, input, admin, accountName);
      toast.success("Discount applied", { description: `${d.label} for ${accountName}` });
      onClose();
    } catch (err) {
      toast.error("Couldn't apply the discount", { description: err instanceof Error ? err.message : undefined });
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle>Discount for {accountName}</DialogTitle>
        <DialogDescription>{plan.name} · {formatPrice(regular)} / {sub.cycle === "annual" ? "year" : "month"}{existing ? ` · replaces “${existing.label}”` : ""}</DialogDescription>
      </DialogHeader>
      <form id="discount-form" onSubmit={submit} noValidate className="space-y-4">
        <fieldset>
          <legend className="mb-2 text-sm font-medium text-olive-950">Discount</legend>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {PRESETS.map((p) => (
              <label key={p.id} className={cn("flex min-h-11 cursor-pointer items-center justify-center rounded-md border bg-white px-2 py-1.5 text-center text-sm font-medium has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-ring/50", preset === p.id ? "border-olive-700 bg-olive-700 text-white" : "border-input hover:bg-sand-100")}>
                <input type="radio" name="preset" className="sr-only" checked={preset === p.id} onChange={() => { setPreset(p.id); setValue(p.value); setTried(false); }} />
                {p.label}
              </label>
            ))}
          </div>
        </fieldset>
        {!fixedValue && (
          <FormField label={VALUE_LABEL[chosen.type]} htmlFor="dc-value" error={show("value")} required>
            <Input id="dc-value" type="number" inputMode="decimal" min={0} step={freeMonths ? 1 : "0.01"} value={value} onChange={(e) => setValue(e.target.value)} aria-invalid={!!show("value")} />
          </FormField>
        )}
        {freeMonths ? (
          <p className="rounded-md bg-sand-100 px-3 py-2 text-sm text-sand-700">{sub.cycle === "monthly" ? "Applies to the next monthly charge(s), one per free month." : "Annual plan: the free month(s) come off the next annual payment, pro-rated."}</p>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label="Applies to" htmlFor="dc-duration" className="sm:col-span-2">
              <NativeSelect id="dc-duration" value={duration} onChange={(e) => setDuration(e.target.value as DiscountDuration)}>
                {(Object.keys(DURATION_LABEL) as DiscountDuration[]).map((k) => <option key={k} value={k}>{DURATION_LABEL[k]}</option>)}
              </NativeSelect>
            </FormField>
            {duration === "cycles" && <FormField label="Number of billing cycles" htmlFor="dc-cycles" error={show("cycles")} required><Input id="dc-cycles" type="number" min={1} max={36} value={cycles} onChange={(e) => setCycles(e.target.value)} /></FormField>}
            {duration === "period" && (
              <>
                <FormField label="Period starts" htmlFor="dc-start" error={show("startsOn")} required><Input id="dc-start" type="date" value={startsOn} onChange={(e) => setStartsOn(e.target.value)} /></FormField>
                <FormField label="Period ends" htmlFor="dc-end" error={show("endsOn")} required><Input id="dc-end" type="date" min={startsOn || today} value={endsOn} onChange={(e) => setEndsOn(e.target.value)} /></FormField>
              </>
            )}
          </div>
        )}
        <FormField label="Name shown to the member" htmlFor="dc-label" error={show("label")} hint="Optional. Defaults to the discount, e.g. “25% off”."><Input id="dc-label" value={label} onChange={(e) => setLabel(e.target.value)} /></FormField>
        <FormField label="Internal note" htmlFor="dc-reason" hint="Optional. Never shown to the member."><Textarea id="dc-reason" rows={2} value={reason} onChange={(e) => setReason(e.target.value)} /></FormField>
        <div aria-live="polite">
          <p className="mb-1.5 text-sm font-medium text-olive-950">Preview</p>
          {preview?.discount ? <PriceBreakdown billing={preview} cycle={sub.cycle} /> : <p className="rounded-md border border-dashed px-3 py-3 text-sm text-muted-foreground">{preview ? "No upcoming charge falls inside that period." : "Complete the fields above to preview the new price."}</p>}
        </div>
        <p className="text-xs text-muted-foreground">Demo only: Stripe isn&apos;t connected, so nothing changes on a real invoice.</p>
      </form>
      <DialogFooter>
        <Button variant="outline" onClick={onClose} disabled={busy}>Cancel</Button>
        <Button type="submit" form="discount-form" disabled={busy}>{busy ? <><Loader2 className="animate-spin" /> Applying…</> : "Apply discount"}</Button>
      </DialogFooter>
    </>
  );
}
