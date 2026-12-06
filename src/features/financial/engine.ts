/**
 * Financial Readiness calculation engine (Financial Snapshot spec, steps 2–16). Pure and deterministic, no I/O.
 *
 * The spec asks for ONE reusable server-side engine. This module is written so it can move to the server unchanged
 * (no browser or React imports); in this frontend demo the same functions run in the browser. Every function takes
 * monthly amounts and decimal rates. `null` means "missing" and is never treated as zero; a ratio whose
 * denominator is unavailable returns `null` ("N/A").
 */
import type {
  AssetItem, Contributions, DebtItem, ExpenseItem, FinancialData, Frequency, IncomeSource, IndicatorThresholds, PlanningAssumptions,
} from "../../types/financial.ts";

export const CALCULATION_VERSION = "2026.12-1";

/* ───────────────────────── helpers ───────────────────────── */

export const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;
const pos = (n: number) => Math.max(0, n);
const known = (n: number | null | undefined): n is number => typeof n === "number" && Number.isFinite(n);
/** Ratio, or null when the denominator is missing or not positive. */
export const ratio = (num: number | null, den: number | null) => (known(num) && known(den) && den > 0 ? num / den : null);
export const pct = (num: number | null, den: number | null) => {
  const r = ratio(num, den);
  return r === null ? null : r * 100;
};

/** Step 2 — monthly conversion. */
export function toMonthly(amount: number, frequency: Frequency): number {
  switch (frequency) {
    case "weekly": return (amount * 52) / 12;
    case "biweekly": return (amount * 26) / 12;
    case "twice_monthly": return amount * 2;
    case "monthly": return amount;
    case "quarterly": return amount / 3;
    case "annual": return amount / 12;
  }
}

/** A sum that remembers whether anything was missing. `value` is null only when nothing was known. */
export interface KnownSum {
  value: number | null;
  missing: number;
}
function sumKnown(values: (number | null | undefined)[]): KnownSum {
  let total = 0;
  let any = false;
  let missing = 0;
  for (const v of values) {
    if (known(v)) {
      total += v;
      any = true;
    } else missing++;
  }
  return { value: any ? total : null, missing };
}

/* ───────────────────────── Step 2: core outputs ───────────────────────── */

export const isBaselineIncome = (i: IncomeSource) => i.recurring && i.confirmed;

export interface CoreOutputs {
  G: number | null;
  N: number | null;
  E: number;
  D: number;
  M: number | null;
  A: number | null;
  /** Debt payments used in current expenses: A, or M for debts without an actual payment (labelled estimate). */
  debtPaymentsUsed: number | null;
  debtPaymentsEstimated: boolean;
  S: number;
  I: number;
  X: number;
  currentExpenses: number | null;
  surplus: number | null;
  unallocated: number | null;
  cashFlowMargin: number | null;
  totalDebt: number;
  totalAssets: number;
  netWorth: number;
  dti: number | null;
  netDebtBurden: number | null;
  creditUtilization: number | null;
  utilizationPartial: boolean;
  monthlyInterest: number;
  savingsRate: number | null;
  essentialObligations: number | null;
  liquidAssets: number;
  emergencySavings: number;
  reserved: number;
  /** Excluded from baseline: temporary or unconfirmed income (monthly net, or gross when net is missing). */
  excludedIncome: number;
  missing: string[];
}

const LIQUID: AssetItem["type"][] = ["checking", "savings", "cd", "brokerage"];

/** Expenses that are not counted because their payment is already recorded as a debt payment. */
export const countedExpenses = (expenses: ExpenseItem[], debts: DebtItem[]) =>
  expenses.filter((e) => !(e.linkedDebtId && debts.some((d) => d.id === e.linkedDebtId)));

export function monthlyExpense(e: ExpenseItem): number | null {
  return known(e.amount) ? toMonthly(e.amount, e.frequency) : null;
}

export function reservesOf(a: AssetItem) {
  const r = a.reserves ?? {};
  const total = (r.emergency ?? 0) + (r.pcs ?? 0) + (r.transition ?? 0) + (r.other ?? 0);
  // Reserves are portions of the balance, never extra money.
  const cap = known(a.balance) ? a.balance : 0;
  const scale = total > cap && total > 0 ? cap / total : 1;
  return { emergency: (r.emergency ?? 0) * scale, pcs: (r.pcs ?? 0) * scale, transition: (r.transition ?? 0) * scale, other: (r.other ?? 0) * scale, total: Math.min(total, cap) };
}

