import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { promotionAudiences, promotionEligibility, promotionServices, promotionSummary } from "./promotion-copy.ts";
import { findOpenOrder } from "./pricing.ts";
import { plans } from "../../lib/mock-data/membership.ts";
import { servicePromotions, services } from "../../lib/mock-data/services.ts";

describe("public promotion cards", () => {
  it("every seed promotion produces a summary, services and eligibility", () => {
    for (const p of servicePromotions) {
      assert.ok(promotionSummary(p).length > 10, p.id);
      assert.ok(promotionServices(p, services).length > 0, p.id);
      assert.ok(promotionEligibility(p, plans).length > 0, p.id);
    }
  });
  it("describes an unrestricted promotion as open to every plan and service", () => {
    const open = { planIds: [], serviceIds: [] };
    assert.equal(promotionServices(open, services), "All additional services");
    assert.equal(promotionEligibility(open, plans), "Every membership plan, including Free");
    assert.deepEqual([...promotionAudiences(open, plans)].sort(), ["business", "civilian", "veteran"]);
  });
  it("groups eligible plans by audience and marks targeted offers", () => {
    assert.equal(promotionEligibility({ planIds: ["plan_vet_plus", "plan_vet_pro", "plan_civ_pro"] }, plans), "Veteran / Military: Plus, Pro · Civilian: Pro");
    assert.match(promotionEligibility({ planIds: [], states: ["NC"] }, plans), /selected members only/);
    assert.deepEqual([...promotionAudiences({ planIds: ["plan_biz_pro"] }, plans)], ["business"]);
  });
});

describe("unpaid service orders", () => {
  const order = { id: "o1", serviceId: "s1", buyerId: "u1", status: "pending", paymentStatus: "awaiting_payment" };
  it("reuses the open order for the same buyer and service", () => {
    assert.equal(findOpenOrder([order], { serviceId: "s1", buyerId: "u1" })?.id, "o1");
  });
  it("does not reuse another buyer's, another business's, paid or progressed orders", () => {
    assert.equal(findOpenOrder([order], { serviceId: "s1", buyerId: "u2" }), undefined);
    assert.equal(findOpenOrder([order], { serviceId: "s1", buyerId: "u1", businessId: "b1" }), undefined);
    assert.equal(findOpenOrder([{ ...order, paymentStatus: "paid" }], { serviceId: "s1", buyerId: "u1" }), undefined);
    assert.equal(findOpenOrder([{ ...order, status: "in_progress" }], { serviceId: "s1", buyerId: "u1" }), undefined);
  });
});
