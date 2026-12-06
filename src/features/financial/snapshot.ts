/**
 * Turns questionnaire / profile data into the full set of Financial Snapshot results, using only the modules that
 * apply. Also: missing-field checks, publish validation and history comparisons. Pure.
 */
import type {
  AssessmentType, FinancialData, FinancialModule, IndicatorThresholds, PlanningAssumptions, ScenarioKind, SnapshotDraft,
} from "../../types/financial.ts";
import {
  CALCULATION_VERSION, budget503020, change, cashFlowIndicator, coreOutputs, deploymentPlan, dtiIndicator, emergencyFund, emergencyIndicator,
  grossSalaryFor, guardReserve, housingAffordability, investmentCapacity, lifestyleNetTarget, militaryCompensation, militaryPension, pcsPlan,
  personalizedBudget, retirementPlan, riskFlags, scraDifference, separationReadiness, simulatePayoff, spousePlanning, startupTarget, stressTest,
  tspContribution, vehicleAffordability, availablePurchaseCash, termComparison, combinedPlan, reservePension, ratioChange, type CoreOutputs, type IndicatorLevel,
} from "./engine.ts";
import { assessmentInfo, BENEFIT_SCREENING, type EligibilityLabel } from "./assessments.ts";

const n0 = (v: number | null | undefined) => (typeof v === "number" && Number.isFinite(v) ? v : 0);

export interface SnapshotResults {
  calculationVersion: string;
  core: CoreOutputs;
  indicators: { cashFlow: IndicatorLevel; emergency: IndicatorLevel; dti: IndicatorLevel; emergencyMonths: number | null };
  flags: string[];
  budget: { personalized: ReturnType<typeof personalizedBudget> | null; split: ReturnType<typeof budget503020> };
  emergency: ReturnType<typeof emergencyFund>;
  housing?: { comfortable: ReturnType<typeof housingAffordability>; maximum: ReturnType<typeof housingAffordability>; availableCash: number; closingCash: number; cashShort: boolean };
  vehicle?: ReturnType<typeof vehicleAffordability> & { terms: ReturnType<typeof termComparison> };
  combined?: ReturnType<typeof combinedPlan>;
  retirement?: { scenarios: { growth: number; plan: ReturnType<typeof retirementPlan> }[]; otherIncome: number; capacity: number };
  debt?: { current: ReturnType<typeof simulatePayoff>; snowball: ReturnType<typeof simulatePayoff>; avalanche: ReturnType<typeof simulatePayoff> };
  stress?: { label: string; result: ReturnType<typeof stressTest> }[];
  militaryPay?: ReturnType<typeof militaryCompensation> & { source: "les_net" | "components" };
  tsp?: ReturnType<typeof tspContribution>;
  pension?: { high3: number | null; brs: number | null; reserve: ReturnType<typeof reservePension> | null; note: string };
  civilianSalary?: { netTarget: number; grossAnnual: number };
  separation?: ReturnType<typeof separationReadiness>;
  deployment?: ReturnType<typeof deploymentPlan>;
  pcs?: ReturnType<typeof pcsPlan>;
  guard?: ReturnType<typeof guardReserve>;
  spouse?: ReturnType<typeof spousePlanning>;
  business?: { target: number };
  benefits?: { id: string; name: string; eligibility: EligibilityLabel; hardship: boolean; note: string }[];
}

export const hasMilitary = (data: FinancialData) => !!data.military && data.military.component !== "none";

/** Monthly debt payments that belong to housing or transportation (to avoid counting them twice in those modules). */
function debtOf(data: FinancialData, types: string[]) {
  return data.debts.filter((d) => types.includes(d.type)).reduce((n, d) => n + n0(d.minPayment), 0);
}
function expenseOf(data: FinancialData, cats: string[]) {
  return data.expenses.filter((e) => cats.includes(e.category) && !e.linkedDebtId).reduce((n, e) => n + n0(e.amount), 0);
}