export function coreOutputs(data: Pick<FinancialData, "incomes" | "expenses" | "debts" | "assets" | "contributions">): CoreOutputs {
  const missing: string[] = [];
  const baseline = data.incomes.filter(isBaselineIncome);
  const gross = sumKnown(baseline.map((i) => (known(i.gross) ? toMonthly(i.gross, i.frequency) : null)));
  const net = sumKnown(baseline.map((i) => (known(i.net) ? toMonthly(i.net, i.frequency) : null)));
  if (gross.missing) missing.push("Gross amount for one or more income sources");
  if (net.missing) missing.push("Take-home amount for one or more income sources");
  const excludedIncome = data.incomes
    .filter((i) => !isBaselineIncome(i))
    .reduce((n, i) => n + (known(i.net) ? toMonthly(i.net, i.frequency) : known(i.gross) ? toMonthly(i.gross, i.frequency) : 0), 0);

  const expenses = countedExpenses(data.expenses, data.debts);
  let E = 0;
  let D = 0;
  for (const e of expenses) {
    const m = monthlyExpense(e);
    if (m === null) {
      missing.push(`Amount for “${e.label}”`);
      continue;
    }
    if (e.essential) E += m;
    else D += m;
  }

  const M = sumKnown(data.debts.map((d) => d.minPayment));
  if (M.missing) missing.push("Minimum payment for one or more debts");
  const A = sumKnown(data.debts.map((d) => d.actualPayment));
  const estimated = data.debts.some((d) => !known(d.actualPayment));
  const used = sumKnown(data.debts.map((d) => (known(d.actualPayment) ? d.actualPayment : d.minPayment)));
  const debtPaymentsUsed = data.debts.length === 0 ? 0 : used.value;

  const c: Contributions = data.contributions;
  const S = c.cashSavings ?? 0;
  const I = c.takeHomeInvesting ?? 0;
  const X = c.extraDebt ?? 0;

  const N = net.value;
  const G = gross.value;
  const currentExpenses = debtPaymentsUsed === null ? null : E + D + debtPaymentsUsed;
  const surplus = known(N) && currentExpenses !== null ? N - currentExpenses : null;

  const totalDebt = data.debts.reduce((n, d) => n + (d.balance ?? 0), 0);
  const totalAssets = data.assets.reduce((n, a) => n + (a.balance ?? 0), 0);
  const liquidAssets = data.assets.filter((a) => LIQUID.includes(a.type)).reduce((n, a) => n + (a.balance ?? 0), 0);
  const emergencySavings = data.assets.reduce((n, a) => n + reservesOf(a).emergency, 0);
  const reserved = data.assets.reduce((n, a) => n + reservesOf(a).total, 0);

  const revolving = data.debts.filter((d) => d.type === "credit_card");
  const withLimit = revolving.filter((d) => known(d.creditLimit) && (d.creditLimit ?? 0) > 0);
  const creditUtilization = withLimit.length ? pct(withLimit.reduce((n, d) => n + (d.balance ?? 0), 0), withLimit.reduce((n, d) => n + (d.creditLimit ?? 0), 0)) : null;
  if (revolving.length > withLimit.length) missing.push("Credit limit for one or more cards");

  const Mv = data.debts.length === 0 ? 0 : M.value;
  return {
    G, N, E, D, M: Mv, A: data.debts.length === 0 ? 0 : A.value,
    debtPaymentsUsed, debtPaymentsEstimated: estimated && data.debts.length > 0,
    S, I, X,
    currentExpenses,
    surplus,
    unallocated: surplus === null ? null : surplus - S - I,
    cashFlowMargin: pct(surplus, N),
    totalDebt, totalAssets, netWorth: totalAssets - totalDebt,
    dti: pct(Mv, G),
    netDebtBurden: pct(Mv, N),
    creditUtilization,
    utilizationPartial: revolving.length > 0 && revolving.length > withLimit.length,
    monthlyInterest: data.debts.reduce((n, d) => n + (known(d.balance) && known(d.apr) ? (d.balance * d.apr) / 12 : 0), 0),
    savingsRate: pct(S + I, N),
    essentialObligations: known(Mv) ? E + Mv : null,
    liquidAssets, emergencySavings, reserved, excludedIncome,
    missing,
  };
}

/* ───────────────────────── Step 3: budget and emergency savings ───────────────────────── */

export function budget503020(N: number | null, actual: { essentials: number; wants: number; goals: number }, split: [number, number, number] = [0.5, 0.3, 0.2]) {
  if (!known(N)) return null;
  const rows = [
    { key: "essentials", label: "Essentials (incl. required debt)", target: split[0] * N, actual: actual.essentials },
    { key: "wants", label: "Wants", target: split[1] * N, actual: actual.wants },
    { key: "goals", label: "Financial goals (savings, investing, extra debt)", target: split[2] * N, actual: actual.goals },
  ];
  return rows.map((r) => ({ ...r, variance: r.actual - r.target }));
}

export interface PersonalBudgetInput { N: number; E: number; M: number; S: number; I: number; X: number; bufferRate: number }
export function personalizedBudget({ N, E, M, S, I, X, bufferRate }: PersonalBudgetInput) {
  const B = N * bufferRate;
  const raw = N - E - M - S - I - X - B;
  const monthly = pos(raw);
  return {
    buffer: B,
    raw,
    monthlyAllowance: monthly,
    shortfall: pos(-raw),
    weeklyAllowance: (monthly * 12) / 52,
    maxBillsAndSpending: pos(N - S - I - X - B),
    maxNonDebtLiving: pos(N - M - S - I - X - B),
  };
}

export interface EmergencyInput {
  essentialObligations: number | null;
  saved: number;
  coverageMonths: number;
  monthlyContribution: number | null;
  monthsUntilTarget: number | null;
}
export function emergencyFund({ essentialObligations, saved, coverageMonths, monthlyContribution, monthsUntilTarget }: EmergencyInput) {
  if (!known(essentialObligations) || essentialObligations <= 0) return null;
  const target = essentialObligations * coverageMonths;
  const remaining = pos(target - saved);
  return {
    target,
    coverage: saved / essentialObligations,
    remaining,
    met: remaining === 0,
    requiredMonthly: remaining === 0 ? 0 : known(monthsUntilTarget) && monthsUntilTarget > 0 ? remaining / monthsUntilTarget : null,
    monthsToGoal: remaining === 0 ? 0 : known(monthlyContribution) && monthlyContribution > 0 ? Math.ceil(remaining / monthlyContribution - 1e-9) : null,
    /** Funding or time is zero and a gap remains: show the shortfall, not a timeline. */
    unfunded: remaining > 0 && !(known(monthlyContribution) && monthlyContribution > 0),
  };
}

