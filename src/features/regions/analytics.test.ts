import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  compareMetrics, drillDown, employeePerformance, overlapCount, periodKeyFor, periodRange, previousRange, rangeForKey, regionMetrics, revenueBreakdown,
  scopeFacts, targetProgress, trendBuckets, type Facts,
} from "./analytics.ts";

const facts: Facts = {
  members: [
    { id: "m1", name: "A", category: "veteran", state: "FL", states: ["FL"], tiers: ["Pro"], joined: "2026-11-05", acquiredBy: "s1" },
    { id: "m2", name: "B", category: "civilian", state: "GA", states: ["GA"], tiers: ["Free"], joined: "2026-10-10" },
    { id: "m3", name: "C", category: "veteran", state: "TX", states: ["TX"], tiers: ["Plus"], joined: "2026-12-02", acquiredBy: "s1" },
  ],
  businesses: [
    { id: "b1", name: "Biz", state: "FL", tier: "Growth", added: "2026-11-20", createdBy: "s1", verifiedOn: "2026-11-22", verifiedBy: "s2" },
  ],
  subscriptions: [
    { id: "s_m1", subjectId: "m1", subjectName: "A", stream: "veteran", state: "FL", tier: "Pro", start: "2026-11-05", listMonthly: 20, monthly: 15 },
    { id: "s_m3", subjectId: "m3", subjectName: "C", stream: "veteran", state: "TX", tier: "Plus", start: "2026-12-02", listMonthly: 10, monthly: 10 },
    { id: "s_old", subjectId: "m2", subjectName: "B", stream: "civilian", state: "GA", tier: "Plus", start: "2026-06-01", end: "2026-11-15", listMonthly: 10, monthly: 10 },
    { id: "s_b1", subjectId: "b1", subjectName: "Biz", stream: "business", state: "FL", tier: "Growth", start: "2026-11-20", listMonthly: 49, monthly: 49 },
  ],
  payments: [
    { id: "p1", subjectId: "m1", date: "2026-11-05", amount: 15, status: "paid", stream: "veteran", state: "FL", tier: "Pro", subjectName: "A", discount: 5 },
    { id: "p2", subjectId: "b1", date: "2026-11-21", amount: 300, status: "paid", stream: "sponsorship", state: "FL", tier: "Growth", subjectName: "Biz", discount: 0, soldBy: "s1" },
    { id: "p3", subjectId: "b1", date: "2026-11-25", amount: 100, status: "refunded", stream: "sponsorship", state: "FL", tier: "Growth", subjectName: "Biz", discount: 0, soldBy: "s1" },
    { id: "p4", subjectId: "m2", date: "2026-11-02", amount: 10, status: "failed", stream: "civilian", state: "GA", tier: "Plus", subjectName: "B", discount: 0 },
  ],
  appointments: [{ id: "a1", memberId: "m1", date: "2026-11-12", status: "completed", staffId: "s2", state: "FL", tier: "Pro", memberName: "A" }],
  engagement: [],
};
const NOV = { from: "2026-11-01", to: "2026-11-30" };

