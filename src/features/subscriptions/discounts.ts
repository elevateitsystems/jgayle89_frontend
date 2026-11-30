/**
 * Subscription discount rules (Phase 2 review §3). Pure, with `today` passed in. These figures drive the demo
 * screens only: once billing is connected, Stripe is the source of truth for every amount actually charged.
 */
import { formatDate } from "../../lib/date.ts";
import type { BillingCycle, DiscountDuration, DiscountType, MembershipPlan, Subscription, SubscriptionDiscount } from "../../types/index.ts";

export const CYCLE_DAYS: Record<BillingCycle, number> = { monthly: 30, annual: 365 };

export const DURATION_LABEL: Record<DiscountDuration, string> = {
  next_payment: "Next payment only",
  cycles: "A number of billing cycles",
  period: "A promotional period",
  remainder: "Remainder of the subscription",
};

export interface DiscountInput {
  type: DiscountType;
  value: number;
  duration: DiscountDuration;
  cycles?: number;
  startsOn?: string;
  endsOn?: string;
  label: string;
  reason: string;
}

const round = (n: number) => Math.round(n * 100) / 100;
const money = (n: number) => `$${Number.isInteger(n) ? n : n.toFixed(2)}`;

export function addDaysISO(iso: string, days: number): string {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** A free month covers a whole monthly charge, or one twelfth per month of an annual charge — so it sets its own duration. */
export function normalizeDiscount(input: DiscountInput, cycle: BillingCycle): DiscountInput {
  if (input.type === "free_months") {
    return cycle === "monthly" ? { ...input, duration: "cycles", cycles: input.value, startsOn: undefined, endsOn: undefined } : { ...input, duration: "next_payment", cycles: undefined, startsOn: undefined, endsOn: undefined };
  }
  return {
    ...input,
    cycles: input.duration === "cycles" ? input.cycles : undefined,
    startsOn: input.duration === "period" ? input.startsOn : undefined,
    endsOn: input.duration === "period" ? input.endsOn : undefined,
  };
}

/** Dollars taken off one discounted charge. Never more than the charge itself. */
export function discountAmount(d: Pick<SubscriptionDiscount, "type" | "value">, regular: number, cycle: BillingCycle): number {
  const off =
    d.type === "percent" ? (regular * d.value) / 100
    : d.type === "amount" ? d.value
    : d.type === "free_months" ? (cycle === "monthly" ? regular : (regular / 12) * d.value)
    : regular - d.value;
  return round(Math.min(regular, Math.max(0, off)));
}

/** The date of the last discounted charge; null when it runs for as long as the subscription does. */
export function lastDiscountedDate(d: Pick<SubscriptionDiscount, "duration" | "cycles" | "endsOn" | "firstChargeOn">, cycle: BillingCycle): string | null {
  if (d.duration === "next_payment") return d.firstChargeOn;
  if (d.duration === "cycles") return addDaysISO(d.firstChargeOn, ((d.cycles ?? 1) - 1) * CYCLE_DAYS[cycle]);
  if (d.duration === "period") return d.endsOn ?? null;
  return null;
}

/** `active` applies to the next charge · `scheduled` starts later · `ended` no longer applies. */
export type DiscountState = "active" | "scheduled" | "ended";

export function discountState(d: SubscriptionDiscount, cycle: BillingCycle, nextCharge: string, today: string): DiscountState {
  if (d.status !== "active") return "ended";
  const last = lastDiscountedDate(d, cycle);
  if (last && last < today) return "ended";
  if (d.duration === "period" && d.startsOn && nextCharge < d.startsOn) return "scheduled";
  return last && nextCharge > last ? "ended" : "active";
}

export interface BillingSummary {
  /** Undiscounted price per billing cycle. */
  regular: number;
  /** The running or upcoming discount, if any. */
  discount?: SubscriptionDiscount;
  state?: "active" | "scheduled";
  /** Dollars off the next charge (0 when the discount hasn't started). */
  off: number;
  /** What the next charge will be. */
  next: number;
  nextChargeOn: string | null;
  /** Last discounted charge / end of the period; null = no end date. */
  expiresOn: string | null;
}

export function billingSummary(
  plan: Pick<MembershipPlan, "monthlyPrice" | "annualPrice"> | undefined,
  sub: Subscription | undefined,
  discounts: SubscriptionDiscount[],
  today: string,
  /** The plan taking over at the next renewal, when a downgrade is scheduled. */
  renewalPlan?: Pick<MembershipPlan, "monthlyPrice" | "annualPrice">,
): BillingSummary {
  const live = !!sub && sub.status !== "canceled" && sub.status !== "expired";
  const priceOf = (p: Pick<MembershipPlan, "monthlyPrice" | "annualPrice"> | undefined) => (p && sub && live ? (sub.cycle === "annual" ? p.annualPrice : p.monthlyPrice) : 0);
  const regular = priceOf(plan);
  const due = renewalPlan ? priceOf(renewalPlan) : regular;
  // A subscription set to cancel (or moving to a free plan) won't be charged again.
  const nextChargeOn = live && due > 0 && !sub.cancelAtPeriodEnd ? sub.renewsOn : null;
  const none: BillingSummary = { regular, off: 0, next: nextChargeOn ? due : 0, nextChargeOn, expiresOn: null };
  if (!sub || !nextChargeOn) return none;
  for (const d of discounts) {
    if (d.subscriptionId !== sub.id) continue;
    const state = discountState(d, sub.cycle, nextChargeOn, today);
    if (state === "ended") continue;
    const off = state === "active" ? discountAmount(d, due, sub.cycle) : 0;
    return { regular, discount: d, state, off, next: round(due - off), nextChargeOn, expiresOn: lastDiscountedDate(d, sub.cycle) };
  }
  return none;
}

export type DiscountIssues = Partial<Record<"value" | "cycles" | "startsOn" | "endsOn" | "label", string>>;

export function discountIssues(input: DiscountInput, regular: number, cycle: BillingCycle, today: string): DiscountIssues {
  const d = normalizeDiscount(input, cycle);
  const out: DiscountIssues = {};
  const whole = Number.isInteger(d.value);
  if (!Number.isFinite(d.value)) out.value = "Enter a number";
  else if (d.type === "percent" && (d.value <= 0 || d.value > 100)) out.value = "Enter a percentage from 1 to 100";
  else if (d.type === "amount" && (d.value <= 0 || d.value > regular)) out.value = `Enter an amount up to ${money(regular)}`;
  else if (d.type === "free_months" && (!whole || d.value < 1 || d.value > 12)) out.value = "Enter 1 to 12 months";
  else if (d.type === "custom_price" && (d.value < 0 || d.value >= regular)) out.value = `Enter a price below ${money(regular)}`;
  if (d.duration === "cycles" && d.type !== "free_months" && (!Number.isInteger(d.cycles) || d.cycles! < 1 || d.cycles! > 36)) out.cycles = "Enter 1 to 36 billing cycles";
  if (d.duration === "period") {
    if (!d.startsOn) out.startsOn = "Choose a start date";
    if (!d.endsOn) out.endsOn = "Choose an end date";
    else if (d.endsOn < today) out.endsOn = "The period has already ended";
    else if (d.startsOn && d.endsOn < d.startsOn) out.endsOn = "The end date can't be before the start date";
  }
  if (d.label.trim().length > 60) out.label = "Keep the name under 60 characters";
  return out;
}

export function describeDiscount(d: Pick<SubscriptionDiscount, "type" | "value">): string {
  if (d.type === "percent") return `${d.value}% off`;
  if (d.type === "amount") return `${money(d.value)} off`;
  if (d.type === "free_months") return d.value === 1 ? "One month free" : `${d.value} months free`;
  return `Custom price ${money(d.value)}`;
}

/** The line under a discount's name: what it is (unless the name already says so) and how long it lasts. */
export function discountDetail(d: Pick<SubscriptionDiscount, "label" | "type" | "value" | "duration" | "cycles" | "startsOn" | "endsOn">): string {
  const what = describeDiscount(d);
  return d.label.trim().toLowerCase() === what.toLowerCase() ? describeDuration(d) : `${what} · ${describeDuration(d)}`;
}

export function describeDuration(d: Pick<SubscriptionDiscount, "type" | "duration" | "cycles" | "startsOn" | "endsOn">): string {
  if (d.duration === "next_payment") return "Next payment only";
  if (d.duration === "cycles") return `${d.cycles} billing cycle${d.cycles === 1 ? "" : "s"}`;
  if (d.duration === "period") return d.startsOn && d.endsOn ? `${formatDate(d.startsOn)} – ${formatDate(d.endsOn)}` : "Promotional period";
  return "Remainder of the subscription";
}