/* ───────────────────────── Step 4–5: loan engine, housing, vehicle, combined ───────────────────────── */

/** Monthly payment for principal L at an annual nominal rate over n months. */
export function loanPayment(L: number, annualRate: number, n: number): number {
  if (n <= 0) return 0;
  const r = annualRate / 12;
  return r === 0 ? L / n : (L * r) / (1 - Math.pow(1 + r, -n));
}

/** Principal a monthly payment P supports. */
export function loanPrincipal(P: number, annualRate: number, n: number): number {
  if (n <= 0 || P <= 0) return 0;
  const r = annualRate / 12;
  return r === 0 ? P * n : (P * (1 - Math.pow(1 + r, -n))) / r;
}

/** Balance after k payments. */
export function remainingBalance(L: number, annualRate: number, P: number, k: number): number {
  const r = annualRate / 12;
  return pos(r === 0 ? L - P * k : L * Math.pow(1 + r, k) - (P * (Math.pow(1 + r, k) - 1)) / r);
}

/** Months to repay a fixed loan; null when the payment never covers the interest (non-amortizing). */
export function loanMonths(L: number, annualRate: number, P: number): number | null {
  if (L <= 0) return 0;
  const r = annualRate / 12;
  if (r === 0) return P > 0 ? L / P : null;
  if (P <= r * L) return null;
  return -Math.log(1 - (r * L) / P) / Math.log(1 + r);
}

export interface HousingInput {
  N: number | null;
  G: number | null;
  netRatio: number;
  grossRatio: number;
  /** Required debt payments other than housing. */
  otherDebt: number;
  /** Remaining non-housing expenses + other debt payments + planned discretionary spending. */
  nonHousingSpending: number;
  S: number;
  I: number;
  X: number;
  buffer: number;
  rate: number;
  termYears: number;
  downPayment: number;
  /** Monthly fixed non-loan costs: insurance (incl. flood), HOA, mortgage insurance, utilities, maintenance. */
  fixedCosts: number;
  /** Annual property tax as a decimal of price (costs that vary with price are solved iteratively). */
  taxRate: number;
  financedFixedFees: number;
  /** Financed funding fee rate (0 when exempt — only when verified). */
  fundingFeeRate: number;
}

export interface HousingResult {
  A: number | null;
  B1: number | null;
  C: number | null;
  ratioCheck: "ok" | "gross_unavailable";
  budget: number;
  loanPayment: number;
  loanAmount: number;
  price: number;
  monthlyTax: number;
  allIn: number;
  feasible: boolean;
}

/** Step 4 — housing affordability for one ratio set (call twice for comfortable and maximum). */
export function housingAffordability(h: HousingInput): HousingResult | null {
  if (!known(h.N)) return null;
  const A = h.N * h.netRatio;
  const B1 = known(h.G) && h.G > 0 ? h.G * h.grossRatio - h.otherDebt : null;
  const C = h.N - h.nonHousingSpending - h.S - h.I - h.X - h.buffer;
  const budget = pos(Math.min(A, C, ...(B1 === null ? [] : [B1])));
  const n = h.termYears * 12;
  // Iterate: tax depends on price, price depends on payment, payment depends on tax.
  let price = h.downPayment;
  let tax = 0;
  let P = 0;
  let L = 0;
  for (let i = 0; i < 60; i++) {
    tax = (price * h.taxRate) / 12;
    P = pos(budget - h.fixedCosts - tax);
    L = loanPrincipal(P, h.rate, n);
    const next = h.downPayment + (L - h.financedFixedFees) / (1 + h.fundingFeeRate);
    if (Math.abs(next - price) < 0.005) {
      price = next;
      break;
    }
    price = next;
  }
  price = pos(price);
  tax = (price * h.taxRate) / 12;
  const feasible = budget > h.fixedCosts + tax && L > 0;
  return { A, B1, C, ratioCheck: B1 === null ? "gross_unavailable" : "ok", budget, loanPayment: P, loanAmount: L, price, monthlyTax: tax, allIn: P + h.fixedCosts + tax, feasible };
}

export function closingCash(x: { downPayment: number; nonFinancedFees: number; prepaid: number; credits: number }) {
  return x.downPayment + x.nonFinancedFees + x.prepaid - x.credits;
}

export function availablePurchaseCash(liquidAssets: number, protectedReserves: number) {
  return pos(liquidAssets - protectedReserves);
}

export interface VehicleInput {
  N: number;
  transportationRatio: number;
  /** Transportation costs that remain (other vehicles); excludes the vehicle being replaced. */
  remainingTransport: number;
  /** All other remaining expenses + required debt (excluding this vehicle). */
  otherSpending: number;
  S: number;
  I: number;
  X: number;
  buffer: number;
  rate: number;
  termMonths: number;
  /** Monthly insurance, fuel, maintenance, registration, parking/tolls for the new vehicle. */
  ownershipCosts: number;
  downPayment: number;
  tradeValue: number;
  tradePayoff: number;
  financedFees: number;
  salesTaxRate: number;
}

