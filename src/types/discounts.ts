/** Administrator discounts and promotions applied to one subscription. Demo only — nothing is sent to Stripe. */

export type DiscountType = "percent" | "amount" | "free_months" | "custom_price";
export type DiscountDuration = "next_payment" | "cycles" | "period" | "remainder";

export interface SubscriptionDiscount {
  id: string;
  subscriptionId: string;
  /** Shown to the member, e.g. "One month free". */
  label: string;
  type: DiscountType;
  /** Percent (1–100), dollars off, number of free months, or the custom price per billing cycle. */
  value: number;
  duration: DiscountDuration;
  /** `duration: "cycles"` — how many charges are discounted. */
  cycles?: number;
  /** `duration: "period"` — inclusive ISO dates. */
  startsOn?: string;
  endsOn?: string;
  /** The first charge date the discount was applied against. */
  firstChargeOn: string;
  /** Internal note; never shown to the member. */
  reason: string;
  status: "active" | "removed" | "replaced";
  appliedById: string;
  appliedByName: string;
  appliedAt: string; // ISO datetime
  endedByName?: string;
  endedAt?: string;
}

export type AdjustmentAction = "discount_applied" | "discount_replaced" | "discount_removed" | "plan_changed" | "canceled";

/** One entry in a subscription's adjustment history. */
export interface SubscriptionAdjustment {
  id: string;
  subscriptionId: string;
  action: AdjustmentAction;
  summary: string;
  actorId: string;
  actorName: string;
  at: string; // ISO datetime
}
