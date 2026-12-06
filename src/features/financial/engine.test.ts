import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  brsMatchRate, budget503020, change, cashFlowIndicator, coreOutputs, dtiIndicator, emergencyFund, emergencyIndicator, futureValue, grossSalaryFor,
  housingAffordability, loanMonths, loanPayment, loanPrincipal, militaryPension, personalizedBudget, remainingBalance, requiredContribution,
  reservePension, retirementPlan, round2, scraDifference, separationReadiness, simulatePayoff, stressTest, toMonthly, tspContribution, vehicleAffordability,
  deploymentPlan, pcsPlan, refinance, goalPlan, appointmentAnalytics, combinedPlan, militaryCompensation, guardReserve, spousePlanning, bridgeReserve, ratioChange,
} from "./engine.ts";
import type { FinancialData } from "../../types/financial.ts";

const base = (patch: Partial<FinancialData> = {}): FinancialData => ({
  scope: "individual",
  identity: { age: 35, state: "FL", zip: "33401", employment: "", dependents: 0, housing: "rent", maritalStatus: "" },
  incomes: [{ id: "i1", label: "Wages", kind: "wages", owner: "member", gross: 9000, net: 7500, frequency: "monthly", taxable: true, recurring: true, confirmed: true }],
  expenses: [
    { id: "e1", category: "rent", label: "Rent", amount: 2000, frequency: "monthly", essential: true },
    { id: "e2", category: "food", label: "Food", amount: 1000, frequency: "monthly", essential: true },
    { id: "e3", category: "discretionary", label: "Fun", amount: 500, frequency: "monthly", essential: false },
  ],
  debts: [{ id: "d1", nickname: "Card", type: "credit_card", balance: 10000, apr: 0.24, minPayment: 300, actualPayment: 400, remainingMonths: null, status: "current", creditLimit: 20000, preService: false }],
  assets: [{ id: "a1", type: "savings", label: "Savings", balance: 6000, reserves: { emergency: 5000 } }],
  contributions: { payrollRetirement: 400, employerMatch: 200, cashSavings: 500, takeHomeInvesting: 250, extraDebt: 100 },
  goals: [],
  retirement: { desiredAge: 62, desiredMonthlyIncome: 6000, basis: "before_tax", dollars: "today" },
  planning: {},
  concerns: [],
  ...patch,
});

describe("financial engine — Step 2 core outputs", () => {
  it("converts frequencies to monthly", () => {
    assert.equal(round2(toMonthly(1200, "weekly")), 5200);
    assert.equal(round2(toMonthly(1200, "biweekly")), 2600);
    assert.equal(toMonthly(1000, "twice_monthly"), 2000);
    assert.equal(toMonthly(3000, "quarterly"), 1000);
    assert.equal(toMonthly(12000, "annual"), 1000);
  });

  it("computes the core outputs", () => {
    const c = coreOutputs(base());
    assert.equal(c.N, 7500);
    assert.equal(c.G, 9000);
    assert.equal(c.E, 3000);
    assert.equal(c.D, 500);
    assert.equal(c.currentExpenses, 3900); // E + D + A
    assert.equal(c.surplus, 3600);
    assert.equal(c.unallocated, 3600 - 500 - 250);
    assert.equal(round2(c.dti!), round2((100 * 300) / 9000));
    assert.equal(c.creditUtilization, 50);
    assert.equal(c.monthlyInterest, 200);
    assert.equal(c.netWorth, 6000 - 10000);
    assert.equal(c.essentialObligations, 3300);
    assert.equal(c.emergencySavings, 5000);
  });

  it("treats missing as missing, not zero, and returns N/A for unavailable denominators", () => {
    const c = coreOutputs(base({ incomes: [{ id: "i", label: "Wages", kind: "wages", owner: "member", gross: null, net: null, frequency: "monthly", taxable: true, recurring: true, confirmed: true }] }));
    assert.equal(c.N, null);
    assert.equal(c.G, null);
    assert.equal(c.dti, null);
    assert.equal(c.cashFlowMargin, null);
    assert.ok(c.missing.length >= 2);
  });

  it("uses M when actual payment is missing and labels the estimate", () => {
    const d = base().debts[0];
    const c = coreOutputs(base({ debts: [{ ...d, actualPayment: null }] }));
    assert.equal(c.debtPaymentsUsed, 300);
    assert.equal(c.debtPaymentsEstimated, true);
  });

  it("excludes temporary or unconfirmed income from the baseline", () => {
    const inc = base().incomes;
    const c = coreOutputs(base({ incomes: [...inc, { id: "t", label: "Hazard pay", kind: "military_pay", owner: "member", gross: 250, net: 225, frequency: "monthly", taxable: false, recurring: false, confirmed: true }] }));
    assert.equal(c.N, 7500);
    assert.equal(c.excludedIncome, 225);
  });

  it("does not double count a mortgage linked to a debt", () => {
    const data = base({
      expenses: [{ id: "m", category: "mortgage", label: "Mortgage", amount: 1800, frequency: "monthly", essential: true, linkedDebtId: "d2" }],
      debts: [{ id: "d2", nickname: "Mortgage", type: "mortgage", balance: 250000, apr: 0.06, minPayment: 1800, actualPayment: 1800, remainingMonths: 300, status: "current", creditLimit: null, preService: false }],
    });
    const c = coreOutputs(data);
    assert.equal(c.E, 0);
    assert.equal(c.currentExpenses, 1800);
  });

  it("marks utilization partial when a limit is missing", () => {
    const d = base().debts[0];
    const c = coreOutputs(base({ debts: [d, { ...d, id: "d9", creditLimit: null }] }));
    assert.equal(c.utilizationPartial, true);
    assert.equal(c.creditUtilization, 50);
  });
});