const HOUSING_CATS = ["rent", "mortgage", "property_tax", "home_insurance", "hoa", "utilities", "home_maintenance"];
const TRANSPORT_CATS = ["vehicle_payment", "auto_insurance", "fuel", "registration", "vehicle_repairs"];

export function computeSnapshot(data: FinancialData, assumptions: PlanningAssumptions, thresholds: IndicatorThresholds, modules: FinancialModule[]): SnapshotResults {
  const on = (m: FinancialModule) => modules.includes(m);
  const core = coreOutputs(data);
  const N = core.N;
  const M = n0(core.M);
  const buffer = n0(N) * assumptions.bufferRate;
  const emergencyMonths = core.essentialObligations && core.essentialObligations > 0 ? core.emergencySavings / core.essentialObligations : null;
  const emergencyGoal = data.goals.find((g) => g.kind === "emergency");

  const res: SnapshotResults = {
    calculationVersion: CALCULATION_VERSION,
    core,
    indicators: { cashFlow: cashFlowIndicator(core.cashFlowMargin, thresholds), emergency: emergencyIndicator(emergencyMonths, thresholds), dti: dtiIndicator(core.dti, thresholds), emergencyMonths },
    flags: [],
    budget: {
      personalized: N === null ? null : personalizedBudget({ N, E: core.E, M, S: core.S, I: core.I, X: core.X, bufferRate: assumptions.bufferRate }),
      split: budget503020(N, { essentials: core.E + M, wants: core.D, goals: core.S + core.I + core.X }, assumptions.budgetSplit),
    },
    emergency: emergencyFund({ essentialObligations: core.essentialObligations, saved: core.emergencySavings, coverageMonths: assumptions.emergencyMonths, monthlyContribution: emergencyGoal?.monthlyContribution ?? core.S, monthsUntilTarget: null }),
  };

  const protectedCash = core.reserved;
  const availableCash = availablePurchaseCash(core.liquidAssets, protectedCash);

  if (on("housing") && N !== null) {
    const h = data.planning.housing ?? { downPayment: 0, fixedCosts: 450, taxRate: 0.011, fundingFeeRate: 0, financedFees: 0, closingCosts: 0, existingHousingEnds: true, vaVerified: false };
    const housingNow = h.existingHousingEnds ? expenseOf(data, HOUSING_CATS) + debtOf(data, ["mortgage"]) : 0;
    const otherDebt = M - debtOf(data, ["mortgage"]);
    const nonHousing = core.E + core.D + n0(core.debtPaymentsUsed) - housingNow;
    const common = { N, G: core.G, otherDebt, nonHousingSpending: nonHousing, S: core.S, I: core.I, X: core.X, buffer, rate: assumptions.mortgageRate, termYears: assumptions.mortgageTermYears, downPayment: h.downPayment, fixedCosts: h.fixedCosts, taxRate: h.taxRate, financedFixedFees: h.financedFees, fundingFeeRate: h.fundingFeeRate };
    const closing = h.downPayment + h.closingCosts;
    res.housing = {
      comfortable: housingAffordability({ ...common, netRatio: assumptions.housingNetComfortable, grossRatio: assumptions.housingGrossComfortable }),
      maximum: housingAffordability({ ...common, netRatio: assumptions.housingNetMaximum, grossRatio: assumptions.housingGrossMaximum }),
      availableCash, closingCash: closing, cashShort: closing > availableCash,
    };
  }

  if (on("vehicle") && N !== null) {
    const v = data.planning.vehicle ?? { downPayment: 0, tradeValue: 0, tradePayoff: 0, ownershipCosts: 300, salesTaxRate: 0.06, replacesExisting: true };
    const transportNow = expenseOf(data, TRANSPORT_CATS) + debtOf(data, ["auto"]);
    const remainingTransport = v.replacesExisting ? 0 : transportNow;
    const other = core.E + core.D + n0(core.debtPaymentsUsed) - transportNow;
    const out = vehicleAffordability({ N, transportationRatio: assumptions.transportationRatio, remainingTransport, otherSpending: other, S: core.S, I: core.I, X: core.X, buffer, rate: assumptions.vehicleRate, termMonths: assumptions.vehicleTermMonths, ownershipCosts: v.ownershipCosts, downPayment: v.downPayment, tradeValue: v.tradeValue, tradePayoff: v.tradePayoff, financedFees: 0, salesTaxRate: v.salesTaxRate });
    res.vehicle = { ...out, terms: termComparison(out.loan, assumptions.vehicleRate) };
  }

  if (on("combined") && N !== null && res.housing?.comfortable && res.vehicle) {
    // Proposed housing and vehicle replace today's housing and transportation costs; the same cash is never used twice.
    res.combined = combinedPlan({
      N, housing: res.housing.comfortable.allIn, transportation: res.vehicle.totalCost,
      otherEssentials: Math.max(0, core.E - expenseOf(data, [...HOUSING_CATS, ...TRANSPORT_CATS])),
      otherDebt: M - debtOf(data, ["mortgage", "auto"]), discretionary: core.D, S: core.S, I: core.I, X: core.X, buffer,
      availableCash, homeCash: res.housing.closingCash, vehicleCash: data.planning.vehicle?.downPayment ?? 0, otherPurchases: 0,
    });
  }

  if ((on("retirement") || on("investment")) && N !== null) {
    const age = data.identity.age;
    const desiredAge = data.retirement.desiredAge;
    const otherIncome = data.incomes.filter((i) => ["pension", "va_compensation", "social_security"].includes(i.kind) && i.confirmed).reduce((n, i) => n + n0(i.net ?? i.gross), 0);
    const retirementBalance = data.assets.filter((a) => a.type === "retirement").reduce((n, a) => n + n0(a.balance), 0) + n0(data.military?.tspTraditional) + n0(data.military?.tspRoth);
    const contribution = n0(data.contributions.payrollRetirement) + n0(data.contributions.employerMatch) + core.I;
    res.retirement = {
      otherIncome,
      capacity: investmentCapacity({ N, E: core.E, M, discretionary: core.D, S: core.S, X: core.X, buffer }),
      scenarios: assumptions.growthRates.map((growth) => ({
        growth,
        plan: retirementPlan({ currentAge: age, retirementAge: desiredAge, desiredMonthly: data.retirement.desiredMonthlyIncome, otherIncome, basis: data.retirement.basis, withdrawalTaxRate: assumptions.effectiveTaxRate, withdrawalRate: assumptions.withdrawalRate, inflation: assumptions.inflation, currentBalance: retirementBalance, monthlyContribution: contribution, growth }),
      })),
    };
  }

  if (on("debt") && data.debts.length) {
    const debts = data.debts.filter((d) => n0(d.balance) > 0).map((d) => ({ id: d.id, name: d.nickname, balance: n0(d.balance), apr: n0(d.apr), payment: n0(d.actualPayment ?? d.minPayment) }));
    res.debt = { current: simulatePayoff(debts, "current"), snowball: simulatePayoff(debts, "snowball", core.X), avalanche: simulatePayoff(debts, "avalanche", core.X) };
  }

  if (on("stress") && N !== null) {
    const primary = data.incomes.filter((i) => i.recurring && i.confirmed).sort((a, b) => n0(b.net) - n0(a.net))[0];
    const selected = primary ? n0(primary.net) : 0;
    const rest = N - selected;
    const obligations = n0(core.essentialObligations);
    res.stress = [0.1, 0.25, 0.5, 1].map((loss) => ({
      label: `${Math.round(loss * 100)}% loss of ${primary?.label ?? "primary income"}`,
      result: stressTest({ selectedIncome: selected, unaffectedIncome: rest, lossRate: loss, essentialObligations: obligations, expenseIncrease: 0, oneTimeCosts: 0, accessibleSavings: core.emergencySavings, desiredMonths: assumptions.emergencyMonths }),
    }));
  }

  const mil = data.military;
  if (mil && on("military_pay")) {
    const l = mil.les;
    if (l.mode === "components") {
      res.militaryPay = { ...militaryCompensation({ basicPay: n0(l.basicPay), bah: n0(l.bah), bas: n0(l.bas), oha: n0(l.oha), cola: n0(l.cola), specialPay: n0(l.specialPay), temporaryPay: n0(l.temporaryPay), taxes: n0(l.taxes), deductions: n0(l.deductions) }), source: "components" };
    } else if (l.netPay !== null) {
      res.militaryPay = { cash: l.netPay, recurringCash: l.netPay, net: l.netPay, baselineNet: l.netPay - n0(l.temporaryPay), annualCash: (l.netPay - n0(l.temporaryPay)) * 12, source: "les_net" };
    }
  }
  if (mil && on("tsp") && mil.les.basicPay !== null && mil.tspRate !== null) {
    const brs = mil.retirementSystem === "brs";
    res.tsp = tspContribution({ basicPay: mil.les.basicPay, rate: mil.tspRate, matchEligible: brs && mil.matchEligible, autoEligible: brs && mil.matchEligible });
  }
  if (mil && on("pension")) {
    const basic = n0(mil.les.basicPay);
    const years = n0(mil.yearsOfService);
    const high3 = basic && years >= 20 && mil.retirementSystem !== "brs" ? militaryPension({ high36: basic, years, system: "high3" }) : null;
    const brs = basic && years >= 20 && mil.retirementSystem === "brs" ? militaryPension({ high36: basic, years, system: "brs" }) : null;
    const reserve = mil.retirementPoints && basic ? reservePension({ points: mil.retirementPoints, retiredPayBase: basic, system: mil.retirementSystem === "brs" ? "brs" : "high3" }) : null;
    res.pension = { high3, brs, reserve, note: "Gross estimate using current basic pay as a stand-in for the high-36 average. Verify eligibility, start age and system; REDUX and disability retirement need separately validated rules. VA compensation and retired pay may offset each other — concurrent receipt is not assumed." };
  }
  if (on("civilian_salary") && N !== null) {
    const sep = data.planning.separation;
    const netTarget = lifestyleNetTarget(res.militaryPay?.baselineNet ?? N, n0(sep?.civilianExpenses) > 0 ? n0(sep?.civilianExpenses) - core.E - core.D : 0, n0(sep?.reliableIncome));
    res.civilianSalary = { netTarget, grossAnnual: grossSalaryFor(netTarget, n0(data.contributions.payrollRetirement), assumptions.effectiveTaxRate) };
  }
  if (on("separation") && data.planning.separation) {
    const s = data.planning.separation;
    const months = mil?.separationDate ? Math.max(0, Math.round((Date.parse(mil.separationDate) - Date.now()) / (30.44 * 86_400_000))) : assumptions.transitionWindowMonths;
    res.separation = separationReadiness({ civilianExpenses: s.civilianExpenses, reliableIncome: s.reliableIncome, coverageMonths: s.coverageMonths, oneTimeCosts: s.oneTimeCosts, contingency: 0, designated: data.assets.reduce((n, a) => n + n0(a.reserves?.transition), 0), monthsToSeparation: months });
  }
  if (on("deployment") && data.planning.deployment && N !== null && core.currentExpenses !== null) {
    const d = data.planning.deployment;
    res.deployment = deploymentPlan({ normalNet: N, tempPayChange: d.tempPayChange, taxSavings: d.taxSavings, normalExpenses: core.currentExpenses, eliminated: d.eliminated, additional: d.additional, months: n0(mil?.deploymentMonths) || 6 });
  }
  if (on("pcs") && data.planning.pcs) {
    const p = data.planning.pcs;
    const months = mil?.pcsDate ? Math.max(0, Math.round((Date.parse(mil.pcsDate) - Date.now()) / (30.44 * 86_400_000))) : 6;
    const surplus = n0(core.surplus);
    res.pcs = pcsPlan({ movingExpenses: p.movingExpenses, reimbursements: p.reimbursements, tempIncomeLoss: p.tempIncomeLoss, contingency: p.movingExpenses * 0.1, designated: data.assets.reduce((n, a) => n + n0(a.reserves?.pcs), 0), monthsToMove: months, costsBeforeReimbursement: p.costsBeforeReimbursement, advances: p.advances, newSurplus: surplus - p.housingChange, currentSurplus: surplus });
  }
  if (on("guard_reserve") && data.planning.guard) {
    const g = data.planning.guard;
    const civilian = data.incomes.filter((i) => i.kind === "wages" && i.recurring).reduce((n, i) => n + n0(i.net), 0);
    res.guard = guardReserve({ annualReserveNet: g.annualReserveNet, civilianNet: civilian, otherNet: 0, continuingCivilian: g.continuingCivilian, activationNet: g.activationNet, differentialPay: g.differentialPay, activatedExpenses: g.activatedExpenses, months: g.months, oneTime: g.oneTime });
  }
  if (on("spouse") && data.planning.spouse) {
    const s = data.planning.spouse;
    const spouseNet = data.incomes.filter((i) => i.owner === "spouse" && i.recurring).reduce((n, i) => n + n0(i.net), 0);
    res.spouse = spousePlanning({ remainingReliableIncome: n0(N) - spouseNet, essentialObligations: n0(core.essentialObligations), unemploymentMonths: s.unemploymentMonths, additionalNet: spouseNet, childcare: s.childcare, transport: 0, otherWorkCosts: s.workCosts, desiredSurplus: 0, licensing: s.licensing, certifications: s.certifications, jobSearch: s.jobSearch });
  }
  if (on("business_startup") && data.planning.business) {
    const b = data.planning.business;
    res.business = { target: startupTarget({ oneTime: b.oneTime, householdGap: Math.max(0, n0(core.currentExpenses) - (n0(N) - data.incomes.filter((i) => i.kind === "wages").reduce((n, i) => n + n0(i.net), 0))), personalRunway: b.personalRunway, businessExpenses: b.businessExpenses, conservativeRevenue: b.conservativeRevenue, businessRunway: b.businessRunway }) };
  }
  if (on("benefits")) {
    const military = hasMilitary(data);
    const preService = data.debts.filter((d) => d.preService && n0(d.apr) > 0.06);
    res.benefits = BENEFIT_SCREENING.map((b) => {
      let eligibility: EligibilityLabel = military ? "potential" : "not_applicable";
      let note = "";
      if (b.id === "scra") {
        if (!military || mil?.component === "veteran" || mil?.component === "retired") eligibility = "not_applicable";
        else if (preService.length) {
          eligibility = "member_reported";
          const diff = preService.reduce((n, d) => n + scraDifference(n0(d.balance), n0(d.apr)), 0);
          note = `Potential annualized interest difference about $${Math.round(diff).toLocaleString("en-US")} if the 6% cap applies. Not a guaranteed saving or eligibility decision.`;
        } else eligibility = "unknown";
      }
      if (b.id === "va_loan" && data.planning.housing?.vaVerified) eligibility = "verified";
      return { id: b.id, name: b.name, eligibility, hardship: b.hardship, note };
    }).sort((a, b) => Number(b.hardship && core.surplus !== null && core.surplus < 0) - Number(a.hardship && core.surplus !== null && core.surplus < 0));
  }

  res.flags = riskFlags(data, core, thresholds, { unusedMatch: res.tsp?.unusedMatch });
  if (core.debtPaymentsEstimated) res.flags.push("Debt payments estimated from minimums where the actual payment is missing");
  return res;
}