describe("regional analytics", () => {
  it("builds calendar periods and the previous period", () => {
    assert.deepEqual(periodRange("week", "2026-12-06"), { from: "2026-11-30", to: "2026-12-06" });
    assert.deepEqual(periodRange("quarter", "2026-12-06"), { from: "2026-10-01", to: "2026-12-31" });
    assert.deepEqual(previousRange("month", periodRange("month", "2026-03-15")), { from: "2026-02-01", to: "2026-02-28" });
    assert.deepEqual(previousRange("custom", { from: "2026-11-11", to: "2026-11-20" }), { from: "2026-11-01", to: "2026-11-10" });
    assert.equal(trendBuckets("month", NOV).length, 12);
    assert.equal(trendBuckets("custom", { from: "2026-11-01", to: "2026-11-10" }).length, 10);
    assert.equal(periodKeyFor("quarterly", "2026-12-06"), "2026-Q4");
    assert.deepEqual(rangeForKey("2026-Q4"), { from: "2026-10-01", to: "2026-12-31" });
  });

  it("computes the regional overview metrics", () => {
    const m = regionMetrics(facts, NOV);
    assert.equal(m.totalMembers, 2);
    assert.equal(m.newMembers, 1);
    assert.equal(m.activePaid, 2); // m1 + b1 (s_old ended on the 15th)
    assert.equal(m.mrr, 15 + 49);
    assert.equal(m.revenue, 15 + 300 - 100); // failed excluded, refund subtracted
    assert.equal(m.sponsorshipRevenue, 200);
    assert.equal(m.conversions, 1);
    assert.equal(m.cancellations, 1);
    assert.equal(m.churnRate, 100); // 1 cancellation ÷ 1 active the day before
    assert.equal(m.verifiedListings, 1);
    assert.equal(m.appointmentsCompleted, 1);
  });

  it("compares with the previous period", () => {
    const d = compareMetrics(facts, NOV, { from: "2026-10-01", to: "2026-10-31" });
    assert.equal(d.newMembers.previous, 1);
    assert.equal(d.newMembers.change, 0);
    assert.equal(d.revenue.previous, 0);
    assert.equal(d.revenue.percent, null);
  });

  it("scopes to a region or a state and never double counts company totals", () => {
    const southeast = { states: ["FL", "GA"], tiers: [] };
    const florida = { states: ["FL"], tiers: [] };
    assert.equal(regionMetrics(scopeFacts(facts, { kind: "region", group: southeast }), NOV).totalMembers, 2);
    assert.equal(regionMetrics(scopeFacts(facts, { kind: "state", state: "FL" }), NOV).totalMembers, 1);
    assert.equal(overlapCount(facts, [southeast, florida]), 1);
    assert.equal(regionMetrics(facts, { from: "2026-01-01", to: "2026-12-31" }).totalMembers, 3);
  });

  it("splits revenue streams with refunds and discounts", () => {
    const rows = revenueBreakdown(facts, NOV);
    const vet = rows.find((r) => r.stream === "veteran")!;
    assert.equal(vet.received, 15);
    assert.equal(vet.discounts, 5 + 5);
    assert.equal(vet.recurring, 15);
    const spons = rows.find((r) => r.stream === "sponsorship")!;
    assert.deepEqual([spons.received, spons.refunds, spons.net, spons.recurring], [300, 100, 200, null]);
  });

  it("credits employees for what they originally acquired", () => {
    const p = employeePerformance(facts, "s1", ["FL"], NOV);
    assert.deepEqual([p.newMembers, p.conversions, p.businessesAdded, p.sponsorshipSales, p.sponsorshipCount], [1, 1, 1, 200, 1]);
    const v = employeePerformance(facts, "s2", ["FL"], NOV);
    assert.deepEqual([v.verifiedListings, v.appointmentsCompleted], [1, 1]);
  });

  it("paces targets transparently", () => {
    assert.equal(targetProgress(30, 20, NOV, "2026-11-15").status, "ahead"); // expected 15
    assert.equal(targetProgress(30, 15, NOV, "2026-11-15").status, "on_track");
    assert.equal(targetProgress(30, 5, NOV, "2026-11-15").status, "behind");
    assert.equal(targetProgress(30, 30, NOV, "2026-12-02").status, "met");
    assert.equal(targetProgress(30, 29, NOV, "2026-12-02").status, "missed");
    assert.equal(targetProgress(30, 0, NOV, "2026-10-02").status, "upcoming");
  });

  it("lists the records behind a metric", () => {
    assert.deepEqual(drillDown(facts, "revenue", NOV).map((r) => r.amount), [15, 300, -100]);
    assert.deepEqual(drillDown(facts, "newMembers", NOV).map((r) => r.subjectId), ["m1"]);
  });
});
