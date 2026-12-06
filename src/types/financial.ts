/**
 * Financial Readiness Center (Financial Snapshot spec). Pure data shapes.
 * All amounts are USD. Rates are decimals (0.05 = 5%). `null` always means "not provided" — never zero.
 */

export type Frequency = "weekly" | "biweekly" | "twice_monthly" | "monthly" | "quarterly" | "annual";
export type AssessmentScope = "individual" | "household";

export type AssessmentType =
  | "personal"
  | "active_duty"
  | "transition"
  | "deployment"
  | "pcs"
  | "military_family"
  | "guard_reserve"
  | "retirement"
  | "entrepreneur";

/** Calculation modules staff can switch on for a case. */
export type FinancialModule =
  | "core"
  | "budget"
  | "emergency"
  | "housing"
  | "vehicle"
  | "combined"
  | "retirement"
  | "investment"
  | "debt"
  | "stress"
  | "goals"
  | "military_pay"
  | "tsp"
  | "pension"
  | "civilian_salary"
  | "separation"
  | "deployment"
  | "pcs"
  | "guard_reserve"
  | "spouse"
  | "benefits"
  | "business_startup";

export type IncomeSourceKind =
  | "wages"
  | "spouse_wages"
  | "military_pay"
  | "reserve_pay"
  | "business"
  | "rental"
  | "va_compensation"
  | "pension"
  | "social_security"
  | "irregular"
  | "other";

export interface IncomeSource {
  id: string;
  label: string;
  kind: IncomeSourceKind;
  owner: "member" | "spouse";
  gross: number | null;
  net: number | null;
  frequency: Frequency;
  taxable: boolean;
  /** Recurring baseline income. Temporary income is excluded from baseline affordability. */
  recurring: boolean;
  /** Unconfirmed income (e.g. an unawarded claim) stays hypothetical. */
  confirmed: boolean;
  endDate?: string;
  /** Expected start for retirement income (age). */
  startAge?: number | null;
}

export type ExpenseCategory =
  | "rent"
  | "mortgage"
  | "property_tax"
  | "home_insurance"
  | "hoa"
  | "utilities"
  | "home_maintenance"
  | "vehicle_payment"
  | "auto_insurance"
  | "fuel"
  | "registration"
  | "vehicle_repairs"
  | "food"
  | "healthcare"
  | "childcare"
  | "support"
  | "discretionary"
  | "custom";

export interface ExpenseItem {
  id: string;
  category: ExpenseCategory;
  label: string;
  amount: number | null;
  frequency: Frequency;
  essential: boolean;
  /** A mortgage or auto payment recorded as a debt. The debt's payment is used; this row is not counted twice. */
  linkedDebtId?: string;
}

export type DebtType = "credit_card" | "auto" | "mortgage" | "student" | "personal" | "medical" | "other";

export interface DebtItem {
  id: string;
  nickname: string;
  type: DebtType;
  balance: number | null;
  apr: number | null;
  minPayment: number | null;
  actualPayment: number | null;
  remainingMonths: number | null;
  status: "current" | "delinquent" | "deferred";
  /** Revolving accounts only. */
  creditLimit: number | null;
  /** Possibly eligible for SCRA (debt taken out before active service). */
  preService: boolean;
}

export type AssetType = "checking" | "savings" | "cd" | "retirement" | "brokerage" | "real_estate" | "vehicle" | "business" | "other";

export interface AssetReserves {
  emergency?: number;
  pcs?: number;
  transition?: number;
  other?: number;
}

export interface AssetItem {
  id: string;
  type: AssetType;
  label: string;
  balance: number | null;
  /** Portions of this balance designated for goals (never more than the balance). */
  reserves: AssetReserves;
}

export interface Contributions {
  /** Retirement contributions taken from pay before take-home. */
  payrollRetirement: number | null;
  employerMatch: number | null;
  /** S — planned cash savings from take-home pay. */
  cashSavings: number | null;
  /** I — investments from take-home pay. */
  takeHomeInvesting: number | null;
  /** X — extra debt payments above the required minimums. */
  extraDebt: number | null;
  creditScoreRange?: "" | "below_580" | "580_669" | "670_739" | "740_799" | "800_plus";
}

export type GoalKind = "emergency" | "home" | "vehicle" | "debt" | "education" | "retirement" | "business" | "pcs" | "transition" | "other";

export interface FinancialGoal {
  id: string;
  name: string;
  kind: GoalKind;
  target: number;
  current: number;
  targetDate?: string;
  monthlyContribution: number | null;
  /** Debt goals: starting and target balance. */
  startingDebt?: number;
  targetDebt?: number;
}

export interface RetirementPrefs {
  desiredAge: number | null;
  desiredMonthlyIncome: number | null;
  basis: "before_tax" | "after_tax";
  dollars: "today" | "future";
}

