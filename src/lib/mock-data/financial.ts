/**
 * DEMO DATA — Financial Readiness Center. Fictional members at every stage of the workflow:
 * Riley Hart (veteran@sitrep.demo) has two published snapshots and a live profile; Pat Sullivan's transition draft is
 * in progress; Taylor Brooks' report is ready to publish; Alex Nguyen is still filling in the questionnaire.
 * Contains no account numbers, SSNs or orders — only planning figures.
 */
import { daysFromToday } from "../date.ts";
import { ASSESSMENTS, DEFAULT_SETTINGS, DISCLOSURES, REFERENCE_RULES, emptyMilitary } from "../../features/financial/assessments.ts";
import { CALCULATION_VERSION, DEFAULT_ASSUMPTIONS } from "../../features/financial/engine.ts";
import { computeSnapshot } from "../../features/financial/snapshot.ts";
import type {
  ActionItem, ActionProgress, FinancialData, FinancialSettings, LiveFinancialProfile, PublishedSnapshot, ReferenceRule, SnapshotCase, SnapshotDraft, TimelineMilestone,
} from "../../types/financial.ts";

const at = (days: number, time = "15:00") => `${daysFromToday(days)}T${time}:00Z`;

function riley(version: 1 | 2 | 3): FinancialData {
  // Version 1 (≈4 months ago) → version 2 (published 18 days ago) → version 3 (live, member-updated).
  const card = [6200, 4300, 3900][version - 1];
  const savings = [2500, 5200, 6100][version - 1];
  return {
    scope: "household",
    identity: { age: 37, state: "NC", zip: "28301", employment: "Logistics coordinator", dependents: 2, housing: "rent", maritalStatus: "Married" },
    incomes: [
      { id: "inc_wages", label: "Riley — wages", kind: "wages", owner: "member", gross: 5400, net: 4150, frequency: "monthly", taxable: true, recurring: true, confirmed: true },
      { id: "inc_spouse", label: "Spouse — part-time wages", kind: "spouse_wages", owner: "spouse", gross: 1900, net: 1620, frequency: "monthly", taxable: true, recurring: true, confirmed: true },
      { id: "inc_va", label: "VA disability compensation", kind: "va_compensation", owner: "member", gross: 560, net: 560, frequency: "monthly", taxable: false, recurring: true, confirmed: true },
      { id: "inc_side", label: "Weekend side work", kind: "irregular", owner: "member", gross: 300, net: 260, frequency: "monthly", taxable: true, recurring: false, confirmed: false },
    ],
    expenses: [
      { id: "exp_rent", category: "rent", label: "Rent", amount: 1650, frequency: "monthly", essential: true },
      { id: "exp_util", category: "utilities", label: "Utilities", amount: 260, frequency: "monthly", essential: true },
      { id: "exp_ins", category: "auto_insurance", label: "Auto insurance", amount: 145, frequency: "monthly", essential: true },
      { id: "exp_fuel", category: "fuel", label: "Fuel", amount: 220, frequency: "monthly", essential: true },
      { id: "exp_car", category: "vehicle_payment", label: "Truck payment", amount: 410, frequency: "monthly", essential: true, linkedDebtId: "debt_auto" },
      { id: "exp_food", category: "food", label: "Groceries", amount: 820, frequency: "monthly", essential: true },
      { id: "exp_health", category: "healthcare", label: "Health premiums & copays", amount: 240, frequency: "monthly", essential: true },
      { id: "exp_child", category: "childcare", label: "After-school care", amount: 380, frequency: "monthly", essential: true },
      { id: "exp_fun", category: "discretionary", label: "Dining out & entertainment", amount: [520, 430, 410][version - 1], frequency: "monthly", essential: false },
    ],
    debts: [
      { id: "debt_card", nickname: "Rewards card", type: "credit_card", balance: card, apr: 0.2399, minPayment: Math.round(card * 0.03), actualPayment: 300, remainingMonths: null, status: "current", creditLimit: 10000, preService: false },
      { id: "debt_auto", nickname: "Truck loan", type: "auto", balance: [14800, 13700, 13300][version - 1], apr: 0.069, minPayment: 410, actualPayment: 410, remainingMonths: [38, 35, 34][version - 1], status: "current", creditLimit: null, preService: false },
      { id: "debt_student", nickname: "Student loan", type: "student", balance: [9200, 8800, 8650][version - 1], apr: 0.045, minPayment: 120, actualPayment: 120, remainingMonths: 84, status: "current", creditLimit: null, preService: false },
    ],
    assets: [
      { id: "ast_check", type: "checking", label: "Checking", balance: 2100, reserves: {} },
      { id: "ast_save", type: "savings", label: "High-yield savings", balance: savings, reserves: { emergency: savings } },
      { id: "ast_401k", type: "retirement", label: "401(k)", balance: [21000, 23400, 24100][version - 1], reserves: {} },
      { id: "ast_truck", type: "vehicle", label: "Truck (est. value)", balance: 17500, reserves: {} },
    ],
    contributions: { payrollRetirement: 270, employerMatch: 162, cashSavings: [200, 450, 450][version - 1], takeHomeInvesting: 0, extraDebt: [0, 100, 150][version - 1], creditScoreRange: "670_739" },
    goals: [
      { id: "goal_ef", name: "Emergency fund (3 months)", kind: "emergency", target: 15600, current: savings, monthlyContribution: [200, 450, 450][version - 1], targetDate: daysFromToday(540) },
      { id: "goal_card", name: "Pay off the rewards card", kind: "debt", target: 0, current: card, startingDebt: 6200, targetDebt: 0, monthlyContribution: 300 + [0, 100, 150][version - 1] },
      { id: "goal_home", name: "Down payment for a home", kind: "home", target: 18000, current: 0, monthlyContribution: null, targetDate: daysFromToday(1100) },
    ],
    retirement: { desiredAge: 62, desiredMonthlyIncome: 6500, basis: "before_tax", dollars: "today" },
    military: { ...emptyMilitary(), branch: "Marine Corps", component: "veteran", payGrade: "E-5", yearsOfService: 8, retirementSystem: "high3" },
    planning: { housing: { downPayment: 12000, fixedCosts: 480, taxRate: 0.0085, fundingFeeRate: 0, financedFees: 0, closingCosts: 6000, existingHousingEnds: true, vaVerified: false } },
    concerns: ["Paying down debt", "Building emergency savings", "Buying a home"],
  };
}