export function vehicleAffordability(v: VehicleInput) {
  const ratioBudget = v.N * v.transportationRatio - v.remainingTransport;
  const cashFlowBudget = v.N - v.otherSpending - v.S - v.I - v.X - v.buffer;
  const totalCost = pos(Math.min(ratioBudget, cashFlowBudget));
  const payment = pos(totalCost - v.ownershipCosts);
  const loan = loanPrincipal(payment, v.rate, v.termMonths);
  const tradeEquity = v.tradeValue - v.tradePayoff;
  const price = pos((loan + v.downPayment + tradeEquity - v.financedFees) / (1 + v.salesTaxRate));
  const totalInterest = pos(payment * v.termMonths - loan);
  return {
    ratioBudget, cashFlowBudget, totalCost, payment, loan, tradeEquity, price, totalInterest,
    flags: {
      negativeEquity: tradeEquity < 0,
      ownershipExceedsBudget: v.ownershipCosts >= totalCost,
      longTerm: v.termMonths > 60,
    },
  };
}

/** Same price financed over 36–84 months. */
export function termComparison(financed: number, annualRate: number, terms = [36, 48, 60, 72, 84]) {
  return terms.map((n) => {
    const payment = loanPayment(financed, annualRate, n);
    return { months: n, payment, interest: pos(payment * n - financed), risk: n > 60 ? "Long term: likely to owe more than the vehicle is worth for longer." : "" };
  });
}

export function combinedPlan(x: {
  N: number; housing: number; transportation: number; otherEssentials: number; otherDebt: number; discretionary: number;
  S: number; I: number; X: number; buffer: number; availableCash: number; homeCash: number; vehicleCash: number; otherPurchases: number;
}) {
  const remainingCashFlow = x.N - x.housing - x.transportation - x.otherEssentials - x.otherDebt - x.discretionary - x.S - x.I - x.X - x.buffer;
  const remainingCash = x.availableCash - x.homeCash - x.vehicleCash - x.otherPurchases;
  return { remainingCashFlow, remainingCash, feasible: remainingCashFlow >= 0 && remainingCash >= 0 };
}

/* ───────────────────────── Step 6–7: retirement, investment, debt ───────────────────────── */

export const monthlyRate = (annualEffective: number) => Math.pow(1 + annualEffective, 1 / 12) - 1;

export function futureValue(PV: number, PMT: number, annualGrowth: number, n: number) {
  const r = monthlyRate(annualGrowth);
  if (r === 0) return PV + PMT * n;
  const g = Math.pow(1 + r, n);
  return PV * g + (PMT * (g - 1)) / r;
}

export function requiredContribution(FV: number, PV: number, annualGrowth: number, n: number): number | null {
  if (n <= 0) return null;
  const r = monthlyRate(annualGrowth);
  if (r === 0) return pos((FV - PV) / n);
  const g = Math.pow(1 + r, n);
  return pos(((FV - PV * g) * r) / (g - 1));
}

export interface RetirementInput {
  currentAge: number | null;
  retirementAge: number | null;
  desiredMonthly: number | null;
  /** Other income available at retirement age, on the same basis as the desired income. */
  otherIncome: number;
  basis: "before_tax" | "after_tax";
  withdrawalTaxRate: number;
  withdrawalRate: number;
  inflation: number;
  currentBalance: number;
  /** Personal + employer monthly contributions. */
  monthlyContribution: number;
  growth: number;
}

export function retirementPlan(x: RetirementInput) {
  if (!known(x.currentAge) || !known(x.retirementAge) || !known(x.desiredMonthly)) return null;
  const years = pos(x.retirementAge - x.currentAge);
  const n = years * 12;
  const inflator = Math.pow(1 + x.inflation, years);
  const monthlyGap = pos(x.desiredMonthly - x.otherIncome);
  const annualNeed = monthlyGap * 12;
  const grossNeed = x.basis === "after_tax" ? annualNeed / (1 - x.withdrawalTaxRate) : annualNeed;
  const portfolioToday = grossNeed / x.withdrawalRate;
  const portfolioFuture = portfolioToday * inflator;
  const projected = n === 0 ? x.currentBalance : futureValue(x.currentBalance, x.monthlyContribution, x.growth, n);
  // Convert the projection back to today's dollars to compare like with like.
  const projectedWithdrawal = (projected * x.withdrawalRate) / 12;
  const projectedIncomeFuture = projectedWithdrawal + x.otherIncome * inflator;
  return {
    years, months: n,
    futureMonthlyTarget: x.desiredMonthly * inflator,
    monthlyGap, annualNeed, grossNeed, portfolioToday, portfolioFuture,
    projected, projectedWithdrawal,
    projectedIncomeToday: projectedIncomeFuture / inflator,
    shortfallToday: pos(x.desiredMonthly - projectedIncomeFuture / inflator),
    fundingProgress: pct(x.currentBalance, portfolioToday),
    projectedFunding: pct(projected, portfolioFuture),
    requiredMonthly: requiredContribution(portfolioFuture, x.currentBalance, x.growth, n),
    fundingGapNow: n === 0 ? pos(portfolioToday - x.currentBalance) : null,
  };
}

