"use client";

import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { assessmentInfo, emptyMilitary } from "@/features/financial/assessments";
import { newId } from "@/lib/slug";
import { NumField, RateField } from "./format";
import type {
  AssessmentType, AssetItem, DebtItem, ExpenseCategory, ExpenseItem, FinancialData, FinancialGoal, Frequency, IncomeSource, MilitaryInfo, PlanningInputs,
} from "@/types";

export type SectionId = "identity" | "income" | "expenses" | "debts" | "assets" | "contributions" | "retirement" | "military" | "planning";
export const SECTION_LABEL: Record<SectionId, string> = {
  identity: "About you", income: "Income", expenses: "Expenses", debts: "Debts", assets: "Savings & assets", contributions: "Contributions & goals",
  retirement: "Retirement", military: "Military details", planning: "Your situation",
};

/** Which questionnaire sections apply to an assessment (only applicable fields are shown). */
export function sectionsFor(type: AssessmentType | undefined, hasMilitary: boolean): SectionId[] {
  const info = type ? assessmentInfo(type) : undefined;
  const out: SectionId[] = ["identity", "income", "expenses", "debts", "assets", "contributions"];
  if (!type || info!.modules.includes("retirement") || info!.modules.includes("pension")) out.push("retirement");
  if (info?.military || hasMilitary) out.push("military");
  if (type && type !== "personal" && type !== "retirement") out.push("planning");
  else if (type === "personal") out.push("planning");
  return out;
}

const FREQ: [Frequency, string][] = [["weekly", "Weekly"], ["biweekly", "Every 2 weeks"], ["twice_monthly", "Twice a month"], ["monthly", "Monthly"], ["quarterly", "Quarterly"], ["annual", "Yearly"]];
const INCOME_KIND: [IncomeSource["kind"], string][] = [["wages", "Wages / salary"], ["spouse_wages", "Spouse wages"], ["military_pay", "Military pay"], ["reserve_pay", "Drill / Reserve pay"], ["business", "Business net income"], ["rental", "Rental net income"], ["va_compensation", "VA compensation"], ["pension", "Pension"], ["social_security", "Social Security"], ["irregular", "Irregular / side income"], ["other", "Other"]];
const EXPENSE_CAT: [ExpenseCategory, string, boolean][] = [
  ["rent", "Rent", true], ["mortgage", "Mortgage payment", true], ["property_tax", "Property tax", true], ["home_insurance", "Home / flood insurance", true], ["hoa", "HOA", true], ["utilities", "Utilities", true], ["home_maintenance", "Home maintenance", true],
  ["vehicle_payment", "Vehicle payment", true], ["auto_insurance", "Auto insurance", true], ["fuel", "Fuel", true], ["registration", "Registration", true], ["vehicle_repairs", "Vehicle repairs", true],
  ["food", "Food", true], ["healthcare", "Healthcare", true], ["childcare", "Childcare", true], ["support", "Support obligations", true], ["discretionary", "Discretionary", false], ["custom", "Other (custom)", true],
];
const DEBT_TYPE: [DebtItem["type"], string][] = [["credit_card", "Credit card"], ["auto", "Auto loan"], ["mortgage", "Mortgage"], ["student", "Student loan"], ["personal", "Personal loan"], ["medical", "Medical"], ["other", "Other"]];
const ASSET_TYPE: [AssetItem["type"], string][] = [["checking", "Checking"], ["savings", "Savings"], ["cd", "CD"], ["retirement", "Retirement (401k/IRA/TSP)"], ["brokerage", "Brokerage"], ["real_estate", "Real estate"], ["vehicle", "Vehicle"], ["business", "Business"], ["other", "Other"]];
const GOAL_KIND: [FinancialGoal["kind"], string][] = [["emergency", "Emergency fund"], ["home", "Home"], ["vehicle", "Vehicle"], ["debt", "Pay off debt"], ["education", "Education"], ["retirement", "Retirement"], ["business", "Business"], ["pcs", "PCS"], ["transition", "Transition"], ["other", "Other"]];

