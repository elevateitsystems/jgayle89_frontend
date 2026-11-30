import { createCollectionStore, delay } from "@/lib/demo-store";
import { todayISO } from "@/lib/date";
import { subscriptionAdjustments as seedAdjustments, subscriptionDiscounts as seedDiscounts } from "@/lib/mock-data/discounts";
import { newId } from "@/lib/slug";
import { describeDiscount, describeDuration, discountIssues, discountState, normalizeDiscount, type DiscountInput } from "@/features/subscriptions/discounts";
import { requirePermission, type Reviewer } from "@/services/actor";
import { auditService } from "@/services/audit-service";
import type { AdjustmentAction, MembershipPlan, Subscription, SubscriptionAdjustment, SubscriptionDiscount } from "@/types";

/**
 * Subscription discounts (demo). Nothing is sent to Stripe. With a backend, applying a discount should create the
 * Stripe coupon / schedule server-side and these records should come back from Stripe webhooks.
 */
export const discountStore = createCollectionStore<SubscriptionDiscount>("subscription-discounts", seedDiscounts);
export const adjustmentStore = createCollectionStore<SubscriptionAdjustment>("subscription-adjustments", seedAdjustments);

export function recordAdjustment(subscriptionId: string, action: AdjustmentAction, summary: string, actor: { id: string; name: string }) {
  adjustmentStore.set([{ id: newId("adj"), subscriptionId, action, summary, actorId: actor.id, actorName: actor.name, at: new Date().toISOString() }, ...adjustmentStore.getSnapshot()]);
}

/** End every running discount on a subscription (replaced by a new one, removed, or the subscription ended). */
export function endDiscounts(subscriptionId: string, status: "removed" | "replaced", actor: { name: string }): SubscriptionDiscount[] {
  const ended = discountStore.getSnapshot().filter((d) => d.subscriptionId === subscriptionId && d.status === "active");
  if (ended.length) {
    discountStore.set(discountStore.getSnapshot().map((d) => (ended.some((e) => e.id === d.id) ? { ...d, status, endedByName: actor.name, endedAt: new Date().toISOString() } : d)));
  }
  return ended;
}

export const discountService = {
  async apply(sub: Subscription, plan: MembershipPlan, input: DiscountInput, actor: Reviewer, accountName: string): Promise<SubscriptionDiscount> {
    await delay(500);
    requirePermission(actor, "subscriptions.manage", "apply discounts");
    const regular = sub.cycle === "annual" ? plan.annualPrice : plan.monthlyPrice;
    if (sub.status === "canceled" || sub.status === "expired") throw new Error("This subscription has ended.");
    if (regular <= 0 || !sub.renewsOn) throw new Error("Free plans have nothing to discount.");
    if (sub.cancelAtPeriodEnd) throw new Error("This subscription is set to cancel, so there is no next payment to discount.");
    const issues = Object.values(discountIssues(input, regular, sub.cycle, todayISO()));
    if (issues.length) throw new Error(issues[0]);
    const clean = normalizeDiscount(input, sub.cycle);
    const discount: SubscriptionDiscount = {
      ...clean,
      id: newId("dsc"), subscriptionId: sub.id, label: clean.label.trim() || describeDiscount(clean), reason: clean.reason.trim(),
      firstChargeOn: sub.renewsOn, status: "active", appliedById: actor.id, appliedByName: actor.name, appliedAt: new Date().toISOString(),
    };
    if (discountState(discount, sub.cycle, sub.renewsOn, todayISO()) === "ended") throw new Error("That period ends before the next billing date, so no charge would be discounted.");
    const replaced = endDiscounts(sub.id, "replaced", actor);
    discountStore.set([discount, ...discountStore.getSnapshot()]);
    const summary = `${describeDiscount(discount)} · ${describeDuration(discount)}`;
    recordAdjustment(sub.id, replaced.length ? "discount_replaced" : "discount_applied", replaced.length ? `${summary} (replaced ${describeDiscount(replaced[0])})` : summary, actor);
    auditService.record(actor, "subscriptions", "applied a discount to", { id: sub.audience === "business" ? sub.subjectId : sub.ownerId, name: accountName }, summary);
    return discount;
  },

  async remove(discountId: string, actor: Reviewer, accountName: string): Promise<void> {
    await delay(350);
    requirePermission(actor, "subscriptions.manage", "remove discounts");
    const d = discountStore.getSnapshot().find((x) => x.id === discountId);
    if (!d || d.status !== "active") throw new Error("That discount is no longer active.");
    endDiscounts(d.subscriptionId, "removed", actor);
    recordAdjustment(d.subscriptionId, "discount_removed", `Removed ${describeDiscount(d)}`, actor);
    auditService.record(actor, "subscriptions", "removed a discount from", { id: d.subscriptionId, name: accountName }, describeDiscount(d));
  },

  reset() {
    discountStore.reset();
    adjustmentStore.reset();
  },
};