function pat(): FinancialData {
  return {
    scope: "individual",
    identity: { age: 34, state: "TX", zip: "76541", employment: "U.S. Army", dependents: 1, housing: "rent", maritalStatus: "Married" },
    incomes: [
      { id: "inc_mil", label: "Military pay (LES net)", kind: "military_pay", owner: "member", gross: 7100, net: 5850, frequency: "monthly", taxable: true, recurring: true, confirmed: true, endDate: daysFromToday(270) },
      { id: "inc_temp", label: "Special duty pay", kind: "military_pay", owner: "member", gross: 300, net: 300, frequency: "monthly", taxable: true, recurring: false, confirmed: true },
    ],
    expenses: [
      { id: "e_rent", category: "rent", label: "Rent", amount: 1550, frequency: "monthly", essential: true },
      { id: "e_util", category: "utilities", label: "Utilities", amount: 210, frequency: "monthly", essential: true },
      { id: "e_food", category: "food", label: "Groceries", amount: 700, frequency: "monthly", essential: true },
      { id: "e_auto", category: "auto_insurance", label: "Auto insurance", amount: 130, frequency: "monthly", essential: true },
      { id: "e_fuel", category: "fuel", label: "Fuel", amount: 180, frequency: "monthly", essential: true },
      { id: "e_fun", category: "discretionary", label: "Discretionary", amount: 600, frequency: "monthly", essential: false },
    ],
    debts: [
      { id: "d_card", nickname: "Store card", type: "credit_card", balance: 3400, apr: 0.27, minPayment: 105, actualPayment: 150, remainingMonths: null, status: "current", creditLimit: 5000, preService: true },
      { id: "d_auto", nickname: "Car loan", type: "auto", balance: 11200, apr: 0.059, minPayment: 365, actualPayment: 365, remainingMonths: 34, status: "current", creditLimit: null, preService: false },
    ],
    assets: [
      { id: "a_check", type: "checking", label: "Checking", balance: 3200, reserves: {} },
      { id: "a_save", type: "savings", label: "Savings", balance: 9800, reserves: { emergency: 6000, transition: 3800 } },
    ],
    contributions: { payrollRetirement: 225, employerMatch: 225, cashSavings: 600, takeHomeInvesting: 0, extraDebt: 45, creditScoreRange: "670_739" },
    goals: [{ id: "g_trans", name: "Transition fund", kind: "transition", target: 21000, current: 3800, monthlyContribution: 600, targetDate: daysFromToday(270) }],
    retirement: { desiredAge: 60, desiredMonthlyIncome: 7000, basis: "before_tax", dollars: "today" },
    military: {
      ...emptyMilitary(), branch: "Army", component: "active", payGrade: "E-6", yearsOfService: 11, retirementSystem: "brs", separationDate: daysFromToday(270),
      tspTraditional: 18400, tspRoth: 6200, tspRate: 0.05, matchEligible: true,
      les: { mode: "components", netPay: null, basicPay: 4500, bah: 1653, bas: 460, oha: null, cola: null, specialPay: null, temporaryPay: 300, taxes: 520, deductions: 538 },
    },
    planning: { separation: { civilianExpenses: 5100, reliableIncome: 0, oneTimeCosts: 3000, coverageMonths: 6, expectedSalary: 68000, jobSearchMonths: 4 } },
    concerns: ["Separating from service", "Building emergency savings"],
  };
}