/** Fields the questionnaire still needs, for the assessment type in question. */
export function missingFields(data: FinancialData, type: AssessmentType): string[] {
  const out: string[] = [];
  if (data.identity.age === null) out.push("Age");
  if (!data.identity.state) out.push("State");
  if (data.incomes.length === 0) out.push("At least one income source");
  if (data.expenses.length === 0) out.push("Monthly expenses");
  if (assessmentInfo(type).military) {
    if (!data.military) out.push("Military details");
    else {
      if (!data.military.branch) out.push("Branch");
      if (data.military.les.mode === "net" ? data.military.les.netPay === null : data.military.les.basicPay === null) out.push("LES pay");
    }
  }
  if (type === "retirement" && (data.retirement.desiredAge === null || data.retirement.desiredMonthlyIncome === null)) out.push("Desired retirement age and income");
  if (type === "transition" && !data.planning.separation) out.push("Separation plans");
  if (type === "pcs" && !data.planning.pcs) out.push("PCS move costs");
  if (type === "deployment" && !data.planning.deployment) out.push("Deployment changes");
  if (type === "guard_reserve" && !data.planning.guard) out.push("Guard/Reserve income");
  if (type === "military_family" && !data.planning.spouse) out.push("Spouse employment");
  if (type === "entrepreneur" && !data.planning.business) out.push("Business startup costs");
  return [...out, ...coreOutputs(data).missing];
}