/** Required portfolio for alternative retirement ages (target in future dollars at that age). */
export function alternativeAges(x: RetirementInput, ages: number[]) {
  return ages.map((age) => ({ age, plan: retirementPlan({ ...x, retirementAge: age }) }));
}

export function investmentCapacity(x: { N: number; E: number; M: number; discretionary: number; S: number; X: number; buffer: number }) {
  return pos(x.N - x.E - x.M - x.discretionary - x.S - x.X - x.buffer);
}

export function contributionGap(x: { requiredPMT: number; employer: number; payroll: number; takeHomeCapacity: number }) {
  const requiredPersonal = pos(x.requiredPMT - x.employer);
  return { requiredPersonal, gap: pos(requiredPersonal - x.payroll - x.takeHomeCapacity) };
}

export function bridgeReserve(target: number, stages: { months: number; income: number }[]) {
  const rows = stages.map((s) => ({ ...s, gap: pos(target - s.income) }));
  return { rows, reserve: rows.reduce((n, s) => n + s.gap * s.months, 0) };
}

export type PayoffStrategy = "current" | "snowball" | "avalanche" | "custom";
export interface PayoffDebt { id: string; name: string; balance: number; apr: number; payment: number }

export interface PayoffResult {
  strategy: PayoffStrategy;
  months: number | null;
  totalInterest: number;
  totalPaid: number;
  payoffMonth: Record<string, number | null>;
  nonAmortizing: string[];
  capped: boolean;
}

/**
 * Step 7 — debt payoff simulation. Each month: interest = opening × APR/12; payment = MIN(planned, balance + interest);
 * freed payments roll to the next debt in strategy order ("current" keeps each payment where it is).
 */
export function simulatePayoff(debts: PayoffDebt[], strategy: PayoffStrategy, extra = 0, customOrder: string[] = [], horizon = 600): PayoffResult {
  const order = [...debts].sort((a, b) => {
    if (strategy === "snowball") return a.balance - b.balance;
    if (strategy === "avalanche") return b.apr - a.apr;
    if (strategy === "custom") return customOrder.indexOf(a.id) - customOrder.indexOf(b.id);
    return 0;
  });
  const bal = new Map(order.map((d) => [d.id, d.balance]));
  const payoffMonth: Record<string, number | null> = Object.fromEntries(order.map((d) => [d.id, d.balance <= 0 ? 0 : null]));
  const nonAmortizing = order.filter((d) => d.balance > 0 && d.payment <= (d.balance * d.apr) / 12).map((d) => d.name);
  const budget = order.reduce((n, d) => n + d.payment, 0) + (strategy === "current" ? 0 : extra);
  let interest = 0;
  let paid = 0;
  let month = 0;
  while ([...bal.values()].some((b) => b > 0.005) && month < horizon) {
    month++;
    let pool = strategy === "current" ? 0 : budget;
    const accrued = new Map<string, number>();
    for (const d of order) {
      const b = bal.get(d.id)!;
      if (b <= 0.005) continue;
      const i = (b * d.apr) / 12;
      interest += i;
      accrued.set(d.id, b + i);
    }
    // Minimums first.
    for (const d of order) {
      const owed = accrued.get(d.id);
      if (owed === undefined) continue;
      const pay = Math.min(d.payment, owed);
      accrued.set(d.id, owed - pay);
      paid += pay;
      if (strategy !== "current") pool -= pay;
    }
    // Rollover / extra goes to the first unpaid debt in order.
    if (strategy !== "current") {
      for (const d of order) {
        const owed = accrued.get(d.id);
        if (owed === undefined || owed <= 0 || pool <= 0) continue;
        const pay = Math.min(pool, owed);
        accrued.set(d.id, owed - pay);
        pool -= pay;
        paid += pay;
      }
    }
    for (const [id, b] of accrued) {
      bal.set(id, pos(b));
      if (b <= 0.005 && payoffMonth[id] === null) payoffMonth[id] = month;
    }
  }
  const done = [...bal.values()].every((b) => b <= 0.005);
  return { strategy, months: done ? month : null, totalInterest: interest, totalPaid: paid, payoffMonth, nonAmortizing, capped: !done };
}

/* ───────────────────────── Step 8–9: military pay, TSP, pension, civilian salary ───────────────────────── */

export function militaryCompensation(les: { basicPay: number; bah: number; bas: number; oha: number; cola: number; specialPay: number; temporaryPay: number; taxes: number; deductions: number }) {
  const recurringCash = les.basicPay + les.bah + les.bas + les.oha + les.cola + les.specialPay;
  const cash = recurringCash + les.temporaryPay;
  return {
    cash,
    recurringCash,
    net: cash - les.taxes - les.deductions,
    /** Temporary pay excluded — the default for long-term affordability. */
    baselineNet: recurringCash - les.taxes - les.deductions,
    annualCash: recurringCash * 12,
  };
}

export const brsMatchRate = (c: number) => Math.min(c, 0.03) + 0.5 * Math.min(pos(c - 0.03), 0.02);

