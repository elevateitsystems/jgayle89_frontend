/**
 * Financial Readiness configuration: assessment types, which modules each one uses, questionnaire sections,
 * the 40-minute agenda and member-facing disclosures. Pure.
 */
import type { AssessmentType, FinancialData, FinancialModule, FinancialSettings, MilitaryInfo, ReferenceRule } from "../../types/financial.ts";
import { DEFAULT_ASSUMPTIONS, DEFAULT_THRESHOLDS } from "./engine.ts";

export interface AssessmentInfo {
  type: AssessmentType;
  label: string;
  summary: string;
  military: boolean;
  modules: FinancialModule[];
}

const BASE: FinancialModule[] = ["core", "budget", "emergency", "goals", "stress"];

export const ASSESSMENTS: AssessmentInfo[] = [
  { type: "personal", label: "Personal financial snapshot", summary: "Cash flow, debt, savings, housing and retirement for anyone.", military: false, modules: [...BASE, "housing", "vehicle", "combined", "retirement", "investment", "debt"] },
  { type: "active_duty", label: "Active duty", summary: "Military pay, TSP and BRS, protections and core planning.", military: true, modules: [...BASE, "military_pay", "tsp", "pension", "debt", "benefits", "housing"] },
  { type: "transition", label: "Military transition", summary: "Separation readiness, civilian salary needs and runway.", military: true, modules: [...BASE, "military_pay", "civilian_salary", "separation", "tsp", "pension", "benefits", "retirement"] },
  { type: "deployment", label: "Deployment", summary: "Before, during and after budgets and savings potential.", military: true, modules: [...BASE, "military_pay", "deployment", "debt", "benefits"] },
  { type: "pcs", label: "PCS move", summary: "Move costs, upfront cash and the new duty station budget.", military: true, modules: [...BASE, "military_pay", "pcs", "housing"] },
  { type: "military_family", label: "Military family", summary: "Spouse employment, single-income resilience and childcare.", military: true, modules: [...BASE, "spouse", "benefits", "debt"] },
  { type: "guard_reserve", label: "Guard / Reserve", summary: "Drill and civilian income, activation reserve and points.", military: true, modules: [...BASE, "guard_reserve", "pension", "tsp"] },
  { type: "retirement", label: "Retirement", summary: "Income replacement, portfolio target and early-retirement bridge.", military: false, modules: [...BASE, "retirement", "investment", "pension"] },
  { type: "entrepreneur", label: "Entrepreneur", summary: "Startup runway, household gap and business cash needs.", military: false, modules: [...BASE, "business_startup", "debt"] },
];

export const assessmentInfo = (t: AssessmentType) => ASSESSMENTS.find((a) => a.type === t) ?? ASSESSMENTS[0];

export const MODULE_LABEL: Record<FinancialModule, string> = {
  core: "Current finances",
  budget: "Budget",
  emergency: "Emergency fund",
  housing: "Housing affordability",
  vehicle: "Vehicle affordability",
  combined: "Combined plan",
  retirement: "Retirement",
  investment: "Investment contributions",
  debt: "Debt payoff",
  stress: "Stress test",
  goals: "Goals",
  military_pay: "Military compensation",
  tsp: "TSP & BRS",
  pension: "Military pension",
  civilian_salary: "Civilian salary equivalent",
  separation: "Separation readiness",
  deployment: "Deployment planner",
  pcs: "PCS planner",
  guard_reserve: "Guard & Reserve",
  spouse: "Military spouse",
  benefits: "Benefits & protections",
  business_startup: "Business startup",
};

export const ALL_MODULES = Object.keys(MODULE_LABEL) as FinancialModule[];

export const TOP_CONCERNS = [
  "Paying down debt", "Building emergency savings", "Buying a home", "Buying a vehicle", "Retirement", "Separating from service",
  "Upcoming PCS move", "Upcoming deployment", "Spouse employment", "Starting a business", "Budgeting", "Education costs",
];