/** Server-side checks before Publish Financial Snapshot (mirrored here for the demo). */
export function publishIssues(draft: SnapshotDraft): string[] {
  const issues: string[] = [];
  if (draft.actions.filter((a) => a.title.trim()).length < 3) issues.push("Add three actions to the action plan.");
  if (draft.findings.filter((f) => f.text.trim()).length === 0) issues.push("Add at least one staff finding.");
  if (draft.scenarios.length === 0) issues.push("Select at least one scenario.");
  if (coreOutputs(draft.inputs).N === null) issues.push("Take-home income is required to publish.");
  return issues;
}

export const SCENARIO_LABEL: Record<ScenarioKind, string> = {
  current: "Current", comfortable: "Comfortable", maximum_housing: "Maximum housing", custom: "Custom", transition: "Transition",
  deployment: "Deployment", pcs: "PCS", single_income: "Single income", retirement: "Retirement",
};

export interface HistoryPoint { label: string; date: string; income: number | null; expenses: number | null; surplus: number | null; debt: number; savings: number; investments: number; netWorth: number; dti: number | null }

export function historyPoint(label: string, date: string, data: FinancialData): HistoryPoint {
  const c = coreOutputs(data);
  return {
    label, date, income: c.N, expenses: c.currentExpenses, surplus: c.surplus, debt: c.totalDebt,
    savings: data.assets.filter((a) => ["checking", "savings", "cd"].includes(a.type)).reduce((n, a) => n + n0(a.balance), 0),
    investments: data.assets.filter((a) => ["retirement", "brokerage"].includes(a.type)).reduce((n, a) => n + n0(a.balance), 0),
    netWorth: c.netWorth, dti: c.dti,
  };
}

export function compareHistory(current: HistoryPoint, previous: HistoryPoint) {
  return {
    income: change(current.income, previous.income),
    expenses: change(current.expenses, previous.expenses),
    surplus: change(current.surplus, previous.surplus),
    debt: change(current.debt, previous.debt),
    debtReduction: previous.debt - current.debt,
    savings: change(current.savings, previous.savings),
    investments: change(current.investments, previous.investments),
    netWorth: change(current.netWorth, previous.netWorth),
    dti: ratioChange(current.dti, previous.dti),
  };
}

export const actionCompletion = (statuses: string[]) => {
  const counted = statuses.filter((s) => s !== "deferred");
  return counted.length ? (100 * counted.filter((s) => s === "completed").length) / counted.length : null;
};