describe("financial engine — Step 3 budget and emergency fund", () => {
  it("matches the personalized budget example ($1,125 monthly, $259.62 weekly)", () => {
    const b = personalizedBudget({ N: 7500, E: 3000, M: 1000, S: 500, I: 1000, X: 500, bufferRate: 0.05 });
    assert.equal(b.buffer, 375);
    assert.equal(b.monthlyAllowance, 1125);
    assert.equal(round2(b.weeklyAllowance), 259.62);
    assert.equal(b.shortfall, 0);
  });
  it("reports a shortfall instead of a negative allowance", () => {
    const b = personalizedBudget({ N: 3000, E: 2500, M: 600, S: 0, I: 0, X: 0, bufferRate: 0.05 });
    assert.equal(b.monthlyAllowance, 0);
    assert.equal(b.shortfall, 250);
  });
  it("computes 50/30/20 targets and variance", () => {
    const rows = budget503020(5000, { essentials: 3000, wants: 1000, goals: 1000 })!;
    assert.deepEqual(rows.map((r) => r.variance), [500, -500, 0]);
    assert.equal(budget503020(null, { essentials: 0, wants: 0, goals: 0 }), null);
  });
  it("matches the emergency fund example (1.25 months, $7,000 left, 14 months)", () => {
    const e = emergencyFund({ essentialObligations: 4000, saved: 5000, coverageMonths: 3, monthlyContribution: 500, monthsUntilTarget: null })!;
    assert.equal(e.coverage, 1.25);
    assert.equal(e.target, 12000);
    assert.equal(e.remaining, 7000);
    assert.equal(e.monthsToGoal, 14);
  });
  it("shows zero remaining when met and a shortfall (no timeline) when unfunded", () => {
    assert.equal(emergencyFund({ essentialObligations: 1000, saved: 5000, coverageMonths: 3, monthlyContribution: 0, monthsUntilTarget: null })!.remaining, 0);
    const e = emergencyFund({ essentialObligations: 1000, saved: 0, coverageMonths: 3, monthlyContribution: 0, monthsUntilTarget: null })!;
    assert.equal(e.monthsToGoal, null);
    assert.equal(e.unfunded, true);
  });
});