function Select<T extends string>({ id, label, value, options, onChange }: { id: string; label: string; value: T; options: [T, string][]; onChange: (v: T) => void }) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id} className="text-sm font-medium text-olive-950">{label}</Label>
      <NativeSelect id={id} value={value} onChange={(e) => onChange(e.target.value as T)}>{options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</NativeSelect>
    </div>
  );
}
function Text({ id, label, value, onChange, type = "text" }: { id: string; label: string; value: string | undefined; onChange: (v: string) => void; type?: string }) {
  return <div className="space-y-1.5"><Label htmlFor={id} className="text-sm font-medium text-olive-950">{label}</Label><Input id={id} type={type} value={value ?? ""} onChange={(e) => onChange(e.target.value)} /></div>;
}
function Check({ id, label, checked, onChange }: { id: string; label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return <label htmlFor={id} className="flex min-h-10 items-center gap-2 text-sm"><Checkbox id={id} checked={checked} onCheckedChange={(v) => onChange(!!v)} />{label}</label>;
}

function Rows<T extends { id: string }>({ items, onChange, empty, make, addLabel, render, label }: { items: T[]; onChange: (next: T[]) => void; empty: string; make: () => T; addLabel: string; render: (item: T, set: (patch: Partial<T>) => void) => React.ReactNode; label: (item: T) => string }) {
  return (
    <div className="space-y-3">
      {items.length === 0 && <p className="rounded-md border border-dashed p-4 text-center text-sm text-muted-foreground">{empty}</p>}
      {items.map((item) => (
        <fieldset key={item.id} className="relative rounded-lg border bg-white p-4 pr-12">
          <legend className="sr-only">{label(item)}</legend>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{render(item, (patch) => onChange(items.map((x) => (x.id === item.id ? { ...x, ...patch } : x))))}</div>
          <Button type="button" variant="ghost" size="icon-sm" className="absolute right-2 top-2" aria-label={`Remove ${label(item)}`} onClick={() => onChange(items.filter((x) => x.id !== item.id))}><Trash2 /></Button>
        </fieldset>
      ))}
      <Button type="button" variant="outline" size="sm" onClick={() => onChange([...items, make()])}><Plus /> {addLabel}</Button>
    </div>
  );
}

/** Edits one section of FinancialData. `p` prefixes element ids so several editors can share a page. */
export function DataSection({ section, value, onChange, p = "fd", type }: { section: SectionId; value: FinancialData; onChange: (next: FinancialData) => void; p?: string; type?: AssessmentType }) {
  const set = (patch: Partial<FinancialData>) => onChange({ ...value, ...patch });
  const id = (s: string) => `${p}-${s}`;
  switch (section) {
    case "identity": {
      const i = value.identity;
      const si = (patch: Partial<FinancialData["identity"]>) => set({ identity: { ...i, ...patch } });
      return (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Select id={id("scope")} label="Assessment covers" value={value.scope} options={[["individual", "Just me"], ["household", "My household"]]} onChange={(v) => set({ scope: v })} />
          <NumField id={id("age")} label="Age" value={i.age} onChange={(v) => si({ age: v })} />
          <Text id={id("state")} label="State (2 letters)" value={i.state} onChange={(v) => si({ state: v.toUpperCase().slice(0, 2) })} />
          <Text id={id("zip")} label="ZIP code" value={i.zip} onChange={(v) => si({ zip: v.replace(/\D/g, "").slice(0, 5) })} />
          <Text id={id("emp")} label="Employment" value={i.employment} onChange={(v) => si({ employment: v })} />
          <NumField id={id("deps")} label="Dependents" value={i.dependents} onChange={(v) => si({ dependents: v })} />
          <Select id={id("housing")} label="Housing" value={i.housing} options={[["", "Choose…"], ["rent", "Rent"], ["own", "Own"], ["military_housing", "Military housing"], ["family", "With family"], ["other", "Other"]]} onChange={(v) => si({ housing: v })} />
          <Text id={id("marital")} label="Marital status (optional)" value={i.maritalStatus} onChange={(v) => si({ maritalStatus: v })} />
        </div>
      );
    }
    case "income":
      return <Rows items={value.incomes} onChange={(incomes) => set({ incomes })} label={(x) => x.label || "income"} addLabel="Add income" empty="No income sources yet." make={(): IncomeSource => ({ id: newId("inc"), label: "", kind: "wages", owner: "member", gross: null, net: null, frequency: "monthly", taxable: true, recurring: true, confirmed: true })}
        render={(x, s) => <>
          <Text id={id(`${x.id}-l`)} label="Name" value={x.label} onChange={(v) => s({ label: v })} />
          <Select id={id(`${x.id}-k`)} label="Source" value={x.kind} options={INCOME_KIND} onChange={(v) => s({ kind: v })} />
          <Select id={id(`${x.id}-o`)} label="Whose" value={x.owner} options={[["member", "Mine"], ["spouse", "Spouse / partner"]]} onChange={(v) => s({ owner: v })} />
          <Select id={id(`${x.id}-f`)} label="How often" value={x.frequency} options={FREQ} onChange={(v) => s({ frequency: v })} />
          <NumField id={id(`${x.id}-g`)} label="Gross amount" value={x.gross} onChange={(v) => s({ gross: v })} suffix="USD" />
          <NumField id={id(`${x.id}-n`)} label="Take-home amount" value={x.net} onChange={(v) => s({ net: v })} suffix="USD" />
          <Check id={id(`${x.id}-r`)} label="Recurring (not temporary)" checked={x.recurring} onChange={(v) => s({ recurring: v })} />
          <Check id={id(`${x.id}-c`)} label="Confirmed (already awarded / certain)" checked={x.confirmed} onChange={(v) => s({ confirmed: v })} />
          {!x.recurring && <Text id={id(`${x.id}-e`)} label="Ends on" type="date" value={x.endDate} onChange={(v) => s({ endDate: v })} />}
        </>} />;
    case "expenses":
      return <Rows items={value.expenses} onChange={(expenses) => set({ expenses })} label={(x) => x.label || "expense"} addLabel="Add expense" empty="No expenses yet." make={(): ExpenseItem => ({ id: newId("exp"), category: "rent", label: "", amount: null, frequency: "monthly", essential: true })}
        render={(x, s) => <>
          <Select id={id(`${x.id}-c`)} label="Category" value={x.category} options={EXPENSE_CAT.map(([v, l]) => [v, l] as [ExpenseCategory, string])} onChange={(v) => s({ category: v, essential: EXPENSE_CAT.find((c) => c[0] === v)?.[2] ?? true, label: x.label || (EXPENSE_CAT.find((c) => c[0] === v)?.[1] ?? "") })} />
          <Text id={id(`${x.id}-l`)} label="Name" value={x.label} onChange={(v) => s({ label: v })} />
          <NumField id={id(`${x.id}-a`)} label="Amount" value={x.amount} onChange={(v) => s({ amount: v })} suffix="USD" />
          <Select id={id(`${x.id}-f`)} label="How often" value={x.frequency} options={FREQ} onChange={(v) => s({ frequency: v })} />
          <Check id={id(`${x.id}-e`)} label="Essential" checked={x.essential} onChange={(v) => s({ essential: v })} />
          {(x.category === "mortgage" || x.category === "vehicle_payment") && (
            <Select id={id(`${x.id}-d`)} label="Paid on this debt" value={x.linkedDebtId ?? ""} options={[["", "Not linked"], ...value.debts.map((d) => [d.id, d.nickname || "Debt"] as [string, string])]} onChange={(v) => s({ linkedDebtId: v || undefined })} />
          )}
        </>} />;
    case "debts":
      return <Rows items={value.debts} onChange={(debts) => set({ debts })} label={(x) => x.nickname || "debt"} addLabel="Add debt" empty="No debts. Great — or add any you have." make={(): DebtItem => ({ id: newId("debt"), nickname: "", type: "credit_card", balance: null, apr: null, minPayment: null, actualPayment: null, remainingMonths: null, status: "current", creditLimit: null, preService: false })}
        render={(x, s) => <>
          <Text id={id(`${x.id}-n`)} label="Nickname (no account numbers)" value={x.nickname} onChange={(v) => s({ nickname: v })} />
          <Select id={id(`${x.id}-t`)} label="Type" value={x.type} options={DEBT_TYPE} onChange={(v) => s({ type: v })} />
          <NumField id={id(`${x.id}-b`)} label="Balance" value={x.balance} onChange={(v) => s({ balance: v })} suffix="USD" />
          <RateField id={id(`${x.id}-r`)} label="APR" value={x.apr} onChange={(v) => s({ apr: v })} />
          <NumField id={id(`${x.id}-m`)} label="Minimum payment" value={x.minPayment} onChange={(v) => s({ minPayment: v })} suffix="USD" />
          <NumField id={id(`${x.id}-a`)} label="Actual payment" value={x.actualPayment} onChange={(v) => s({ actualPayment: v })} suffix="USD" />
          <NumField id={id(`${x.id}-rm`)} label="Months remaining" value={x.remainingMonths} onChange={(v) => s({ remainingMonths: v })} />
          <Select id={id(`${x.id}-s`)} label="Status" value={x.status} options={[["current", "Current"], ["delinquent", "Behind / delinquent"], ["deferred", "Deferred"]]} onChange={(v) => s({ status: v })} />
          {x.type === "credit_card" && <NumField id={id(`${x.id}-cl`)} label="Credit limit" value={x.creditLimit} onChange={(v) => s({ creditLimit: v })} suffix="USD" />}
          <Check id={id(`${x.id}-p`)} label="Taken out before active service" checked={x.preService} onChange={(v) => s({ preService: v })} />
        </>} />;
    case "assets":
      return <Rows items={value.assets} onChange={(assets) => set({ assets })} label={(x) => x.label || "asset"} addLabel="Add account or asset" empty="No savings or assets yet." make={(): AssetItem => ({ id: newId("ast"), type: "savings", label: "", balance: null, reserves: {} })}
        render={(x, s) => <>
          <Select id={id(`${x.id}-t`)} label="Type" value={x.type} options={ASSET_TYPE} onChange={(v) => s({ type: v })} />
          <Text id={id(`${x.id}-l`)} label="Name (no account numbers)" value={x.label} onChange={(v) => s({ label: v })} />
          <NumField id={id(`${x.id}-b`)} label="Balance / value" value={x.balance} onChange={(v) => s({ balance: v })} suffix="USD" />
          <NumField id={id(`${x.id}-e`)} label="Of which: emergency reserve" value={x.reserves.emergency ?? null} onChange={(v) => s({ reserves: { ...x.reserves, emergency: v ?? undefined } })} suffix="USD" />
          <NumField id={id(`${x.id}-p`)} label="Of which: PCS reserve" value={x.reserves.pcs ?? null} onChange={(v) => s({ reserves: { ...x.reserves, pcs: v ?? undefined } })} suffix="USD" />
          <NumField id={id(`${x.id}-tr`)} label="Of which: transition reserve" value={x.reserves.transition ?? null} onChange={(v) => s({ reserves: { ...x.reserves, transition: v ?? undefined } })} suffix="USD" />
          <NumField id={id(`${x.id}-o`)} label="Of which: other goals" value={x.reserves.other ?? null} onChange={(v) => s({ reserves: { ...x.reserves, other: v ?? undefined } })} suffix="USD" />
        </>} />;
    case "contributions": {
      const c = value.contributions;
      const sc = (patch: Partial<FinancialData["contributions"]>) => set({ contributions: { ...c, ...patch } });
      return (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <NumField id={id("payroll")} label="Retirement from payroll / month" value={c.payrollRetirement} onChange={(v) => sc({ payrollRetirement: v })} suffix="USD" hint="Taken out before take-home pay." />
            <NumField id={id("match")} label="Employer match / month" value={c.employerMatch} onChange={(v) => sc({ employerMatch: v })} suffix="USD" />
            <NumField id={id("save")} label="Cash savings / month" value={c.cashSavings} onChange={(v) => sc({ cashSavings: v })} suffix="USD" />
            <NumField id={id("inv")} label="Investing from take-home / month" value={c.takeHomeInvesting} onChange={(v) => sc({ takeHomeInvesting: v })} suffix="USD" />
            <NumField id={id("xdebt")} label="Extra debt payments / month" value={c.extraDebt} onChange={(v) => sc({ extraDebt: v })} suffix="USD" hint="Above the required minimums." />
            <Select id={id("credit")} label="Credit score range (optional)" value={c.creditScoreRange ?? ""} options={[["", "Prefer not to say"], ["below_580", "Below 580"], ["580_669", "580–669"], ["670_739", "670–739"], ["740_799", "740–799"], ["800_plus", "800+"]]} onChange={(v) => sc({ creditScoreRange: v })} />
          </div>
          <div>
            <h4 className="mb-2 text-sm font-semibold text-olive-950">Goals</h4>
            <GoalRows goals={value.goals} onChange={(goals) => set({ goals })} p={p} />
          </div>
        </div>
      );
    }
    case "retirement": {
      const r = value.retirement;
      const sr = (patch: Partial<FinancialData["retirement"]>) => set({ retirement: { ...r, ...patch } });
      return (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <NumField id={id("rage")} label="Desired retirement age" value={r.desiredAge} onChange={(v) => sr({ desiredAge: v })} />
          <NumField id={id("rinc")} label="Desired monthly income" value={r.desiredMonthlyIncome} onChange={(v) => sr({ desiredMonthlyIncome: v })} suffix="USD" />
          <Select id={id("rbasis")} label="That income is" value={r.basis} options={[["before_tax", "Before tax"], ["after_tax", "After tax"]]} onChange={(v) => sr({ basis: v })} />
          <Select id={id("rdollars")} label="In" value={r.dollars} options={[["today", "Today's dollars"], ["future", "Future dollars"]]} onChange={(v) => sr({ dollars: v })} />
        </div>
      );
    }
    case "military":
      return <MilitarySection value={value.military ?? emptyMilitary()} onChange={(military) => set({ military })} p={p} />;
    case "planning":
      return <PlanningSection value={value.planning} onChange={(planning) => set({ planning })} p={p} type={type} />;
  }
}

export function GoalRows({ goals, onChange, p }: { goals: FinancialGoal[]; onChange: (g: FinancialGoal[]) => void; p: string }) {
  const id = (s: string) => `${p}-${s}`;
  return <Rows items={goals} onChange={onChange} label={(x) => x.name || "goal"} addLabel="Add goal" empty="No goals yet." make={(): FinancialGoal => ({ id: newId("goal"), name: "", kind: "emergency", target: 0, current: 0, monthlyContribution: null })}
    render={(x, s) => <>
      <Text id={id(`${x.id}-n`)} label="Goal" value={x.name} onChange={(v) => s({ name: v })} />
      <Select id={id(`${x.id}-k`)} label="Type" value={x.kind} options={GOAL_KIND} onChange={(v) => s({ kind: v })} />
      {x.kind === "debt" ? <>
        <NumField id={id(`${x.id}-sd`)} label="Starting balance" value={x.startingDebt ?? null} onChange={(v) => s({ startingDebt: v ?? undefined })} suffix="USD" />
        <NumField id={id(`${x.id}-c`)} label="Current balance" value={x.current} onChange={(v) => s({ current: v ?? 0 })} suffix="USD" />
      </> : <>
        <NumField id={id(`${x.id}-t`)} label="Target amount" value={x.target} onChange={(v) => s({ target: v ?? 0 })} suffix="USD" />
        <NumField id={id(`${x.id}-c`)} label="Saved so far" value={x.current} onChange={(v) => s({ current: v ?? 0 })} suffix="USD" />
      </>}
      <NumField id={id(`${x.id}-m`)} label="Monthly contribution" value={x.monthlyContribution} onChange={(v) => s({ monthlyContribution: v })} suffix="USD" />
      <Text id={id(`${x.id}-d`)} label="Target date" type="date" value={x.targetDate} onChange={(v) => s({ targetDate: v || undefined })} />
    </>} />;
}

function MilitarySection({ value: m, onChange, p }: { value: MilitaryInfo; onChange: (m: MilitaryInfo) => void; p: string }) {
  const id = (s: string) => `${p}-mil-${s}`;
  const s = (patch: Partial<MilitaryInfo>) => onChange({ ...m, ...patch });
  const les = (patch: Partial<MilitaryInfo["les"]>) => s({ les: { ...m.les, ...patch } });
  return (
    <div className="space-y-5">
      <p className="rounded-md bg-sand-50 p-3 text-xs text-muted-foreground">Enter pay figures from your LES by hand. Do not upload orders or share deployment locations, dates of movement or other operational details.</p>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Select id={id("branch")} label="Branch" value={m.branch} options={[["", "Choose…"], ...["Army", "Navy", "Air Force", "Marine Corps", "Coast Guard", "Space Force"].map((b) => [b, b] as [string, string])]} onChange={(v) => s({ branch: v })} />
        <Select id={id("comp")} label="Component / status" value={m.component} options={[["active", "Active duty"], ["guard", "National Guard"], ["reserve", "Reserve"], ["veteran", "Veteran"], ["retired", "Retired"], ["none", "Not applicable"]]} onChange={(v) => s({ component: v })} />
        <Text id={id("grade")} label="Pay grade" value={m.payGrade} onChange={(v) => s({ payGrade: v.toUpperCase().slice(0, 5) })} />
        <NumField id={id("yos")} label="Years of service" value={m.yearsOfService} onChange={(v) => s({ yearsOfService: v })} />
        <Select id={id("sys")} label="Retirement system" value={m.retirementSystem} options={[["unknown", "Not sure"], ["high3", "Legacy High-3"], ["brs", "Blended Retirement (BRS)"], ["redux", "REDUX"]]} onChange={(v) => s({ retirementSystem: v })} />
        <Text id={id("sep")} label="Expected separation / retirement" type="date" value={m.separationDate} onChange={(v) => s({ separationDate: v || undefined })} />
        <Text id={id("pcs")} label="Approximate PCS month" type="date" value={m.pcsDate} onChange={(v) => s({ pcsDate: v || undefined })} />
        <NumField id={id("dep")} label="Approx. deployment length (months)" value={m.deploymentMonths} onChange={(v) => s({ deploymentMonths: v })} />
        <NumField id={id("pts")} label="Retirement points (Guard/Reserve)" value={m.retirementPoints} onChange={(v) => s({ retirementPoints: v })} />
        <NumField id={id("tspt")} label="TSP Traditional balance" value={m.tspTraditional} onChange={(v) => s({ tspTraditional: v })} suffix="USD" />
        <NumField id={id("tspr")} label="TSP Roth balance" value={m.tspRoth} onChange={(v) => s({ tspRoth: v })} suffix="USD" />
        <RateField id={id("tsprate")} label="Your TSP contribution rate" value={m.tspRate} onChange={(v) => s({ tspRate: v })} />
        <Check id={id("match")} label="Eligible for BRS matching (as you understand it)" checked={m.matchEligible} onChange={(v) => s({ matchEligible: v })} />
        <Check id={id("dual")} label="Spouse is also military (dual-military)" checked={m.spouseMilitary} onChange={(v) => s({ spouseMilitary: v })} />
      </div>
      <fieldset className="space-y-3 rounded-lg border bg-white p-4">
        <legend className="px-1 text-sm font-semibold text-olive-950">LES pay (monthly)</legend>
        <Select id={id("lesmode")} label="How do you want to enter pay?" value={m.les.mode} options={[["net", "Net pay only"], ["components", "Individual components"]]} onChange={(v) => les({ mode: v })} />
        <p className="text-xs text-muted-foreground">Use one method only — net pay or components, never both.</p>
        {m.les.mode === "net" ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <NumField id={id("net")} label="LES net pay" value={m.les.netPay} onChange={(v) => les({ netPay: v })} suffix="USD" />
            <NumField id={id("basic")} label="Basic pay (for TSP/pension)" value={m.les.basicPay} onChange={(v) => les({ basicPay: v })} suffix="USD" />
            <NumField id={id("temp")} label="Temporary pay included above" value={m.les.temporaryPay} onChange={(v) => les({ temporaryPay: v })} suffix="USD" hint="Hazard, family separation, deployment pay." />
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {([["basicPay", "Basic pay"], ["bah", "BAH"], ["bas", "BAS"], ["oha", "OHA"], ["cola", "COLA"], ["specialPay", "Special / incentive pay"], ["temporaryPay", "Temporary pay"], ["taxes", "Taxes withheld"], ["deductions", "Other deductions (TSP, SGLI…)"]] as const).map(([k, l]) => (
              <NumField key={k} id={id(k)} label={l} value={m.les[k]} onChange={(v) => les({ [k]: v })} suffix="USD" />
            ))}
          </div>
        )}
      </fieldset>
    </div>
  );
}

