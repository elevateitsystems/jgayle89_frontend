import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { billingSummary, discountAmount, discountIssues, lastDiscountedDate, normalizeDiscount, type DiscountInput } from "./discounts.ts";
import { plans } from "../../lib/mock-data/membership.ts";
import { subscriptions } from "../../lib/mock-data/subscriptions.ts";
import { subscriptionDiscounts } from "../../lib/mock-data/discounts.ts";
import type { Subscription, SubscriptionDiscount } from "../../types/index.ts";

const TODAY = "2026-11-30";
const pro = plans.find((p) => p.id === "plan_biz_pro")!;
const sub: Subscription = { id: "s", audience: "business", subjectId: "b", ownerId: "u", planId: pro.id, cycle: "monthly", status: "active", startedOn: "2026-01-01", renewsOn: "2026-12-10", cancelAtPeriodEnd: false, scheduledPlanId: null };
const discount = (patch: Partial<SubscriptionDiscount> = {}): SubscriptionDiscount => ({
  id: "d", subscriptionId: "s", label: "x", type: "percent", value: 25, duration: "next_payment", firstChargeOn: "2026-12-10", reason: "", status: "active", appliedById: "a", appliedByName: "A", appliedAt: "2026-11-30T00:00:00Z", ...patch,
});
const input = (patch: Partial<DiscountInput> = {}): DiscountInput => ({ type: "percent", value: 10, duration: "next_payment", label: "", reason: "", ...patch });

describe("subscription discounts", () => {
  it("calculates each discount type, never below zero", () => {
    assert.equal(discountAmount({ type: "percent", value: 10 }, 79, "monthly"), 7.9);
    assert.equal(discountAmount({ type: "amount", value: 500 }, 79, "monthly"), 79);
    assert.equal(discountAmount({ type: "free_months", value: 1 }, 79, "monthly"), 79);
    assert.equal(discountAmount({ type: "free_months", value: 1 }, 790, "annual"), 65.83);
    assert.equal(discountAmount({ type: "custom_price", value: 50 }, 79, "monthly"), 29);
  });
  it("shows a Business Pro member one month free on their next payment", () => {
    const b = billingSummary(pro, sub, [discount({ type: "free_months", value: 1, duration: "cycles", cycles: 1 })], TODAY);
    assert.deepEqual([b.regular, b.off, b.next, b.nextChargeOn, b.expiresOn], [79, 79, 0, "2026-12-10", "2026-12-10"]);
  });
  it("works out when each duration ends", () => {
    assert.equal(lastDiscountedDate(discount(), "monthly"), "2026-12-10");
    assert.equal(lastDiscountedDate(discount({ duration: "cycles", cycles: 3 }), "monthly"), "2027-02-08");
    assert.equal(lastDiscountedDate(discount({ duration: "remainder" }), "monthly"), null);
  });
  it("stops applying once its charges have passed", () => {
    const later = { ...sub, renewsOn: "2027-01-09" };
    assert.equal(billingSummary(pro, later, [discount()], "2026-12-20").discount, undefined);
    assert.equal(billingSummary(pro, later, [discount({ duration: "remainder" })], "2026-12-20").next, 59.25);
  });
  it("marks a future promotional period as scheduled and charges full price until then", () => {
    const b = billingSummary(pro, sub, [discount({ duration: "period", startsOn: "2027-01-01", endsOn: "2027-03-01" })], TODAY);
    assert.deepEqual([b.state, b.next], ["scheduled", 79]);
  });
  it("ignores removed discounts and subscriptions that won't be charged again", () => {
    assert.equal(billingSummary(pro, sub, [discount({ status: "removed" })], TODAY).next, 79);
    assert.equal(billingSummary(pro, { ...sub, cancelAtPeriodEnd: true }, [discount()], TODAY).nextChargeOn, null);
    assert.equal(billingSummary(pro, { ...sub, status: "canceled", renewsOn: null }, [discount()], TODAY).regular, 0);
  });
  it("charges the scheduled plan's price at renewal", () => {
    const growth = plans.find((p) => p.id === "plan_biz_growth")!;
    const free = plans.find((p) => p.id === "plan_biz_free")!;
    const down = billingSummary(pro, sub, [], TODAY, growth);
    assert.deepEqual([down.regular, down.next], [79, 29]);
    assert.equal(billingSummary(pro, sub, [], TODAY, free).nextChargeOn, null);
  });
  it("gives free months their own duration", () => {
    assert.equal(normalizeDiscount(input({ type: "free_months", value: 2, duration: "remainder" }), "monthly").cycles, 2);
    assert.equal(normalizeDiscount(input({ type: "free_months", value: 1, duration: "remainder" }), "annual").duration, "next_payment");
  });
  it("validates values and dates", () => {
    assert.ok(discountIssues(input({ value: 101 }), 79, "monthly", TODAY).value);
    assert.ok(discountIssues(input({ type: "amount", value: 80 }), 79, "monthly", TODAY).value);
    assert.ok(discountIssues(input({ duration: "cycles" }), 79, "monthly", TODAY).cycles);
    assert.ok(discountIssues(input({ duration: "period", startsOn: "2026-12-10", endsOn: "2026-12-01" }), 79, "monthly", TODAY).endsOn);
    assert.deepEqual(discountIssues(input(), 79, "monthly", TODAY), {});
  });
  it("seed discounts belong to real paid subscriptions", () => {
    for (const d of subscriptionDiscounts) {
      const s = subscriptions.find((x) => x.id === d.subscriptionId);
      assert.ok(s && (plans.find((p) => p.id === s.planId)?.monthlyPrice ?? 0) > 0, d.id);
    }
  });
});