export type MilitaryComponent = "active" | "guard" | "reserve" | "veteran" | "retired" | "none";
export type RetirementSystem = "high3" | "brs" | "redux" | "unknown";

/** LES amounts (monthly). Capture net pay OR rebuild it from components — never both. */
export interface LesPay {
  mode: "net" | "components";
  netPay: number | null;
  basicPay: number | null;
  bah: number | null;
  bas: number | null;
  oha: number | null;
  cola: number | null;
  specialPay: number | null;
  /** Temporary pay (hazard, family separation, deployment). Excluded from long-term affordability. */
  temporaryPay: number | null;
  taxes: number | null;
  deductions: number | null;
}

export interface MilitaryInfo {
  branch: string;
  component: MilitaryComponent;
  payGrade: string;
  yearsOfService: number | null;
  retirementSystem: RetirementSystem;
  separationDate?: string;
  pcsDate?: string;
  deploymentMonths: number | null;
  retirementPoints: number | null;
  tspTraditional: number | null;
  tspRoth: number | null;
  /** Personal TSP contribution rate (decimal). */
  tspRate: number | null;
  /** Eligible for BRS matching — member-reported, never inferred. */
  matchEligible: boolean;
  les: LesPay;
  spouseMilitary: boolean;
}

export interface FinancialIdentity {
  age: number | null;
  state: string;
  zip: string;
  employment: string;
  dependents: number | null;
  housing: "" | "rent" | "own" | "military_housing" | "family" | "other";
  maritalStatus: string;
}

/** Everything the questionnaire and the live profile capture. */
export interface FinancialData {
  scope: AssessmentScope;
  identity: FinancialIdentity;
  incomes: IncomeSource[];
  expenses: ExpenseItem[];
  debts: DebtItem[];
  assets: AssetItem[];
  contributions: Contributions;
  goals: FinancialGoal[];
  retirement: RetirementPrefs;
  military?: MilitaryInfo;
  planning: PlanningInputs;
  concerns: string[];
}

/** Module-specific inputs. Only the sections for the selected assessment are asked. */
export interface PlanningInputs {
  housing?: { downPayment: number; fixedCosts: number; taxRate: number; fundingFeeRate: number; financedFees: number; closingCosts: number; existingHousingEnds: boolean; vaVerified: boolean };
  vehicle?: { downPayment: number; tradeValue: number; tradePayoff: number; ownershipCosts: number; salesTaxRate: number; replacesExisting: boolean };
  separation?: { civilianExpenses: number; reliableIncome: number; oneTimeCosts: number; coverageMonths: number; expectedSalary: number | null; jobSearchMonths: number | null };
  deployment?: { tempPayChange: number; taxSavings: number; eliminated: number; additional: number };
  pcs?: { movingExpenses: number; reimbursements: number; tempIncomeLoss: number; costsBeforeReimbursement: number; advances: number; housingChange: number };
  guard?: { annualReserveNet: number; continuingCivilian: number; activationNet: number; differentialPay: number; activatedExpenses: number; months: number; oneTime: number };
  spouse?: { unemploymentMonths: number; childcare: number; workCosts: number; licensing: number; certifications: number; jobSearch: number };
  business?: { oneTime: number; personalRunway: number; businessExpenses: number; conservativeRevenue: number; businessRunway: number };
}

/** The member's own, separately maintained profile. Never staff-reviewed. */
export interface LiveFinancialProfile {
  id: string;
  memberId: string;
  data: FinancialData;
  consent: { save: boolean; sharing: boolean; at: string };
  updatedAt: string;
}

/** Editable planning assumptions (versioned). */
export interface PlanningAssumptions {
  housingNetComfortable: number;
  housingNetMaximum: number;
  housingGrossComfortable: number;
  housingGrossMaximum: number;
  transportationRatio: number;
  bufferRate: number;
  budgetSplit: [number, number, number];
  growthRates: [number, number, number];
  inflation: number;
  withdrawalRate: number;
  emergencyMonths: number;
  transitionWindowMonths: number;
  mortgageRate: number;
  mortgageTermYears: number;
  vehicleRate: number;
  vehicleTermMonths: number;
  effectiveTaxRate: number;
}

export interface IndicatorThresholds {
  cashFlow: [number, number, number]; // <0 priority, 0–a attention, a–b stable, ≥b strong
  emergency: [number, number, number]; // <a critical, a–b attention, b–c stable, ≥c strong
  dti: [number, number, number]; // <a low, a–b moderate, b–c elevated, ≥c high
  highApr: number;
}

export interface AssessmentOffering {
  type: AssessmentType;
  enabled: boolean;
  /** Price for members who have no included appointment left. 0 = free. */
  price: number;
  /** Percent discount per audience/tier name, e.g. { Pro: 50 }. */
  discounts: Record<string, number>;
  /** Appointments included per year by plan tier name, e.g. { Pro: 1, Plus: 0 }. */
  included: Record<string, number>;
}