function taylor(): FinancialData {
  return {
    scope: "individual",
    identity: { age: 33, state: "CO", zip: "80903", employment: "Firefighter", dependents: 0, housing: "rent", maritalStatus: "" },
    incomes: [{ id: "i1", label: "Wages", kind: "wages", owner: "member", gross: 6100, net: 4600, frequency: "monthly", taxable: true, recurring: true, confirmed: true }],
    expenses: [
      { id: "e1", category: "rent", label: "Rent", amount: 1500, frequency: "monthly", essential: true },
      { id: "e2", category: "utilities", label: "Utilities", amount: 160, frequency: "monthly", essential: true },
      { id: "e3", category: "food", label: "Food", amount: 520, frequency: "monthly", essential: true },
      { id: "e4", category: "auto_insurance", label: "Auto insurance", amount: 120, frequency: "monthly", essential: true },
      { id: "e5", category: "discretionary", label: "Discretionary", amount: 650, frequency: "monthly", essential: false },
    ],
    debts: [{ id: "d1", nickname: "Visa", type: "credit_card", balance: 2100, apr: 0.21, minPayment: 65, actualPayment: 200, remainingMonths: null, status: "current", creditLimit: 8000, preService: false }],
    assets: [{ id: "a1", type: "savings", label: "Savings", balance: 7400, reserves: { emergency: 7400 } }, { id: "a2", type: "retirement", label: "457(b)", balance: 31000, reserves: {} }],
    contributions: { payrollRetirement: 366, employerMatch: 0, cashSavings: 500, takeHomeInvesting: 150, extraDebt: 135, creditScoreRange: "740_799" },
    goals: [{ id: "g1", name: "Down payment", kind: "home", target: 30000, current: 0, monthlyContribution: 500, targetDate: daysFromToday(900) }],
    retirement: { desiredAge: 55, desiredMonthlyIncome: 5500, basis: "before_tax", dollars: "today" },
    planning: { housing: { downPayment: 30000, fixedCosts: 420, taxRate: 0.006, fundingFeeRate: 0, financedFees: 0, closingCosts: 7000, existingHousingEnds: true, vaVerified: false } },
    concerns: ["Buying a home", "Retirement"],
  };
}

function alex(): FinancialData {
  return {
    scope: "individual",
    identity: { age: 29, state: "VA", zip: "23510", employment: "IT support", dependents: 0, housing: "rent", maritalStatus: "" },
    incomes: [{ id: "i1", label: "Civilian wages", kind: "wages", owner: "member", gross: 4800, net: 3700, frequency: "monthly", taxable: true, recurring: true, confirmed: true }],
    expenses: [{ id: "e1", category: "rent", label: "Rent", amount: 1350, frequency: "monthly", essential: true }],
    debts: [], assets: [], goals: [],
    contributions: { payrollRetirement: null, employerMatch: null, cashSavings: null, takeHomeInvesting: null, extraDebt: null, creditScoreRange: "" },
    retirement: { desiredAge: null, desiredMonthlyIncome: null, basis: "before_tax", dollars: "today" },
    military: { ...emptyMilitary(), branch: "Coast Guard", component: "reserve", retirementPoints: 1450, yearsOfService: 9 },
    planning: {},
    concerns: ["Building emergency savings"],
  };
}

