"use client";

import { AdminBusinessLink, AdminMemberLink } from "@/components/admin/entity-links";
import { useMemo, useState } from "react";
import { Info, Loader2, MoreHorizontal, ReceiptText, Repeat, Tag, TagsIcon, XCircle } from "lucide-react";
import { toast } from "sonner";
import { PriceBreakdown } from "./billing-overview";
import { DiscountDialog } from "./discount-dialog";
import { SubscriptionStatusBadge } from "./subscription-summary";
import { PageHeader } from "@/components/admin/page-header";
import { ConfirmDialog } from "@/components/dashboard/confirm-dialog";
import { DataTable, type Column } from "@/components/dashboard/data-table";
import { Panel } from "@/components/dashboard/panel";
import { InvoiceStatusPill, StatusPill } from "@/components/dashboard/status-pill";
import type { FilterChip } from "@/components/shared/active-filters";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { FormField } from "@/components/ui/form-field";
import { NativeSelect } from "@/components/ui/native-select";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { formatPrice, plansFor } from "@/features/membership/access";
import { useAllPlans, useInvoices, useSubscriptions } from "@/features/membership/hooks";
import { describeDiscount, describeDuration, discountState } from "@/features/subscriptions/discounts";
import { useAdjustments, useBilling, useDiscounts } from "@/features/subscriptions/hooks";
import { useBusinesses } from "@/hooks/use-businesses";
import { useSession } from "@/hooks/use-session";
import { useStore } from "@/hooks/use-store";
import { formatDate, todayISO } from "@/lib/date";
import { AUDIENCE_LABEL } from "@/lib/mock-data/membership";
import { discountService } from "@/services/discount-service";
import { subscriptionService } from "@/services/membership-service";
import { userStore } from "@/services/user-service";
import type { BillingCycle, PlanAudience, Subscription, SubscriptionAdjustment, SubscriptionStatus } from "@/types";

const when = (iso: string) => `${formatDate(iso.slice(0, 10))} ${iso.slice(11, 16)} UTC`;