export interface FinancialSettings {
  id: string;
  version: number;
  assumptions: PlanningAssumptions;
  thresholds: IndicatorThresholds;
  offerings: AssessmentOffering[];
  modules: Record<FinancialModule, boolean>;
  appointmentMinutes: number;
  actionPlanDays: number;
  /** Weekday availability windows for bookings. */
  availability: { weekdays: number[]; times: string[] };
  updatedAt: string;
  updatedByName: string;
}

/** Reference data (official rules) is managed separately from planning assumptions. */
export interface ReferenceRule {
  id: string;
  name: string;
  value: string;
  source: string;
  effectiveDate: string;
  lastReviewed: string;
  population: string;
  verifiedBy: string;
  version: number;
  /** Stale rules are marked unavailable until reviewed. */
  status: "current" | "stale";
}

export type AppointmentState = "requested" | "confirmed" | "completed" | "cancelled" | "no_show";
export type PaymentState = "not_required" | "included" | "pending" | "paid" | "refunded";
export type QuestionnaireState = "not_started" | "in_progress" | "submitted";
export type ReportState = "none" | "draft" | "in_progress" | "ready" | "published" | "superseded" | "archived";
export type DeliveryState = "not_started" | "pending" | "sent" | "failed";

export interface InputRevision {
  id: string;
  path: string;
  label: string;
  original: string;
  revised: string;
  reason: string;
  staffId: string;
  staffName: string;
  at: string;
  assumptionVersion: number;
}

export type ActionStatus = "not_started" | "in_progress" | "completed" | "deferred";

export interface ActionItem {
  id: string;
  title: string;
  description: string;
  priority: "high" | "medium" | "low";
  targetAmount: number | null;
  targetDate?: string;
  linkedGoalId?: string;
  linkedResource?: string;
  status: ActionStatus;
}

export interface Finding {
  id: string;
  text: string;
  tone: "priority" | "attention" | "positive" | "info";
}

export type ScenarioKind = "current" | "comfortable" | "maximum_housing" | "custom" | "transition" | "deployment" | "pcs" | "single_income" | "retirement";

export interface StaffTarget {
  id: string;
  label: string;
  value: number;
  note: string;
}

export interface SnapshotDraft {
  /** Staff-verified inputs (start as a copy of the submitted questionnaire). */
  inputs: FinancialData;
  assumptions: PlanningAssumptions;
  assumptionVersion: number;
  revisions: InputRevision[];
  scenarios: ScenarioKind[];
  findings: Finding[];
  actions: ActionItem[];
  resources: string[];
  targets: StaffTarget[];
  memberNotes: string;
  /** Confidential: never published. */
  internalNotes: string;
  agendaDone: string[];
  savedAt: string;
}

export interface SnapshotCase {
  id: string;
  memberId: string;
  assessmentType: AssessmentType;
  concerns: string[];
  modules: FinancialModule[];
  assignedStaffId?: string;
  createdAt: string;
  appointment: { date: string; time: string; status: AppointmentState; minutes: number | null; history: { at: string; text: string }[] };
  payment: { status: PaymentState; amount: number; reference?: string };
  questionnaire: { status: QuestionnaireState; data: FinancialData; submittedAt?: string; remindedAt?: string; consentAt?: string };
  report: { status: ReportState; publishedId?: string; firstPublishedAt?: string };
  draft?: SnapshotDraft;
  delivery: { pdf: DeliveryState; notification: DeliveryState; attempts: number };
}

/** Immutable, versioned published report. */
export interface PublishedSnapshot {
  id: string;
  caseId: string;
  memberId: string;
  version: number;
  assessmentType: AssessmentType;
  appointmentDate: string;
  publishedAt: string;
  staffId: string;
  staffName: string;
  approvedInputs: FinancialData;
  /** Original calculated results at the moment of publication. */
  results: import("../features/financial/snapshot").SnapshotResults;
  targets: StaffTarget[];
  assumptions: PlanningAssumptions;
  assumptionVersion: number;
  calculationVersion: string;
  scenarios: ScenarioKind[];
  findings: Finding[];
  goals: FinancialGoal[];
  actions: ActionItem[];
  resources: string[];
  memberNotes: string;
  disclosures: string[];
  status: "published" | "superseded" | "archived";
  revisionOf?: string;
  revisionReason?: string;
  /** The draft save this version was published from — makes Publish idempotent. */
  sourceKey: string;
}

/** Member-tracked action progress, kept apart from the immutable report. */
export interface ActionProgress {
  id: string; // `${snapshotId}:${actionId}`
  memberId: string;
  status: ActionStatus;
  updatedAt: string;
}

export interface TimelineMilestone {
  id: string;
  memberId: string;
  title: string;
  kind: "savings" | "debt" | "purchase" | "deployment" | "pcs" | "separation" | "certification" | "employment" | "business" | "retirement";
  date: string;
  reminder: boolean;
  done: boolean;
}