/** 40-minute appointment agenda (spec Step 13). */
export const AGENDA = [
  { id: "verify", minutes: "0–5", label: "Verify intake and priorities" },
  { id: "review", minutes: "5–15", label: "Review income, expenses, debt and immediate concerns" },
  { id: "primary", minutes: "15–25", label: "Review the primary financial goal" },
  { id: "secondary", minutes: "25–35", label: "Review secondary goals and agree on three actions" },
  { id: "publish", minutes: "35–40", label: "Preview and publish, or save the draft for further review" },
] as const;

export const DISCLOSURES = [
  "Financial education and hypothetical estimates only. Results are not guarantees of loan approval, benefit eligibility or investment performance.",
  "This is not individualized securities, tax, legal, insurance product or credit repair advice.",
  "Growth, inflation and withdrawal figures are hypothetical planning assumptions. Benefits are shown as confirmed only when verified.",
  "Planning ratios are conservative assumptions, not lender underwriting standards.",
];

export const BENEFIT_SCREENING = [
  { id: "scra", name: "SCRA interest-rate cap", military: true, hardship: false },
  { id: "mla", name: "Military Lending Act protections", military: true, hardship: false },
  { id: "va_loan", name: "VA home loan / funding-fee exemption", military: true, hardship: false },
  { id: "state_tax", name: "State tax benefits", military: true, hardship: false },
  { id: "relief", name: "Military relief societies (free hardship assistance)", military: true, hardship: true },
  { id: "onesource", name: "Military OneSource financial counseling (free)", military: true, hardship: true },
  { id: "miltax", name: "MilTax free tax filing", military: true, hardship: true },
  { id: "gi_bill", name: "GI Bill", military: true, hardship: false },
  { id: "ta", name: "Tuition Assistance", military: true, hardship: false },
  { id: "sdp", name: "Savings Deposit Program", military: true, hardship: false },
  { id: "continuation", name: "Continuation pay", military: true, hardship: false },
  { id: "sbp", name: "Survivor Benefit Plan", military: true, hardship: false },
  { id: "tap", name: "Transition Assistance Program", military: true, hardship: false },
  { id: "spouse_jobs", name: "Spouse employment resources", military: true, hardship: false },
] as const;

export type EligibilityLabel = "unknown" | "potential" | "member_reported" | "verified" | "not_applicable";
export const ELIGIBILITY_LABEL: Record<EligibilityLabel, string> = { unknown: "Unknown", potential: "Potential", member_reported: "Member-reported", verified: "Verified", not_applicable: "Not applicable" };

export const emptyMilitary = (): MilitaryInfo => ({
  branch: "", component: "active", payGrade: "", yearsOfService: null, retirementSystem: "unknown", deploymentMonths: null, retirementPoints: null,
  tspTraditional: null, tspRoth: null, tspRate: null, matchEligible: false, spouseMilitary: false,
  les: { mode: "net", netPay: null, basicPay: null, bah: null, bas: null, oha: null, cola: null, specialPay: null, temporaryPay: null, taxes: null, deductions: null },
});

export const emptyFinancialData = (): FinancialData => ({
  scope: "individual",
  identity: { age: null, state: "", zip: "", employment: "", dependents: null, housing: "", maritalStatus: "" },
  incomes: [],
  expenses: [],
  debts: [],
  assets: [],
  contributions: { payrollRetirement: null, employerMatch: null, cashSavings: null, takeHomeInvesting: null, extraDebt: null, creditScoreRange: "" },
  goals: [],
  retirement: { desiredAge: null, desiredMonthlyIncome: null, basis: "before_tax", dollars: "today" },
  planning: {},
  concerns: [],
});

export const DEFAULT_SETTINGS: FinancialSettings = {
  id: "fin_settings",
  version: 1,
  assumptions: DEFAULT_ASSUMPTIONS,
  thresholds: DEFAULT_THRESHOLDS,
  offerings: ASSESSMENTS.map((a) => ({
    type: a.type,
    enabled: true,
    price: a.type === "personal" ? 49 : 59,
    discounts: { Plus: 25 },
    included: { Pro: 1 },
  })),
  modules: Object.fromEntries(ALL_MODULES.map((m) => [m, true])) as Record<FinancialModule, boolean>,
  appointmentMinutes: 40,
  actionPlanDays: 30,
  availability: { weekdays: [1, 2, 3, 4, 5], times: ["09:00", "10:00", "11:00", "13:00", "14:00", "15:00", "16:00"] },
  updatedAt: "2026-11-01T15:00:00Z",
  updatedByName: "Demo Admin",
};