export function tspContribution(x: { basicPay: number; rate: number; matchEligible: boolean; autoEligible: boolean }) {
  const personal = x.basicPay * x.rate;
  const matchRate = x.matchEligible ? brsMatchRate(x.rate) : 0;
  const match = x.basicPay * matchRate;
  const automatic = x.autoEligible ? x.basicPay * 0.01 : 0;
  const maxMatch = x.matchEligible ? x.basicPay * 0.04 : 0;
  return { personal, matchRate, match, automatic, government: match + automatic, total: personal + match + automatic, unusedMatch: pos(maxMatch - match) };
}

export const PENSION_MULTIPLIER = { high3: 0.025, brs: 0.02 } as const;

export function militaryPension(x: { high36: number; years: number; system: "high3" | "brs" }) {
  return x.high36 * x.years * PENSION_MULTIPLIER[x.system];
}

export function reservePension(x: { points: number; retiredPayBase: number; system: "high3" | "brs" }) {
  const equivalentYears = x.points / 360;
  return { equivalentYears, monthly: x.retiredPayBase * equivalentYears * PENSION_MULTIPLIER[x.system] };
}

export const lifestyleNetTarget = (militarySpendable: number, costChange: number, otherIncome: number) => pos(militarySpendable + costChange - otherIncome);
export const budgetNetTarget = (x: { expenses: number; savings: number; investments: number; buffer: number; otherIncome: number }) =>
  pos(x.expenses + x.savings + x.investments + x.buffer - x.otherIncome);
export const grossSalaryFor = (netTarget: number, extraDeductions: number, effectiveTaxRate: number) => (12 * (netTarget + extraDeductions)) / (1 - effectiveTaxRate);

export function careerPaths(paths: { name: string; startingNet: number; growth: number; annualExpenses: number; startingNetWorth: number; annualRetirement: number }[], horizons = [5, 10, 20]) {
  return paths.map((p) => ({
    name: p.name,
    points: horizons.map((years) => {
      let cumulative = 0;
      let worth = p.startingNetWorth;
      for (let y = 0; y < years; y++) {
        const income = p.startingNet * Math.pow(1 + p.growth, y);
        cumulative += income;
        worth += income - p.annualExpenses + p.annualRetirement;
      }
      return { years, annualCompensation: p.startingNet * Math.pow(1 + p.growth, years), cumulativeNet: cumulative, netWorth: worth };
    }),
  }));
}

/* ───────────────────────── Step 10–11: separation, deployment, PCS, Guard/Reserve, families, stress ───────────────────────── */

export function separationReadiness(x: { civilianExpenses: number; reliableIncome: number; coverageMonths: number; oneTimeCosts: number; contingency: number; designated: number; monthsToSeparation: number }) {
  const shortfall = pos(x.civilianExpenses - x.reliableIncome);
  const target = shortfall * x.coverageMonths + x.oneTimeCosts + x.contingency;
  const remaining = pos(target - x.designated);
  return {
    shortfall, target, remaining,
    monthlyTarget: remaining === 0 ? 0 : x.monthsToSeparation > 0 ? remaining / x.monthsToSeparation : null,
    runwayMonths: shortfall > 0 ? pos(x.designated - x.oneTimeCosts) / shortfall : null,
  };
}

export function deploymentPlan(x: { normalNet: number; tempPayChange: number; taxSavings: number; normalExpenses: number; eliminated: number; additional: number; months: number }) {
  const normalSurplus = x.normalNet - x.normalExpenses;
  const net = x.normalNet + x.tempPayChange + x.taxSavings;
  const expenses = x.normalExpenses - x.eliminated + x.additional;
  const surplus = net - expenses;
  return { normalSurplus, net, expenses, surplus, extraSavings: pos(surplus - normalSurplus) * x.months, shortfall: pos(-surplus) * x.months };
}

export function pcsPlan(x: { movingExpenses: number; reimbursements: number; tempIncomeLoss: number; contingency: number; designated: number; monthsToMove: number; costsBeforeReimbursement: number; advances: number; newSurplus: number; currentSurplus: number }) {
  const netCost = x.movingExpenses - x.reimbursements;
  const target = pos(netCost + x.tempIncomeLoss + x.contingency);
  return {
    netCost, target,
    monthlySavings: x.monthsToMove > 0 ? pos(target - x.designated) / x.monthsToMove : null,
    upfrontCash: pos(x.costsBeforeReimbursement - x.advances),
    cashFlowChange: x.newSurplus - x.currentSurplus,
  };
}

export function guardReserve(x: { annualReserveNet: number; civilianNet: number; otherNet: number; continuingCivilian: number; activationNet: number; differentialPay: number; activatedExpenses: number; months: number; oneTime: number }) {
  const reserveMonthly = x.annualReserveNet / 12;
  const normal = x.civilianNet + reserveMonthly + x.otherNet;
  // Drill pay is not counted while activation pay replaces it.
  const activated = x.continuingCivilian + x.activationNet + x.differentialPay + x.otherNet;
  return { reserveMonthly, normal, activated, change: activated - normal, reserve: pos(x.activatedExpenses - activated) * x.months + x.oneTime };
}

export function spousePlanning(x: { remainingReliableIncome: number; essentialObligations: number; unemploymentMonths: number; additionalNet: number; childcare: number; transport: number; otherWorkCosts: number; desiredSurplus: number; licensing: number; certifications: number; jobSearch: number }) {
  const singleIncomeSurplus = x.remainingReliableIncome - x.essentialObligations;
  return {
    singleIncomeSurplus,
    interruptionFund: pos(-singleIncomeSurplus) * x.unemploymentMonths,
    netEmploymentBenefit: x.additionalNet - x.childcare - x.transport - x.otherWorkCosts,
    relocationFund: x.licensing + x.certifications + x.jobSearch,
    childcareAffordability: pos(x.additionalNet - x.otherWorkCosts - x.desiredSurplus),
  };
}