describe("financial engine — loan engine, housing, vehicle", () => {
  it("round-trips payment and principal, including a zero rate", () => {
    const P = loanPayment(300000, 0.06, 360);
    assert.equal(round2(P), 1798.65);
    assert.equal(round2(loanPrincipal(P, 0.06, 360)), 300000);
    assert.equal(loanPayment(12000, 0, 48), 250);
    assert.equal(loanPrincipal(250, 0, 48), 12000);
    assert.equal(round2(remainingBalance(12000, 0, 250, 12)), 9000);
    assert.equal(loanMonths(12000, 0, 250), 48);
    assert.equal(loanMonths(10000, 0.24, 150), null); // payment below interest
  });
  it("caps the housing budget by the lowest of A, B1 and C and flags infeasible plans", () => {
    const h = housingAffordability({ N: 7500, G: 9000, netRatio: 0.25, grossRatio: 0.36, otherDebt: 300, nonHousingSpending: 2500, S: 500, I: 250, X: 100, buffer: 375, rate: 0.065, termYears: 30, downPayment: 20000, fixedCosts: 450, taxRate: 0.012, financedFixedFees: 0, fundingFeeRate: 0 })!;
    assert.equal(h.A, 1875);
    assert.equal(h.B1, 9000 * 0.36 - 300);
    assert.equal(h.budget, 1875);
    assert.ok(Math.abs(h.allIn - h.budget) < 1, "all-in cost uses the whole budget");
    assert.ok(h.feasible);
    const bad = housingAffordability({ N: 3000, G: null, netRatio: 0.25, grossRatio: 0.36, otherDebt: 0, nonHousingSpending: 2000, S: 0, I: 0, X: 0, buffer: 150, rate: 0.065, termYears: 30, downPayment: 0, fixedCosts: 900, taxRate: 0.01, financedFixedFees: 0, fundingFeeRate: 0 })!;
    assert.equal(bad.ratioCheck, "gross_unavailable");
    assert.equal(bad.feasible, false);
  });
  it("solves vehicle price with trade-in equity and sales tax", () => {
    const v = vehicleAffordability({ N: 6000, transportationRatio: 0.15, remainingTransport: 0, otherSpending: 3000, S: 300, I: 0, X: 0, buffer: 300, rate: 0, termMonths: 60, ownershipCosts: 300, downPayment: 2000, tradeValue: 5000, tradePayoff: 6000, financedFees: 0, salesTaxRate: 0.06 });
    assert.equal(v.totalCost, 900);
    assert.equal(v.payment, 600);
    assert.equal(v.loan, 36000);
    assert.equal(v.tradeEquity, -1000);
    assert.ok(v.flags.negativeEquity);
    assert.equal(round2(v.price), round2((36000 + 2000 - 1000) / 1.06));
  });
  it("flags a combined plan that spends the same cash twice", () => {
    const p = combinedPlan({ N: 7000, housing: 2500, transportation: 700, otherEssentials: 1500, otherDebt: 300, discretionary: 800, S: 400, I: 300, X: 0, buffer: 350, availableCash: 30000, homeCash: 25000, vehicleCash: 8000, otherPurchases: 0 });
    assert.equal(p.remainingCashFlow, 150);
    assert.equal(p.remainingCash, -3000);
    assert.equal(p.feasible, false);
  });
});