/** Admin → Subscriptions: prices, discounts and billing for every member and business subscription. */
export function SubscriptionsAdmin() {
  const admin = useSession();
  const subs = useSubscriptions();
  const plans = useAllPlans();
  const users = useStore(userStore);
  const { businesses } = useBusinesses();
  const adjustments = useAdjustments();
  const billingFor = useBilling();
  const [audience, setAudience] = useState<"" | PlanAudience>("");
  const [status, setStatus] = useState<"" | SubscriptionStatus>("");
  const [withDiscount, setWithDiscount] = useState<"" | "yes" | "no">("");
  const [assign, setAssign] = useState<Subscription | null>(null);
  const [cancelling, setCancelling] = useState<Subscription | null>(null);
  const [discounting, setDiscounting] = useState<Subscription | null>(null);
  const [removing, setRemoving] = useState<Subscription | null>(null);
  const [detailId, setDetailId] = useState<string | null>(null);

  const subjectName = (s: Subscription) => (s.audience === "business" ? businesses.find((b) => b.id === s.subjectId)?.name : users.find((u) => u.id === s.subjectId)?.name) ?? s.subjectId;
  const ownerName = (s: Subscription) => users.find((u) => u.id === s.ownerId)?.name ?? "—";
  const planOf = (id: string) => plans.find((p) => p.id === id);
  const planName = (id: string) => planOf(id)?.name ?? id;
  const rows = useMemo(
    () => subs.filter((s) => (!audience || s.audience === audience) && (!status || s.status === status) && (!withDiscount || !!billingFor(s).discount === (withDiscount === "yes"))),
    [subs, audience, status, withDiscount, billingFor],
  );
  const discountedCount = subs.filter((s) => billingFor(s).discount).length;

  const mrr = useMemo(
    () => subs.filter((s) => s.status === "active" || s.status === "past_due").reduce((n, s) => {
      const p = plans.find((x) => x.id === s.planId);
      return n + (p ? (s.cycle === "annual" ? p.annualPrice / 12 : p.monthlyPrice) : 0);
    }, 0),
    [subs, plans],
  );

  const chips: FilterChip[] = [
    ...(audience ? [{ key: "audience", label: AUDIENCE_LABEL[audience], clear: () => setAudience("") }] : []),
    ...(status ? [{ key: "status", label: status.replace("_", " "), clear: () => setStatus("") }] : []),
    ...(withDiscount ? [{ key: "discount", label: withDiscount === "yes" ? "With a discount" : "Without a discount", clear: () => setWithDiscount("") }] : []),
  ];

  const canDiscount = (s: Subscription) => { const b = billingFor(s); return b.regular > 0 && !!b.nextChargeOn; };

  const columns: Column<Subscription>[] = [
    { id: "subject", header: "Account", sort: (s) => subjectName(s), cell: (s) => {
      const b = billingFor(s);
      return (
        <span className="block sm:max-w-[14rem]">
          <span className="block truncate">{s.audience === "business" ? <AdminBusinessLink businessId={s.subjectId} name={subjectName(s)} /> : <AdminMemberLink userId={s.subjectId} name={subjectName(s)} />}</span>
          <span className="block truncate text-xs text-muted-foreground">{AUDIENCE_LABEL[s.audience]}{s.audience === "business" ? <> · <AdminMemberLink userId={s.ownerId} name={ownerName(s)} className="font-medium" /></> : ""}</span>
          {b.discount && <span className="mt-1 flex items-center gap-1 text-xs font-semibold text-sand-700 @max-xl:hidden @min-[68rem]:hidden"><Tag className="size-3 shrink-0" aria-hidden /><span className="truncate">{describeDiscount(b.discount)} · next {formatPrice(b.next)}</span></span>}
        </span>
      );
    } },
    { id: "plan", header: "Plan", hideBelow: "sm", sort: (s) => planName(s.planId), cell: (s) => <span>{planName(s.planId)}{s.scheduledPlanId && <span className="block text-xs text-muted-foreground">→ {planName(s.scheduledPlanId)} at renewal</span>}</span> },
    { id: "price", header: "Original", hideBelow: "md", sort: (s) => billingFor(s).regular, cell: (s) => { const b = billingFor(s); return b.regular ? <span className="whitespace-nowrap tabular-nums">{formatPrice(b.regular)} / {s.cycle === "annual" ? "yr" : "mo"}</span> : "—"; } },
    { id: "discount", header: "Discount", hideBelow: "xl", cell: (s) => { const b = billingFor(s); return b.discount ? <span className="block max-w-[11rem]"><span className="block truncate font-medium">{describeDiscount(b.discount)}</span><span className="block truncate text-xs text-muted-foreground">{b.state === "scheduled" ? "Scheduled" : describeDuration(b.discount)}</span></span> : <span className="text-muted-foreground">—</span>; } },
    { id: "adjusted", header: "Next charge", hideBelow: "lg", sort: (s) => billingFor(s).next, cell: (s) => { const b = billingFor(s); return b.nextChargeOn ? <span className={b.off > 0 ? "font-semibold tabular-nums text-olive-950" : "tabular-nums"}>{formatPrice(b.next)}<span className="block whitespace-nowrap text-xs font-normal text-muted-foreground">{formatDate(b.nextChargeOn)}</span></span> : <span className="text-muted-foreground">—</span>; } },
    { id: "expires", header: "Discount ends", hideBelow: "2xl", cell: (s) => { const b = billingFor(s); return <span className="whitespace-nowrap text-muted-foreground">{!b.discount ? "—" : b.expiresOn ? formatDate(b.expiresOn) : "No end date"}</span>; } },
    { id: "status", header: "Status", hideBelow: "sm", sort: (s) => s.status, cell: (s) => <SubscriptionStatusBadge subscription={s} /> },
    {
      id: "act", header: "Actions", srOnlyHeader: true,
      cell: (s) => {
        const discount = billingFor(s).discount;
        return (
          <DropdownMenu>
            <DropdownMenuTrigger render={<Button variant="ghost" size="icon-sm" aria-label={`Actions for ${subjectName(s)}`} />}><MoreHorizontal /></DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-60">
              <DropdownMenuItem disabled={!canDiscount(s)} onClick={() => setDiscounting(s)}><Tag /> {discount ? "Replace discount" : "Apply discount or promotion"}</DropdownMenuItem>
              {discount && <DropdownMenuItem onClick={() => setRemoving(s)}><TagsIcon /> Remove discount</DropdownMenuItem>}
              <DropdownMenuItem onClick={() => setDetailId(s.id)}><ReceiptText /> Billing details &amp; history</DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={() => setAssign(s)}><Repeat /> Change plan (no payment)</DropdownMenuItem>
              <DropdownMenuItem variant="destructive" disabled={s.status === "canceled"} onClick={() => setCancelling(s)}><XCircle /> Cancel now</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        );
      },
    },
  ];

  const removingDiscount = removing ? billingFor(removing).discount : undefined;
  const subName = (id: string) => { const s = subs.find((x) => x.id === id); return s ? subjectName(s) : id; };

  return (
    <>
      <PageHeader title="Subscriptions" description="Every member and business subscription, including discounts and billing. Customers upgrade through Stripe Checkout; administrators can adjust a subscription here." />
      <p className="mb-6 flex items-start gap-2 rounded-md border border-sand-300 bg-sand-100 px-3 py-2.5 text-sm text-sand-700"><Info className="mt-0.5 size-4 shrink-0" aria-hidden /> <span><strong className="font-semibold">Stripe sync: not connected.</strong> Discounts and plan changes update this demo only. Connecting billing will require every adjustment to be created in Stripe.</span></p>
      <dl className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-5">
        {[["Subscriptions", subs.length], ["Active", subs.filter((s) => s.status === "active").length], ["Past due", subs.filter((s) => s.status === "past_due").length], ["With a discount", discountedCount], ["Est. monthly recurring (list)", formatPrice(Math.round(mrr))]].map(([k, v]) => (
          <div key={k as string} className="rounded-lg border bg-card p-4 shadow-card"><dt className="text-xs font-medium text-muted-foreground">{k}</dt><dd className="mt-1 font-heading text-3xl font-semibold tabular-nums text-olive-950">{v}</dd></div>
        ))}
      </dl>
      <DataTable
        rows={rows}
        columns={columns}
        rowKey={(s) => s.id}
        label="Subscriptions"
        pageSize={10}
        defaultSort={{ id: "subject", dir: "asc" }}
        search={{ placeholder: "Search by account or plan", text: (s) => `${subjectName(s)} ${ownerName(s)} ${planName(s.planId)}` }}
        filters={
          <>
            <NativeSelect aria-label="Filter by audience" value={audience} onChange={(e) => setAudience(e.target.value as typeof audience)} className="w-44">
              <option value="">All audiences</option>
              {(Object.keys(AUDIENCE_LABEL) as PlanAudience[]).map((a) => <option key={a} value={a}>{AUDIENCE_LABEL[a]}</option>)}
            </NativeSelect>
            <NativeSelect aria-label="Filter by status" value={status} onChange={(e) => setStatus(e.target.value as typeof status)} className="w-40">
              <option value="">All statuses</option>
              {(["active", "past_due", "trialing", "canceled", "expired"] as const).map((s) => <option key={s} value={s}>{s.replace("_", " ")}</option>)}
            </NativeSelect>
            <NativeSelect aria-label="Filter by discount" value={withDiscount} onChange={(e) => setWithDiscount(e.target.value as typeof withDiscount)} className="w-44">
              <option value="">Any discount state</option><option value="yes">With a discount</option><option value="no">Without a discount</option>
            </NativeSelect>
          </>
        }
        activeFilters={chips}
        noMatches={{ onClear: () => { setAudience(""); setStatus(""); setWithDiscount(""); } }}
        empty={{ title: "No subscriptions", description: "Paid plans will appear here." }}
      />

      <Panel title="Adjustment history" subtitle="Who changed what, and when" className="mt-6">
        <AdjustmentList rows={adjustments.slice(0, 12)} accountName={subName} onOpen={setDetailId} />
      </Panel>

      <DiscountDialog sub={discounting} plan={discounting ? planOf(discounting.planId) : undefined} accountName={discounting ? subjectName(discounting) : ""} onClose={() => setDiscounting(null)} />
      <BillingSheet sub={subs.find((s) => s.id === detailId) ?? null} accountName={subName(detailId ?? "")} onClose={() => setDetailId(null)} onDiscount={(s) => { setDetailId(null); setDiscounting(s); }} />
      <AssignDialog key={assign?.id ?? "none"} sub={assign} onClose={() => setAssign(null)} name={assign ? subjectName(assign) : ""} />

      <ConfirmDialog
        open={!!removing}
        onOpenChange={(o) => !o && setRemoving(null)}
        destructive
        title="Remove this discount?"
        description={<><strong>{removingDiscount?.label}</strong> will no longer apply to {removing ? subjectName(removing) : ""}. The next charge returns to the regular price.</>}
        confirmLabel="Remove discount"
        busyLabel="Removing…"
        successMessage="Discount removed"
        onConfirm={async () => { if (removing && removingDiscount && admin) await discountService.remove(removingDiscount.id, admin, subjectName(removing)); }}
      />
      <ConfirmDialog
        open={!!cancelling}
        onOpenChange={(o) => !o && setCancelling(null)}
        destructive
        title="Cancel this subscription now?"
        description={<><strong>{cancelling ? subjectName(cancelling) : ""}</strong> moves to the Free plan immediately. This doesn&apos;t refund anything — refunds are issued in Stripe.</>}
        confirmLabel="Cancel subscription"
        busyLabel="Canceling…"
        successMessage="Subscription canceled"
        onConfirm={async () => { if (cancelling && admin) await subscriptionService.adminSetStatus(cancelling.id, "canceled", admin); }}
      />
    </>
  );
}