const settings: FinancialSettings = DEFAULT_SETTINGS;
const modulesFor = (t: SnapshotCase["assessmentType"]) => ASSESSMENTS.find((a) => a.type === t)!.modules;

const actions = (rows: [string, string, ActionItem["priority"], number | null, number, string?, ActionItem["status"]?][]): ActionItem[] =>
  rows.map(([title, description, priority, targetAmount, days, linkedGoalId, status], i) => ({ id: `act_${i + 1}`, title, description, priority, targetAmount, targetDate: daysFromToday(days), linkedGoalId, status: status ?? "not_started" }));

function draft(inputs: FinancialData, extra: Partial<SnapshotDraft>, savedDaysAgo: number): SnapshotDraft {
  return {
    inputs, assumptions: DEFAULT_ASSUMPTIONS, assumptionVersion: settings.version, revisions: [], scenarios: ["current", "comfortable"], findings: [], actions: [], resources: [], targets: [],
    memberNotes: "", internalNotes: "", agendaDone: [], savedAt: at(-savedDaysAgo), ...extra,
  };
}

const rileyActionsV1 = actions([
  ["Build a starter emergency fund", "Move $200 a month to high-yield savings until it reaches one month of essentials.", "high", 5200, -20, "goal_ef"],
  ["Stop new card charges", "Pay the rewards card from checking only; keep the card for emergencies.", "high", null, -60, "goal_card"],
  ["Cut dining out by $90", "Use the weekly allowance to plan meals out.", "medium", 90, -50],
]);
const rileyActionsV2 = actions([
  ["Add $100 to the rewards card each month", "Avalanche order: the card has the highest APR. Projected debt-free in about 11 months.", "high", 100, 30, "goal_card"],
  ["Reach 3 months of essentials", "Keep $450/month going to the emergency fund.", "high", 15600, 400, "goal_ef"],
  ["Ask about a VA home loan Certificate of Eligibility", "Needed before any zero-down or funding-fee exemption can be counted.", "medium", null, 45, "goal_home"],
]);

function published(id: string, caseId: string, version: number, data: FinancialData, publishedDays: number, a: ActionItem[], findings: string[], status: PublishedSnapshot["status"] = "published"): PublishedSnapshot {
  const modules = modulesFor("personal");
  return {
    id, caseId, memberId: "usr_005", version, assessmentType: "personal", appointmentDate: daysFromToday(publishedDays), publishedAt: at(publishedDays, "18:20"),
    staffId: "usr_002", staffName: "Sam Rivera", approvedInputs: data, results: computeSnapshot(data, DEFAULT_ASSUMPTIONS, settings.thresholds, modules),
    targets: [{ id: "t1", label: "Monthly discretionary allowance", value: version === 1 ? 430 : 410, note: "Agreed with Riley during the review." }],
    assumptions: DEFAULT_ASSUMPTIONS, assumptionVersion: 1, calculationVersion: CALCULATION_VERSION, scenarios: ["current", "comfortable", "maximum_housing"],
    findings: findings.map((text, i) => ({ id: `f${i}`, text, tone: i === 0 ? "priority" : i === 1 ? "attention" : "positive" })),
    goals: data.goals, actions: a, resources: ["Military OneSource financial counseling", "VA home loan guaranty", "CFPB debt payoff worksheet"],
    memberNotes: version === 1 ? "Great first session — the focus for the next 90 days is the starter emergency fund." : "Strong progress since August: card balance down $1,900 and savings doubled.",
    disclosures: DISCLOSURES, status, sourceKey: at(publishedDays, "18:10"),
  };
}