describe("financial engine — retirement, investment and debt", () => {
  it("matches the retirement example ($3,000 gap → $900,000 at 4%)", () => {
    const r = retirementPlan({ currentAge: 40, retirementAge: 60, desiredMonthly: 8000, otherIncome: 5000, basis: "before_tax", withdrawalTaxRate: 0, withdrawalRate: 0.04, inflation: 0, currentBalance: 0, monthlyContribution: 0, growth: 0 })!;
    assert.equal(r.monthlyGap, 3000);
    assert.equal(r.portfolioToday, 900000);
  });
  it("grosses up after-tax targets and shows the gap at retirement age = current age", () => {
    const r = retirementPlan({ currentAge: 60, retirementAge: 60, desiredMonthly: 4000, otherIncome: 1000, basis: "after_tax", withdrawalTaxRate: 0.2, withdrawalRate: 0.04, inflation: 0.025, currentBalance: 100000, monthlyContribution: 500, growth: 0.07 })!;
    assert.equal(r.months, 0);
    assert.equal(r.grossNeed, 45000);
    assert.equal(r.portfolioToday, 1125000);
    assert.equal(r.fundingGapNow, 1025000);
    assert.equal(r.requiredMonthly, null);
  });
  it("projects future value and solves the required contribution (incl. zero growth)", () => {
    assert.equal(futureValue(1000, 100, 0, 12), 2200);
    assert.equal(requiredContribution(2200, 1000, 0, 12), 100);
    const fv = futureValue(10000, 500, 0.07, 240);
    assert.equal(round2(requiredContribution(fv, 10000, 0.07, 240)!), 500);
  });
  it("pays debts off faster with avalanche than current, and snowball clears the smallest first", () => {
    const debts = [
      { id: "a", name: "Card A", balance: 2000, apr: 0.22, payment: 60 },
      { id: "b", name: "Card B", balance: 6000, apr: 0.28, payment: 180 },
    ];
    const current = simulatePayoff(debts, "current");
    const avalanche = simulatePayoff(debts, "avalanche", 200);
    const snowball = simulatePayoff(debts, "snowball", 200);
    assert.ok(avalanche.months! < current.months!);
    assert.ok(avalanche.totalInterest <= snowball.totalInterest + 0.01);
    assert.ok(snowball.payoffMonth.a! < snowball.payoffMonth.b!);
  });
  it("flags non-amortizing debts and caps the horizon", () => {
    const r = simulatePayoff([{ id: "x", name: "Stuck", balance: 10000, apr: 0.3, payment: 100 }], "current");
    assert.deepEqual(r.nonAmortizing, ["Stuck"]);
    assert.equal(r.months, null);
    assert.ok(r.capped);
  });
});

describe("financial engine — military", () => {
  it("matches the TSP/BRS example ($225 personal + $225 government)", () => {
    const t = tspContribution({ basicPay: 4500, rate: 0.05, matchEligible: true, autoEligible: true });
    assert.equal(round2(t.personal), 225);
    assert.equal(round2(t.government), 225);
    assert.equal(round2(t.total), 450);
    assert.equal(t.unusedMatch, 0);
    assert.equal(brsMatchRate(0.02), 0.02);
    assert.equal(round2(tspContribution({ basicPay: 4500, rate: 0.02, matchEligible: true, autoEligible: true }).unusedMatch), 90);
  });
  it("matches the pension example ($3,000 legacy, $2,400 BRS)", () => {
    assert.equal(militaryPension({ high36: 6000, years: 20, system: "high3" }), 3000);
    assert.equal(militaryPension({ high36: 6000, years: 20, system: "brs" }), 2400);
    assert.equal(reservePension({ points: 3600, retiredPayBase: 6000, system: "high3" }).monthly, 1500);
  });
  it("matches the civilian salary example (~$101,299)", () => {
    assert.equal(Math.round(grossSalaryFor(5800 + 700, 0, 0.23)), 101299);
  });
  it("keeps temporary pay out of the baseline", () => {
    const m = militaryCompensation({ basicPay: 4000, bah: 1800, bas: 460, oha: 0, cola: 0, specialPay: 0, temporaryPay: 450, taxes: 500, deductions: 300 });
    assert.equal(m.cash, 6710);
    assert.equal(m.baselineNet, 5460);
  });
  it("matches the separation example ($21,000 target, $888.89/month)", () => {
    const s = separationReadiness({ civilianExpenses: 6000, reliableIncome: 3000, coverageMonths: 6, oneTimeCosts: 3000, contingency: 0, designated: 5000, monthsToSeparation: 18 });
    assert.equal(s.target, 21000);
    assert.equal(round2(s.monthlyTarget!), 888.89);
  });
  it("plans deployment, PCS, Guard activation and spouse employment", () => {
    const d = deploymentPlan({ normalNet: 5000, tempPayChange: 900, taxSavings: 300, normalExpenses: 4000, eliminated: 400, additional: 200, months: 9 });
    assert.equal(d.surplus, 2400);
    assert.equal(d.extraSavings, 1400 * 9);
    const p = pcsPlan({ movingExpenses: 8000, reimbursements: 5000, tempIncomeLoss: 1000, contingency: 500, designated: 1500, monthsToMove: 6, costsBeforeReimbursement: 6000, advances: 2000, newSurplus: 800, currentSurplus: 1000 });
    assert.deepEqual([p.netCost, p.target, p.monthlySavings, p.upfrontCash, p.cashFlowChange], [3000, 4500, 500, 4000, -200]);
    const g = guardReserve({ annualReserveNet: 6000, civilianNet: 5000, otherNet: 0, continuingCivilian: 0, activationNet: 4500, differentialPay: 300, activatedExpenses: 5200, months: 6, oneTime: 500 });
    assert.equal(g.normal, 5500);
    assert.equal(g.reserve, 400 * 6 + 500);
    const sp = spousePlanning({ remainingReliableIncome: 4000, essentialObligations: 4500, unemploymentMonths: 4, additionalNet: 2500, childcare: 1200, transport: 200, otherWorkCosts: 100, desiredSurplus: 300, licensing: 400, certifications: 600, jobSearch: 200 });
    assert.deepEqual([sp.interruptionFund, sp.netEmploymentBenefit, sp.relocationFund, sp.childcareAffordability], [2000, 1000, 1200, 2100]);
  });
  it("matches the SCRA example ($1,800)", () => {
    assert.equal(round2(scraDifference(15000, 0.18)), 1800);
  });
});