function PlanningSection({ value: pl, onChange, p, type }: { value: PlanningInputs; onChange: (v: PlanningInputs) => void; p: string; type?: AssessmentType }) {
  const id = (s: string) => `${p}-pl-${s}`;
  const modules = type ? assessmentInfo(type).modules : [];
  const show = (m: string) => !type || modules.includes(m as never);
  const num = (group: keyof PlanningInputs, key: string, label: string, def: Record<string, number | boolean | null>, suffix = "USD") => {
    const g = (pl[group] ?? def) as Record<string, number | boolean | null>;
    return <NumField key={key} id={id(`${group}-${key}`)} label={label} value={g[key] as number | null} onChange={(v) => onChange({ ...pl, [group]: { ...def, ...g, [key]: v ?? 0 } })} suffix={suffix} />;
  };
  const housingDef = { downPayment: 0, fixedCosts: 450, taxRate: 0.011, fundingFeeRate: 0, financedFees: 0, closingCosts: 0, existingHousingEnds: true, vaVerified: false };
  return (
    <div className="space-y-5">
      {show("housing") && (
        <fieldset className="space-y-3"><legend className="text-sm font-semibold text-olive-950">Buying a home (optional)</legend>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {num("housing", "downPayment", "Down payment", housingDef)}
            {num("housing", "closingCosts", "Closing & prepaid costs", housingDef)}
            {num("housing", "fixedCosts", "Insurance, HOA, utilities, upkeep / month", housingDef)}
            <RateField id={id("tax")} label="Property tax (yearly % of price)" value={(pl.housing ?? housingDef).taxRate} onChange={(v) => onChange({ ...pl, housing: { ...housingDef, ...pl.housing, taxRate: v ?? 0 } })} />
            <Check id={id("va")} label="VA loan eligibility verified (Certificate of Eligibility)" checked={!!pl.housing?.vaVerified} onChange={(v) => onChange({ ...pl, housing: { ...housingDef, ...pl.housing, vaVerified: v } })} />
          </div>
        </fieldset>
      )}
      {show("vehicle") && (
        <fieldset className="space-y-3"><legend className="text-sm font-semibold text-olive-950">Buying a vehicle (optional)</legend>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {(() => { const d = { downPayment: 0, tradeValue: 0, tradePayoff: 0, ownershipCosts: 300, salesTaxRate: 0.06, replacesExisting: true }; return [num("vehicle", "downPayment", "Down payment", d), num("vehicle", "tradeValue", "Trade-in value", d), num("vehicle", "tradePayoff", "Trade-in payoff owed", d), num("vehicle", "ownershipCosts", "Insurance, fuel, upkeep / month", d)]; })()}
          </div>
        </fieldset>
      )}
      {show("separation") && (
        <fieldset className="space-y-3"><legend className="text-sm font-semibold text-olive-950">Separation plans</legend>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {(() => { const d = { civilianExpenses: 0, reliableIncome: 0, oneTimeCosts: 0, coverageMonths: 6, expectedSalary: null, jobSearchMonths: null }; return [num("separation", "civilianExpenses", "Expected civilian expenses / month", d), num("separation", "reliableIncome", "Reliable post-service income / month", d), num("separation", "oneTimeCosts", "One-time costs (move, certifications)", d), num("separation", "coverageMonths", "Months of gap to cover", d, "months"), num("separation", "expectedSalary", "Expected salary (if any)", d)]; })()}
          </div>
          <p className="text-xs text-muted-foreground">Unawarded VA compensation should be left out of reliable income — it stays hypothetical.</p>
        </fieldset>
      )}
      {show("deployment") && (
        <fieldset className="space-y-3"><legend className="text-sm font-semibold text-olive-950">Deployment changes (monthly)</legend>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {(() => { const d = { tempPayChange: 0, taxSavings: 0, eliminated: 0, additional: 0 }; return [num("deployment", "tempPayChange", "Net temporary pay change", d), num("deployment", "taxSavings", "Tax savings not already counted", d), num("deployment", "eliminated", "Costs that stop while away", d), num("deployment", "additional", "Extra household costs", d)]; })()}
          </div>
        </fieldset>
      )}
      {show("pcs") && (
        <fieldset className="space-y-3"><legend className="text-sm font-semibold text-olive-950">PCS move</legend>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {(() => { const d = { movingExpenses: 0, reimbursements: 0, tempIncomeLoss: 0, costsBeforeReimbursement: 0, advances: 0, housingChange: 0 }; return [num("pcs", "movingExpenses", "Total moving expenses", d), num("pcs", "reimbursements", "Confirmed reimbursements / allowances", d), num("pcs", "costsBeforeReimbursement", "Costs due before reimbursement", d), num("pcs", "advances", "Confirmed advances", d), num("pcs", "tempIncomeLoss", "Temporary income loss (e.g. spouse)", d), num("pcs", "housingChange", "New housing cost change / month", d)]; })()}
          </div>
        </fieldset>
      )}
      {show("guard_reserve") && (
        <fieldset className="space-y-3"><legend className="text-sm font-semibold text-olive-950">Guard / Reserve</legend>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {(() => { const d = { annualReserveNet: 0, continuingCivilian: 0, activationNet: 0, differentialPay: 0, activatedExpenses: 0, months: 6, oneTime: 0 }; return [num("guard", "annualReserveNet", "Drill/AT net pay per year", d), num("guard", "activationNet", "Activation net pay / month", d), num("guard", "continuingCivilian", "Civilian pay that continues / month", d), num("guard", "differentialPay", "Employer differential pay / month", d), num("guard", "activatedExpenses", "Household costs while activated / month", d), num("guard", "months", "Activation length", d, "months"), num("guard", "oneTime", "One-time costs", d)]; })()}
          </div>
        </fieldset>
      )}
      {show("spouse") && (
        <fieldset className="space-y-3"><legend className="text-sm font-semibold text-olive-950">Spouse employment</legend>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {(() => { const d = { unemploymentMonths: 3, childcare: 0, workCosts: 0, licensing: 0, certifications: 0, jobSearch: 0 }; return [num("spouse", "unemploymentMonths", "Expected months between jobs", d, "months"), num("spouse", "childcare", "Childcare if working / month", d), num("spouse", "workCosts", "Other work costs / month", d), num("spouse", "licensing", "Licensing transfer costs", d), num("spouse", "certifications", "Certifications", d), num("spouse", "jobSearch", "Job-search costs", d)]; })()}
          </div>
        </fieldset>
      )}
      {show("business_startup") && (
        <fieldset className="space-y-3"><legend className="text-sm font-semibold text-olive-950">Business startup</legend>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {(() => { const d = { oneTime: 0, personalRunway: 6, businessExpenses: 0, conservativeRevenue: 0, businessRunway: 6 }; return [num("business", "oneTime", "One-time startup costs", d), num("business", "personalRunway", "Personal runway", d, "months"), num("business", "businessExpenses", "Business expenses / month", d), num("business", "conservativeRevenue", "Conservative revenue / month", d), num("business", "businessRunway", "Business runway", d, "months")]; })()}
          </div>
        </fieldset>
      )}
    </div>
  );
}