export const publishedSnapshots: PublishedSnapshot[] = [
  published("fs_riley_1", "case_riley_1", 1, riley(1), -110, rileyActionsV1, ["Emergency savings cover less than one month of essential obligations.", "The rewards card costs about $124 a month in interest.", "Cash flow is positive and improving."]),
  published("fs_riley_2", "case_riley_2", 1, riley(2), -18, rileyActionsV2, ["The rewards card is still the most expensive debt — prioritise it.", "Emergency coverage is just over one month; keep building to three.", "A comfortable home budget is within reach once the card is paid off."]),
];

const completedCase = (id: string, publishedId: string, days: number, data: FinancialData, a: ActionItem[]): SnapshotCase => ({
  id, memberId: "usr_005", assessmentType: "personal", concerns: data.concerns, modules: modulesFor("personal"), assignedStaffId: "usr_002", createdAt: at(days - 9),
  appointment: { date: daysFromToday(days), time: "14:00", status: "completed", minutes: days < -50 ? 41 : 38, history: [{ at: at(days - 9), text: "Booked" }, { at: at(days, "14:40"), text: "Completed" }] },
  payment: { status: days < -50 ? "paid" : "included", amount: days < -50 ? 49 : 0, reference: days < -50 ? "pi_demo_fin_001" : undefined },
  questionnaire: { status: "submitted", data, submittedAt: at(days - 2) },
  report: { status: "published", publishedId, firstPublishedAt: at(days, "18:20") },
  draft: draft(data, { actions: a, scenarios: ["current", "comfortable", "maximum_housing"], findings: [{ id: "f0", text: "See published report.", tone: "info" }], agendaDone: ["verify", "review", "primary", "secondary", "publish"] }, -days),
  delivery: { pdf: "sent", notification: "sent", attempts: 1 },
});