/** Price for one booking, given the member's plan tier and how many included appointments they already used this year. */
export function bookingPrice(settings: FinancialSettings, type: AssessmentType, tier: string, usedThisYear: number) {
  const offering = settings.offerings.find((o) => o.type === type);
  if (!offering || !offering.enabled) return { available: false as const };
  const included = offering.included[tier] ?? 0;
  if (usedThisYear < included) return { available: true as const, included: true, regular: offering.price, discount: offering.price, total: 0 };
  const percent = offering.discounts[tier] ?? 0;
  const discount = Math.round(offering.price * percent) / 100;
  return { available: true as const, included: false, regular: offering.price, discount, total: Math.max(0, offering.price - discount) };
}

/** The next open slots: configured weekdays and times, from tomorrow, skipping taken slots. */
export function openSlots(settings: FinancialSettings, fromISO: string, taken: { date: string; time: string }[], days = 14) {
  const out: { date: string; time: string }[] = [];
  const start = new Date(`${fromISO}T00:00:00Z`);
  for (let i = 1; i <= days; i++) {
    const d = new Date(start);
    d.setUTCDate(start.getUTCDate() + i);
    if (!settings.availability.weekdays.includes(d.getUTCDay())) continue;
    const date = d.toISOString().slice(0, 10);
    for (const time of settings.availability.times) if (!taken.some((t) => t.date === date && t.time === time)) out.push({ date, time });
  }
  return out;
}

/** Hours between now and the appointment; the questionnaire should be in 24 hours before. */
export function hoursUntil(date: string, time: string, nowMs: number) {
  return (Date.parse(`${date}T${time}:00Z`) - nowMs) / 3_600_000;
}

export const REFERENCE_RULES: ReferenceRule[] = [
  { id: "ref_brs_match", name: "BRS matching (up to 4% + 1% automatic)", value: "1% auto; 100% of first 3%; 50% of next 2%", source: "tsp.gov", effectiveDate: "2018-01-01", lastReviewed: "2026-10-15", population: "BRS members", verifiedBy: "Demo Admin", version: 2, status: "current" },
  { id: "ref_high3", name: "High-36 multiplier", value: "2.5% per year", source: "militarypay.defense.gov", effectiveDate: "1980-09-08", lastReviewed: "2026-10-15", population: "Legacy High-3", verifiedBy: "Demo Admin", version: 1, status: "current" },
  { id: "ref_brs_mult", name: "BRS pension multiplier", value: "2.0% per year", source: "militarypay.defense.gov", effectiveDate: "2018-01-01", lastReviewed: "2026-10-15", population: "BRS members", verifiedBy: "Demo Admin", version: 1, status: "current" },
  { id: "ref_scra", name: "SCRA interest-rate cap", value: "6% on pre-service debt", source: "consumerfinance.gov", effectiveDate: "2003-12-19", lastReviewed: "2026-09-01", population: "Active duty", verifiedBy: "Demo Admin", version: 1, status: "current" },
  { id: "ref_tsp_limit", name: "TSP elective deferral limit", value: "Enter the current IRS limit", source: "irs.gov", effectiveDate: "2025-01-01", lastReviewed: "2025-01-10", population: "All TSP participants", verifiedBy: "Demo Admin", version: 3, status: "stale" },
  { id: "ref_va_fee", name: "VA funding fee table", value: "Enter current rates by loan type", source: "va.gov", effectiveDate: "2023-04-07", lastReviewed: "2026-06-30", population: "VA loan borrowers", verifiedBy: "Demo Admin", version: 2, status: "current" },
];

export const OFFICIAL_SOURCES = ["militarypay.defense.gov", "tsp.gov", "dfas.mil", "travel.dod.mil", "va.gov", "militaryonesource.mil", "consumerfinance.gov", "irs.gov"];
