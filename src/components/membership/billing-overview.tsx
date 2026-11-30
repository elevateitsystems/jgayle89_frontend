import { Tag } from "lucide-react";
import { discountDetail, type BillingSummary } from "@/features/subscriptions/discounts";
import { formatPrice } from "@/features/membership/access";
import { formatDate } from "@/lib/date";
import { cn } from "@/lib/utils";
import type { BillingCycle } from "@/types";

const per = (cycle: BillingCycle) => (cycle === "annual" ? "year" : "month");

/** Regular price → discount → what is actually charged next. Shared by the member and admin views. */
export function PriceBreakdown({ billing: b, cycle, className }: { billing: BillingSummary; cycle: BillingCycle; className?: string }) {
  const d = b.discount;
  const rows: [string, React.ReactNode][] = [
    ["Regular price", `${formatPrice(b.regular)} / ${per(cycle)}`],
    ["Discount or promotion", d ? <>{d.label}<span className="block text-xs font-normal text-muted-foreground">{discountDetail(d)}{b.state === "scheduled" && d.startsOn ? ` · starts ${formatDate(d.startsOn)}` : ""}</span></> : "None"],
    [b.state === "active" ? "Next charge (discounted)" : "Next charge", b.nextChargeOn ? <span className="text-lg font-semibold text-olive-950">{formatPrice(b.next)}{b.off > 0 && <s className="ml-2 text-sm font-normal text-muted-foreground">{formatPrice(b.next + b.off)}</s>}</span> : "No upcoming charge"],
    ["Next billing date", b.nextChargeOn ? formatDate(b.nextChargeOn) : "—"],
    ["Discount expires", !d ? "—" : b.expiresOn ? `After ${formatDate(b.expiresOn)}` : "No end date"],
  ];
  return (
    <dl className={cn("divide-y divide-sand-200 rounded-md border bg-white text-sm", className)}>
      {rows.map(([k, v]) => (
        <div key={k} className="flex items-start justify-between gap-4 px-3 py-2.5">
          <dt className="text-muted-foreground">{k}</dt>
          <dd className="text-right font-medium">{v}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Highlight shown to a member while a discount is running or about to start. */
export function DiscountNotice({ billing: b }: { billing: BillingSummary }) {
  const d = b.discount;
  if (!d || !b.nextChargeOn) return null;
  return (
    <p role="status" className="flex items-start gap-2 rounded-md border border-brass/50 bg-brass-soft px-3 py-2.5 text-sm text-sand-700">
      <Tag className="mt-0.5 size-4 shrink-0" aria-hidden />
      <span>
        <strong className="font-semibold">{d.label}</strong> —{" "}
        {b.state === "scheduled" && d.startsOn
          ? <>starts {formatDate(d.startsOn)}.</>
          : <>you&apos;ll be charged <strong>{formatPrice(b.next)}</strong> instead of {formatPrice(b.next + b.off)} on {formatDate(b.nextChargeOn)}{b.expiresOn && b.expiresOn !== b.nextChargeOn ? `, with the discount running until ${formatDate(b.expiresOn)}` : d.duration === "remainder" ? " and every renewal after that" : ""}.</>}
      </span>
    </p>
  );
}