describe("financial engine — stress tests, goals, refinancing and analytics", () => {
  it("runs a stress test and states when obligations are covered", () => {
    const s = stressTest({ selectedIncome: 4000, unaffectedIncome: 2000, lossRate: 0.5, essentialObligations: 5000, expenseIncrease: 0, oneTimeCosts: 1000, accessibleSavings: 7000, desiredMonths: 6 });
    assert.equal(s.monthlyGap, 1000);
    assert.equal(s.runwayMonths, 6);
    assert.equal(s.additionalReserve, 0);
    const ok = stressTest({ selectedIncome: 4000, unaffectedIncome: 2000, lossRate: 0.1, essentialObligations: 3000, expenseIncrease: 0, oneTimeCosts: 2000, accessibleSavings: 500, desiredMonths: 3 });
    assert.equal(ok.covered, true);
    assert.equal(ok.unfundedImmediate, 1500);
  });
  it("tracks goals, refinancing break-even and history changes", () => {
    const g = goalPlan({ target: 10000, designated: 12000, monthsToGoal: 10, contribution: 0 });
    assert.equal(g.remaining, 0);
    assert.equal(g.visualProgress, 100);
    const r = refinance({ existingPayment: 600, existingRemainingRepayment: 30000, newPrincipal: 20000, newRate: 0, newTermMonths: 50, financedFees: 0, upfrontFees: 600 });
    assert.equal(r.newPayment, 400);
    assert.equal(r.breakEvenMonths, 3);
    assert.deepEqual(change(1200, 1000), { dollar: 200, percent: 20 });
    assert.deepEqual(change(100, 0), { dollar: 100, percent: null });
    assert.equal(ratioChange(30, 36), -6);
    assert.equal(bridgeReserve(5000, [{ months: 24, income: 2000 }, { months: 36, income: 4000 }]).reserve, 3000 * 24 + 1000 * 36);
  });
  it("classifies indicators at the documented thresholds", () => {
    assert.deepEqual([-1, 0, 10, 20].map((m) => cashFlowIndicator(m)), ["priority", "attention", "stable", "strong"]);
    assert.deepEqual([0.5, 1, 3, 6].map((m) => emergencyIndicator(m)), ["critical", "attention", "stable", "strong"]);
    assert.deepEqual([19, 20, 36, 43].map((m) => dtiIndicator(m)), ["low", "moderate", "elevated", "high"]);
    assert.equal(cashFlowIndicator(null), "na");
  });
  it("computes appointment analytics", () => {
    const a = appointmentAnalytics({ completed: 8, noShows: 2, completedWithReport: 6, meetingMinutes: [38, 40, 42], publicationHours: [2, 4], paidRevenue: 300, paidAppointments: 4 });
    assert.deepEqual([a.completionRate, a.noShowRate, a.publicationRate, a.averageMinutes, a.averagePublicationHours, a.averagePaidRevenue], [80, 20, 75, 40, 3, 75]);
  });
});