export function stressTest(x: { selectedIncome: number; unaffectedIncome: number; lossRate: number; essentialObligations: number; expenseIncrease: number; oneTimeCosts: number; accessibleSavings: number; desiredMonths: number }) {
  const adjustedIncome = x.selectedIncome * (1 - x.lossRate) + x.unaffectedIncome;
  const adjustedObligations = x.essentialObligations + x.expenseIncrease;
  const gap = pos(adjustedObligations - adjustedIncome);
  return {
    adjustedIncome, adjustedObligations,
    adjustedCashFlow: adjustedIncome - adjustedObligations,
    monthlyGap: gap,
    covered: gap === 0,
    runwayMonths: gap > 0 ? pos(x.accessibleSavings - x.oneTimeCosts) / gap : null,
    additionalReserve: pos(gap * x.desiredMonths + x.oneTimeCosts - x.accessibleSavings),
    unfundedImmediate: pos(x.oneTimeCosts - x.accessibleSavings),
  };
}

/* ───────────────────────── Step 12–13: goals, rent vs buy, refinancing, startup, insurance, SCRA ───────────────────────── */

export function goalPlan(x: { target: number; designated: number; monthsToGoal: number | null; contribution: number | null }) {
  const remaining = pos(x.target - x.designated);
  return {
    remaining,
    monthlyTarget: remaining === 0 ? 0 : known(x.monthsToGoal) && x.monthsToGoal > 0 ? remaining / x.monthsToGoal : null,
    timeline: remaining === 0 ? 0 : known(x.contribution) && x.contribution > 0 ? Math.ceil(remaining / x.contribution - 1e-9) : null,
    progress: x.target > 0 ? (100 * x.designated) / x.target : null,
    /** Progress bars are capped 0–100; actual balances stay visible. */
    visualProgress: x.target > 0 ? Math.min(100, Math.max(0, (100 * x.designated) / x.target)) : 0,
  };
}

export const debtProgress = (starting: number, current: number, target = 0) => (starting - target > 0 ? (100 * (starting - current)) / (starting - target) : null);

/** Competing goals cannot use the same money twice: returns the overallocation, if any. */
export function goalOverallocation(goals: { current: number }[], designatedFunds: number) {
  return pos(goals.reduce((n, g) => n + g.current, 0) - designatedFunds);
}

export function rentVsBuy(x: {
  years: number; startingAnnualRent: number; rentGrowth: number; rentersInsurance: number;
  price: number; downPayment: number; closingCosts: number; rate: number; termYears: number; annualOwnershipCosts: number; appreciation: number; sellingCostRate: number;
}) {
  let rentTotal = 0;
  for (let y = 1; y <= x.years; y++) rentTotal += x.startingAnnualRent * Math.pow(1 + x.rentGrowth, y - 1) + x.rentersInsurance;
  const L = pos(x.price - x.downPayment);
  const P = loanPayment(L, x.rate, x.termYears * 12);
  const k = Math.min(x.years * 12, x.termYears * 12);
  const remaining = remainingBalance(L, x.rate, P, k);
  const saleValue = x.price * Math.pow(1 + x.appreciation, x.years);
  const upfront = x.downPayment + x.closingCosts;
  const ongoing = P * k + x.annualOwnershipCosts * x.years;
  const netOwnership = upfront + ongoing - (saleValue - remaining - saleValue * x.sellingCostRate);
  return { rentTotal, payment: P, remainingLoan: remaining, saleValue, netOwnership, difference: rentTotal - netOwnership };
}

export function refinance(x: { existingPayment: number; existingRemainingRepayment: number; newPrincipal: number; newRate: number; newTermMonths: number; financedFees: number; upfrontFees: number }) {
  const financed = x.newPrincipal + x.financedFees;
  const newPayment = loanPayment(financed, x.newRate, x.newTermMonths);
  const proposedTotal = newPayment * x.newTermMonths + x.upfrontFees;
  const monthlySavings = x.existingPayment - newPayment;
  return {
    newPayment, monthlySavings, proposedTotal,
    totalInterest: pos(newPayment * x.newTermMonths - financed),
    totalSavings: x.existingRemainingRepayment - proposedTotal,
    breakEvenMonths: monthlySavings > 0 ? x.upfrontFees / monthlySavings : null,
  };
}

export const startupTarget = (x: { oneTime: number; householdGap: number; personalRunway: number; businessExpenses: number; conservativeRevenue: number; businessRunway: number }) =>
  x.oneTime + x.householdGap * x.personalRunway + pos(x.businessExpenses - x.conservativeRevenue) * x.businessRunway;
export const netEducationCost = (expenses: number, confirmedFunding: number) => pos(expenses - confirmedFunding);
export const coverageGap = (x: { survivorMonthlyGap: number; years: number; oneTime: number; existingCoverage: number; designatedAssets: number }) =>
  pos(x.survivorMonthlyGap * 12 * x.years + x.oneTime - x.existingCoverage - x.designatedAssets);