function AdjustmentList({ rows, accountName, onOpen }: { rows: SubscriptionAdjustment[]; accountName?: (subId: string) => string; onOpen?: (subId: string) => void }) {
  if (rows.length === 0) return <p className="text-sm text-muted-foreground">No adjustments yet.</p>;
  return (
    <ol className="divide-y divide-sand-200 text-sm">
      {rows.map((a) => (
        <li key={a.id} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 py-2.5 first:pt-0 last:pb-0">
          <span className="min-w-0 break-words">
            {accountName && onOpen && <button type="button" onClick={() => onOpen(a.subscriptionId)} className="mr-1.5 font-semibold text-olive-950 hover:underline">{accountName(a.subscriptionId)}</button>}
            {a.summary}
            <span className="block text-xs text-muted-foreground">by <AdminMemberLink userId={a.actorId} name={a.actorName} className="font-medium" /></span>
          </span>
          <time dateTime={a.at} className="shrink-0 text-xs text-muted-foreground">{when(a.at)}</time>
        </li>
      ))}
    </ol>
  );
}

function BillingSheet({ sub, accountName, onClose, onDiscount }: { sub: Subscription | null; accountName: string; onClose: () => void; onDiscount: (s: Subscription) => void }) {
  const plans = useAllPlans();
  const billingFor = useBilling();
  const discounts = useDiscounts();
  const adjustments = useAdjustments();
  const invoices = useInvoices();
  const plan = plans.find((p) => p.id === sub?.planId);
  const billing = billingFor(sub ?? undefined);
  const mine = discounts.filter((d) => d.subscriptionId === sub?.id);
  const paid = invoices.filter((i) => i.subscriptionId === sub?.id).slice(0, 6);
  return (
    <Sheet open={!!sub} onOpenChange={(o) => !o && onClose()}>
      <SheetContent side="right" className="w-full gap-0 bg-sand-50 p-0 data-[side=right]:w-full data-[side=right]:sm:max-w-lg">
        {sub && (
          <>
            <SheetHeader className="border-b border-sand-200 p-5 pr-12"><SheetTitle>{accountName}</SheetTitle><SheetDescription>{plan?.name} · billed {sub.cycle === "annual" ? "annually" : "monthly"}</SheetDescription></SheetHeader>
            <div className="flex-1 space-y-6 overflow-y-auto p-5">
              <section aria-labelledby="bd-now">
                <div className="mb-2 flex items-center justify-between gap-2"><h3 id="bd-now" className="font-sans text-sm font-semibold text-olive-950">Current billing</h3><SubscriptionStatusBadge subscription={sub} /></div>
                <PriceBreakdown billing={billing} cycle={sub.cycle} />
                {billing.regular > 0 && billing.nextChargeOn && <Button className="mt-3" size="sm" onClick={() => onDiscount(sub)}><Tag /> {billing.discount ? "Replace discount" : "Apply discount"}</Button>}
              </section>
              <section aria-labelledby="bd-disc">
                <h3 id="bd-disc" className="mb-2 font-sans text-sm font-semibold text-olive-950">Discounts</h3>
                {mine.length === 0 ? <p className="text-sm text-muted-foreground">No discounts have been applied.</p> : (
                  <ul className="space-y-2">
                    {mine.map((d) => {
                      const state = discountState(d, sub.cycle, sub.renewsOn ?? todayISO(), todayISO());
                      return (
                        <li key={d.id} className="rounded-md border bg-white p-3 text-sm">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="font-semibold text-olive-950">{d.label}</span>
                            <StatusPill tone={d.status !== "active" ? "neutral" : state === "active" ? "good" : state === "scheduled" ? "info" : "neutral"}>{d.status === "removed" ? "Removed" : d.status === "replaced" ? "Replaced" : state === "ended" ? "Ended" : state === "scheduled" ? "Scheduled" : "Active"}</StatusPill>
                          </div>
                          <p className="text-muted-foreground">{describeDiscount(d)} · {describeDuration(d)}</p>
                          <p className="mt-1 text-xs text-muted-foreground">Applied by {d.appliedByName} on {when(d.appliedAt)}{d.endedAt ? ` · ended by ${d.endedByName} on ${when(d.endedAt)}` : ""}</p>
                          {d.reason && <p className="mt-1 text-xs"><span className="font-medium">Internal note:</span> {d.reason}</p>}
                        </li>
                      );
                    })}
                  </ul>
                )}
              </section>
              <section aria-labelledby="bd-hist">
                <h3 id="bd-hist" className="mb-2 font-sans text-sm font-semibold text-olive-950">Adjustment history</h3>
                <AdjustmentList rows={adjustments.filter((a) => a.subscriptionId === sub.id)} />
              </section>
              <section aria-labelledby="bd-pay">
                <h3 id="bd-pay" className="mb-2 font-sans text-sm font-semibold text-olive-950">Recent payments</h3>
                {paid.length === 0 ? <p className="text-sm text-muted-foreground">No payments yet.</p> : (
                  <ul className="divide-y divide-sand-200 rounded-md border bg-white text-sm">
                    {paid.map((i) => <li key={i.id} className="flex items-center justify-between gap-3 px-3 py-2"><span>{formatDate(i.date)}</span><span className="ml-auto tabular-nums">{formatPrice(i.amount)}</span><InvoiceStatusPill status={i.status} /></li>)}
                  </ul>
                )}
              </section>
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}

function AssignDialog({ sub, onClose, name }: { sub: Subscription | null; onClose: () => void; name: string }) {
  const plans = useAllPlans();
  const admin = useSession();
  const [planId, setPlanId] = useState(sub?.planId ?? "");
  const [cycle, setCycle] = useState<BillingCycle>(sub?.cycle ?? "monthly");
  const [busy, setBusy] = useState(false);
  const available = sub ? plansFor(plans, sub.audience) : [];

  async function save() {
    if (!sub || !admin) return;
    setBusy(true);
    try {
      await subscriptionService.adminAssign({ audience: sub.audience, subjectId: sub.subjectId, ownerId: sub.ownerId, planId, cycle, status: "active" }, admin);
      toast.success("Plan updated", { description: "No payment was taken." });
      onClose();
    } catch (e) {
      toast.error("Couldn't change the plan", { description: e instanceof Error ? e.message : undefined });
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={!!sub} onOpenChange={(o) => !o && !busy && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader><DialogTitle>Change plan for {name}</DialogTitle><DialogDescription>Administrative override: the plan changes immediately and no payment is taken or refunded.</DialogDescription></DialogHeader>
        <div className="space-y-4">
          <FormField label="Plan" htmlFor="as-plan"><NativeSelect id="as-plan" value={planId} onChange={(e) => setPlanId(e.target.value)}>{available.map((p) => <option key={p.id} value={p.id}>{p.name}{p.active ? "" : " (inactive)"}</option>)}</NativeSelect></FormField>
          <FormField label="Billing period" htmlFor="as-cycle"><NativeSelect id="as-cycle" value={cycle} onChange={(e) => setCycle(e.target.value as BillingCycle)}><option value="monthly">Monthly</option><option value="annual">Annual</option></NativeSelect></FormField>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={busy}>Cancel</Button>
          <Button onClick={save} disabled={busy}>{busy ? <><Loader2 className="animate-spin" /> Saving…</> : "Change plan"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
