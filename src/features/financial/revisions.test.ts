import { test } from "node:test";
import assert from "node:assert/strict";
import { diffInputs } from "./revisions.ts";
import { emptyFinancialData } from "./assessments.ts";

const base = () => {
  const d = emptyFinancialData();
  d.incomes = [{ id: "i1", label: "Wages", kind: "wages", owner: "member", gross: 5000, net: 3900, frequency: "monthly", taxable: true, recurring: true, confirmed: true }];
  return d;
};

test("no changes → no revisions", () => {
  assert.deepEqual(diffInputs(base(), base()), []);
});

test("a changed amount is reported with a readable label", () => {
  const after = base();
  after.incomes[0].net = 4100;
  const d = diffInputs(base(), after);
  assert.equal(d.length, 1);
  assert.equal(d[0].original, "3900");
  assert.equal(d[0].revised, "4100");
  assert.match(d[0].label, /incomes › Wages › net/);
});

test("empty vs zero are different values", () => {
  const before = base();
  const after = base();
  after.identity.age = 0;
  assert.equal(diffInputs(before, after)[0].original, "(empty)");
  assert.equal(diffInputs(before, after)[0].revised, "0");
});

test("re-ordering list items is not a change; removing one is", () => {
  const before = base();
  before.debts = [
    { id: "a", nickname: "Card", type: "credit_card", balance: 100, apr: 0.2, minPayment: 25, actualPayment: null, remainingMonths: null, status: "current", creditLimit: 1000, preService: false },
    { id: "b", nickname: "Car", type: "auto", balance: 9000, apr: 0.07, minPayment: 300, actualPayment: null, remainingMonths: 30, status: "current", creditLimit: null, preService: false },
  ];
  const swapped = { ...before, debts: [before.debts[1], before.debts[0]] };
  assert.deepEqual(diffInputs(before, swapped), []);
  const removed = { ...before, debts: [before.debts[0]] };
  assert.ok(diffInputs(before, removed).every((c) => c.revised === "(removed)"));
  assert.ok(diffInputs(before, removed).length > 0);
});