export const scraDifference = (balance: number, apr: number, reducedRate = 0.06) => balance * pos(apr - reducedRate);

/* ───────────────────────── Step 14–16: history, indicators, analytics ───────────────────────── */

export function change(current: number | null, previous: number | null) {
  if (!known(current) || !known(previous)) return { dollar: null, percent: null };
  return { dollar: current - previous, percent: previous > 0 ? (100 * (current - previous)) / previous : null };
}
export const ratioChange = (current: number | null, previous: number | null) => (known(current) && known(previous) ? current - previous : null);

export type IndicatorLevel = "priority" | "critical" | "attention" | "stable" | "strong" | "low" | "moderate" | "elevated" | "high" | "na";

export const DEFAULT_THRESHOLDS: IndicatorThresholds = { cashFlow: [0, 10, 20], emergency: [1, 3, 6], dti: [20, 36, 43], highApr: 0.18 };

export function cashFlowIndicator(margin: number | null, t = DEFAULT_THRESHOLDS): IndicatorLevel {
  if (!known(margin)) return "na";
  if (margin < t.cashFlow[0]) return "priority";
  if (margin < t.cashFlow[1]) return "attention";
  if (margin < t.cashFlow[2]) return "stable";
  return "strong";
}
export function emergencyIndicator(months: number | null, t = DEFAULT_THRESHOLDS): IndicatorLevel {
  if (!known(months)) return "na";
  if (months < t.emergency[0]) return "critical";
  if (months < t.emergency[1]) return "attention";
  if (months < t.emergency[2]) return "stable";
  return "strong";
}
export function dtiIndicator(dti: number | null, t = DEFAULT_THRESHOLDS): IndicatorLevel {
  if (!known(dti)) return "na";
  if (dti < t.dti[0]) return "low";
  if (dti < t.dti[1]) return "moderate";
  if (dti < t.dti[2]) return "elevated";
  return "high";
}

export function riskFlags(data: FinancialData, core: CoreOutputs, t = DEFAULT_THRESHOLDS, extra: { unusedMatch?: number } = {}) {
  const flags: string[] = [];
  const delinquent = data.debts.filter((d) => d.status === "delinquent");
  if (delinquent.length) flags.push(`Delinquent account${delinquent.length > 1 ? "s" : ""}: ${delinquent.map((d) => d.nickname).join(", ")}`);
  const highApr = data.debts.filter((d) => (d.apr ?? 0) >= t.highApr);
  if (highApr.length) flags.push(`High APR (${Math.round(t.highApr * 100)}%+): ${highApr.map((d) => d.nickname).join(", ")}`);
  const behind = data.goals.filter((g) => g.current < g.target && !(g.monthlyContribution && g.monthlyContribution > 0));
  if (behind.length) flags.push(`Goal${behind.length > 1 ? "s" : ""} with no funding plan: ${behind.map((g) => g.name).join(", ")}`);
  const temporary = data.incomes.filter((i) => !isBaselineIncome(i));
  if (temporary.length && core.surplus !== null && core.surplus < core.excludedIncome) flags.push("Relies on temporary or unconfirmed income to break even");
  if ((extra.unusedMatch ?? 0) > 0) flags.push("Not receiving the full available retirement match");
  if (data.debts.some((d) => known(d.balance) && known(d.apr) && known(d.actualPayment ?? d.minPayment) && (d.actualPayment ?? d.minPayment)! <= (d.balance! * d.apr!) / 12 && d.balance! > 0))
    flags.push("A debt payment does not cover its monthly interest (non-amortizing)");
  return flags;
}

export function appointmentAnalytics(x: { completed: number; noShows: number; completedWithReport: number; meetingMinutes: number[]; publicationHours: number[]; paidRevenue: number; paidAppointments: number }) {
  const denom = x.completed + x.noShows;
  const avg = (v: number[]) => (v.length ? v.reduce((a, b) => a + b, 0) / v.length : null);
  return {
    completionRate: denom > 0 ? (100 * x.completed) / denom : null,
    noShowRate: denom > 0 ? (100 * x.noShows) / denom : null,
    publicationRate: x.completed > 0 ? (100 * x.completedWithReport) / x.completed : null,
    averageMinutes: avg(x.meetingMinutes),
    averagePublicationHours: avg(x.publicationHours),
    averagePaidRevenue: x.paidAppointments > 0 ? x.paidRevenue / x.paidAppointments : null,
  };
}

export const DEFAULT_ASSUMPTIONS: PlanningAssumptions = {
  housingNetComfortable: 0.25,
  housingNetMaximum: 0.35,
  housingGrossComfortable: 0.36,
  housingGrossMaximum: 0.43,
  transportationRatio: 0.15,
  bufferRate: 0.05,
  budgetSplit: [0.5, 0.3, 0.2],
  growthRates: [0.05, 0.07, 0.09],
  inflation: 0.025,
  withdrawalRate: 0.04,
  emergencyMonths: 3,
  transitionWindowMonths: 24,
  mortgageRate: 0.065,
  mortgageTermYears: 30,
  vehicleRate: 0.07,
  vehicleTermMonths: 60,
  effectiveTaxRate: 0.18,
};

export const WITHDRAWAL_OPTIONS = [0.03, 0.035, 0.04, 0.045, 0.05];
export const EMERGENCY_MONTH_OPTIONS = [1, 3, 6, 12];