export const snapshotCases: SnapshotCase[] = [
  completedCase("case_riley_1", "fs_riley_1", -110, riley(1), rileyActionsV1),
  completedCase("case_riley_2", "fs_riley_2", -18, riley(2), rileyActionsV2),
  {
    id: "case_pat", memberId: "usr_013", assessmentType: "transition", concerns: pat().concerns, modules: modulesFor("transition"), assignedStaffId: "usr_002", createdAt: at(-6),
    appointment: { date: daysFromToday(2), time: "10:00", status: "confirmed", minutes: null, history: [{ at: at(-6), text: "Booked" }, { at: at(-5), text: "Confirmed by Sam Rivera" }] },
    payment: { status: "paid", amount: 59, reference: "pi_demo_fin_014" },
    questionnaire: { status: "submitted", data: pat(), submittedAt: at(-1, "21:10") },
    report: { status: "in_progress" },
    draft: draft(pat(), {
      revisions: [{ id: "rev_1", path: "contributions.extraDebt", label: "Extra debt payments", original: "$0.00", revised: "$45.00", reason: "Member confirmed the store card is paid $150 vs the $105 minimum.", staffId: "usr_002", staffName: "Sam Rivera", at: at(0, "13:05"), assumptionVersion: 1 }],
      scenarios: ["current", "transition"],
      findings: [{ id: "f1", text: "Transition fund is 18% funded with nine months to go.", tone: "attention" }],
      internalNotes: "Member mentioned a possible job offer from a Killeen contractor; confirm before the meeting.",
    }, 0),
    delivery: { pdf: "not_started", notification: "not_started", attempts: 0 },
  },
  {
    id: "case_taylor", memberId: "usr_006", assessmentType: "personal", concerns: taylor().concerns, modules: modulesFor("personal"), assignedStaffId: "usr_002", createdAt: at(-9),
    appointment: { date: daysFromToday(-1), time: "15:00", status: "completed", minutes: 39, history: [{ at: at(-9), text: "Booked" }, { at: at(-1, "15:40"), text: "Completed" }] },
    payment: { status: "paid", amount: 49, reference: "pi_demo_fin_015" },
    questionnaire: { status: "submitted", data: taylor(), submittedAt: at(-3) },
    report: { status: "ready" },
    draft: draft(taylor(), {
      scenarios: ["current", "comfortable", "maximum_housing"],
      findings: [
        { id: "f1", text: "Cash flow is strong: about 26% of take-home pay is left after spending.", tone: "positive" },
        { id: "f2", text: "Emergency savings cover about 3 months of essentials.", tone: "positive" },
        { id: "f3", text: "The down payment goal has no designated savings yet.", tone: "attention" },
      ],
      actions: actions([
        ["Open a separate down-payment account", "Automate $500 a month on payday.", "high", 30000, 30, "g1"],
        ["Clear the Visa balance", "At $200 a month it is gone in about 12 months; adding $135 brings that to 7.", "medium", 2100, 210],
        ["Review 457(b) contribution", "Confirm whether the employer offers any match.", "low", null, 60],
      ]),
      memberNotes: "You're in good shape. The main gap is the down payment timeline.",
      internalNotes: "Ready for publication after a final check of the housing assumptions.",
      agendaDone: ["verify", "review", "primary", "secondary"],
    }, 1),
    delivery: { pdf: "not_started", notification: "not_started", attempts: 0 },
  },
  {
    id: "case_alex", memberId: "usr_009", assessmentType: "guard_reserve", concerns: alex().concerns, modules: modulesFor("guard_reserve"), createdAt: at(-2),
    appointment: { date: daysFromToday(6), time: "13:00", status: "requested", minutes: null, history: [{ at: at(-2), text: "Booked" }] },
    payment: { status: "pending", amount: 59 },
    questionnaire: { status: "in_progress", data: alex() },
    report: { status: "none" },
    delivery: { pdf: "not_started", notification: "not_started", attempts: 0 },
  },
  {
    id: "case_morgan", memberId: "usr_007", assessmentType: "retirement", concerns: ["Retirement"], modules: modulesFor("retirement"), createdAt: at(-20),
    appointment: { date: daysFromToday(-10), time: "11:00", status: "cancelled", minutes: null, history: [{ at: at(-20), text: "Booked" }, { at: at(-12), text: "Cancelled by member" }] },
    payment: { status: "refunded", amount: 59, reference: "pi_demo_fin_011" },
    questionnaire: { status: "not_started", data: { ...alex(), incomes: [], expenses: [], military: undefined, concerns: ["Retirement"] } },
    report: { status: "none" },
    delivery: { pdf: "not_started", notification: "not_started", attempts: 0 },
  },
  {
    id: "case_devon", memberId: "usr_008", assessmentType: "personal", concerns: ["Budgeting"], modules: modulesFor("personal"), assignedStaffId: "usr_002", createdAt: at(-12),
    appointment: { date: daysFromToday(-5), time: "09:00", status: "no_show", minutes: null, history: [{ at: at(-12), text: "Booked" }, { at: at(-5, "09:20"), text: "Marked no-show" }] },
    payment: { status: "paid", amount: 49, reference: "pi_demo_fin_012" },
    questionnaire: { status: "submitted", data: { ...taylor(), identity: { ...taylor().identity, state: "", employment: "" } }, submittedAt: at(-6) },
    report: { status: "draft" },
    delivery: { pdf: "not_started", notification: "not_started", attempts: 0 },
  },
];

export const liveProfiles: LiveFinancialProfile[] = [
  { id: "lfp_usr_005", memberId: "usr_005", data: riley(3), consent: { save: true, sharing: false, at: at(-110) }, updatedAt: at(-3) },
];

export const milestones: TimelineMilestone[] = [
  { id: "ms_1", memberId: "usr_005", title: "Rewards card paid off", kind: "debt", date: daysFromToday(320), reminder: true, done: false },
  { id: "ms_2", memberId: "usr_005", title: "Emergency fund at 3 months", kind: "savings", date: daysFromToday(400), reminder: true, done: false },
  { id: "ms_3", memberId: "usr_005", title: "Starter emergency fund ($5,200)", kind: "savings", date: daysFromToday(-30), reminder: false, done: true },
];

export const actionProgress: ActionProgress[] = [
  { id: "fs_riley_1:act_1", memberId: "usr_005", status: "completed", updatedAt: at(-30) },
  { id: "fs_riley_1:act_2", memberId: "usr_005", status: "completed", updatedAt: at(-60) },
  { id: "fs_riley_1:act_3", memberId: "usr_005", status: "deferred", updatedAt: at(-40) },
  { id: "fs_riley_2:act_1", memberId: "usr_005", status: "in_progress", updatedAt: at(-10) },
];

export const financialSettings: FinancialSettings[] = [settings];
export const referenceRules: ReferenceRule[] = REFERENCE_RULES;
