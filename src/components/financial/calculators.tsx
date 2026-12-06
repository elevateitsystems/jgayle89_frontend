"use client";

/**
 * Hypothetical planning calculators (spec §4 "Calculators"). They run in the browser, never save anything and are
 * labelled “Hypothetical projection”. Starting values come from the member's live profile or latest published
 * snapshot when available, so members can explore without re-entering numbers.
 */
import { useMemo, useState } from "react";
import { AlertTriangle } from "lucide-react";
import { NativeSelect } from "@/components/ui/native-select";
import { Label } from "@/components/ui/label";
import { Panel } from "@/components/dashboard/panel";
import {
  DEFAULT_ASSUMPTIONS, EMERGENCY_MONTH_OPTIONS, WITHDRAWAL_OPTIONS, coreOutputs, emergencyFund, goalPlan, housingAffordability, refinance,
  rentVsBuy, retirementPlan, simulatePayoff, stressTest, termComparison, vehicleAffordability, type PayoffDebt, type PayoffStrategy,
} from "@/features/financial/engine";
import { NumField, RateField, SourceTag, Stat, money, monthsText, pctText } from "./format";
import type { FinancialData, PlanningAssumptions } from "@/types";

const n0 = (v: number | null | undefined) => (typeof v === "number" && Number.isFinite(v) ? v : 0);

function Shell({ title, description, children }: { title: string; description: string; children: React.ReactNode }) {
  return (
    <Panel title={title} subtitle={description} action={<SourceTag kind="hypothetical" />}>
      <div className="space-y-5">{children}</div>
    </Panel>
  );
}
function Grid({ children }: { children: React.ReactNode }) {
  return <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{children}</div>;
}
function Results({ children }: { children: React.ReactNode }) {
  return <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{children}</dl>;
}
function Warn({ children }: { children: React.ReactNode }) {
  return <p className="flex items-start gap-2 rounded-md bg-amber-50 p-3 text-sm text-amber-900"><AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />{children}</p>;
}

/** Shared starting point derived from the member's numbers. */
export function useBaseline(data: FinancialData | undefined) {
  return useMemo(() => {
    const core = data ? coreOutputs(data) : null;
    return {
      N: core?.N ?? null,
      G: core?.G ?? null,
      essential: core?.essentialObligations ?? null,
      emergency: core?.emergencySavings ?? 0,
      liquid: core?.liquidAssets ?? 0,
      S: core?.S ?? 0, I: core?.I ?? 0, X: core?.X ?? 0,
      E: core?.E ?? 0,
      debtPayments: core?.debtPaymentsUsed ?? 0,
      debts: data?.debts ?? [],
      age: data?.identity.age ?? null,
      retirement: data?.retirement,
      retirementBalance: (data?.assets ?? []).filter((a) => a.type === "retirement").reduce((n, a) => n + n0(a.balance), 0) + n0(data?.military?.tspTraditional) + n0(data?.military?.tspRoth),
      retirementMonthly: n0(data?.contributions.payrollRetirement) + n0(data?.contributions.employerMatch),
    };
  }, [data]);
}
type Baseline = ReturnType<typeof useBaseline>;

/* ───────── Emergency fund (free) ───────── */
export function EmergencyCalc({ base, a = DEFAULT_ASSUMPTIONS }: { base: Baseline; a?: PlanningAssumptions }) {
  const [v, setV] = useState({ essential: base.essential, saved: base.emergency as number | null, months: a.emergencyMonths, contribution: base.S || null as number | null, deadline: null as number | null });
  const r = emergencyFund({ essentialObligations: v.essential, saved: n0(v.saved), coverageMonths: v.months, monthlyContribution: v.contribution, monthsUntilTarget: v.deadline });
  return (
    <Shell title="Emergency fund" description="How many months your savings cover, and how long until you reach your target.">
      <Grid>
        <NumField id="ef-e" label="Essential monthly obligations" value={v.essential} onChange={(x) => setV({ ...v, essential: x })} suffix="USD" hint="Essential expenses + required debt payments." />
        <NumField id="ef-s" label="Emergency savings" value={v.saved} onChange={(x) => setV({ ...v, saved: x })} suffix="USD" />
        <div className="space-y-1.5"><Label htmlFor="ef-m" className="text-sm font-medium text-olive-950">Coverage target</Label><NativeSelect id="ef-m" value={v.months} onChange={(e) => setV({ ...v, months: Number(e.target.value) })}>{EMERGENCY_MONTH_OPTIONS.map((m) => <option key={m} value={m}>{m} month{m > 1 ? "s" : ""}</option>)}</NativeSelect></div>
        <NumField id="ef-c" label="Monthly contribution" value={v.contribution} onChange={(x) => setV({ ...v, contribution: x })} suffix="USD" />
        <NumField id="ef-d" label="Months until you want it (optional)" value={v.deadline} onChange={(x) => setV({ ...v, deadline: x })} />
      </Grid>
      {!r ? <p className="text-sm text-muted-foreground">Enter your essential monthly obligations to calculate coverage.</p> : (
        <Results>
          <Stat label="Months covered now" value={monthsText(r.coverage)} />
          <Stat label="Target" value={money(r.target)} hint={`${v.months} months`} />
          <Stat label="Still needed" value={money(r.remaining)} tone={r.met ? "good" : undefined} />
          <Stat label={v.deadline ? "Monthly needed for deadline" : "Months to reach target"} value={r.met ? "Reached" : v.deadline ? money(r.requiredMonthly) : r.unfunded ? "No contribution set" : `${r.monthsToGoal} months`} />
        </Results>
      )}
    </Shell>
  );
}

/* ───────── Debt payoff ───────── */
export function DebtPayoffCalc({ base }: { base: Baseline }) {
  const [debts, setDebts] = useState<PayoffDebt[]>(() =>
    base.debts.length
      ? base.debts.filter((d) => n0(d.balance) > 0).map((d) => ({ id: d.id, name: d.nickname || d.type, balance: n0(d.balance), apr: n0(d.apr), payment: n0(d.actualPayment ?? d.minPayment) }))
      : [{ id: "d1", name: "Credit card", balance: 4500, apr: 0.2299, payment: 135 }, { id: "d2", name: "Auto loan", balance: 14200, apr: 0.069, payment: 410 }],
  );
  const [extra, setExtra] = useState<number | null>(150);
  const [strategy, setStrategy] = useState<PayoffStrategy>("avalanche");
  const results = useMemo(() => (["current", "snowball", "avalanche"] as PayoffStrategy[]).map((s) => simulatePayoff(debts, s, n0(extra))), [debts, extra]);
  const chosen = results.find((r) => r.strategy === strategy)!;
  const base0 = results[0];
  const set = (id: string, patch: Partial<PayoffDebt>) => setDebts(debts.map((d) => (d.id === id ? { ...d, ...patch } : d)));
  return (
    <Shell title="Debt payoff planner" description="Compare paying minimums with the snowball (smallest balance first) and avalanche (highest rate first) methods.">
      <div className="space-y-3">
        {debts.map((d) => (
          <fieldset key={d.id} className="grid gap-3 rounded-lg border bg-white p-3 sm:grid-cols-4">
            <legend className="sr-only">{d.name}</legend>
            <div className="space-y-1.5"><Label htmlFor={`dp-${d.id}-n`} className="text-sm font-medium text-olive-950">Debt</Label><input id={`dp-${d.id}-n`} className="h-10 w-full rounded-md border border-input px-3 text-sm" value={d.name} onChange={(e) => set(d.id, { name: e.target.value })} /></div>
            <NumField id={`dp-${d.id}-b`} label="Balance" value={d.balance} onChange={(x) => set(d.id, { balance: n0(x) })} suffix="USD" />
            <RateField id={`dp-${d.id}-r`} label="APR" value={d.apr} onChange={(x) => set(d.id, { apr: n0(x) })} />
            <NumField id={`dp-${d.id}-p`} label="Monthly payment" value={d.payment} onChange={(x) => set(d.id, { payment: n0(x) })} suffix="USD" />
          </fieldset>
        ))}
        <button type="button" className="text-sm font-medium text-olive-800 underline underline-offset-2" onClick={() => setDebts([...debts, { id: `d${Date.now()}`, name: "New debt", balance: 0, apr: 0, payment: 0 }])}>Add a debt</button>
      </div>
      <Grid>
        <NumField id="dp-x" label="Extra each month" value={extra} onChange={setExtra} suffix="USD" />
        <div className="space-y-1.5"><Label htmlFor="dp-s" className="text-sm font-medium text-olive-950">Show order for</Label><NativeSelect id="dp-s" value={strategy} onChange={(e) => setStrategy(e.target.value as PayoffStrategy)}><option value="avalanche">Avalanche</option><option value="snowball">Snowball</option><option value="current">Minimums only</option></NativeSelect></div>
      </Grid>
      {chosen.nonAmortizing.length > 0 && <Warn>Payment doesn’t cover the monthly interest on: {chosen.nonAmortizing.join(", ")}. That balance won’t go down without a larger payment.</Warn>}
      <div className="overflow-x-auto">
        <table className="w-full min-w-[480px] text-sm">
          <thead><tr className="border-b text-left text-xs text-muted-foreground"><th className="py-2 font-medium">Method</th><th className="py-2 text-right font-medium">Debt-free in</th><th className="py-2 text-right font-medium">Total interest</th><th className="py-2 text-right font-medium">Interest saved</th></tr></thead>
          <tbody>
            {results.map((r) => (
              <tr key={r.strategy} className="border-b last:border-0">
                <td className="py-2 font-medium capitalize">{r.strategy === "current" ? "Minimums only" : r.strategy}</td>
                <td className="py-2 text-right tabular-nums">{r.months === null ? "Over 50 years" : `${r.months} months`}</td>
                <td className="py-2 text-right tabular-nums">{money(r.totalInterest)}</td>
                <td className="py-2 text-right tabular-nums">{r.strategy === "current" ? "—" : money(base0.totalInterest - r.totalInterest)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ol className="space-y-1 text-sm">
        {[...debts].sort((a, b) => (chosen.payoffMonth[a.id] ?? 1e9) - (chosen.payoffMonth[b.id] ?? 1e9)).map((d) => (
          <li key={d.id} className="flex justify-between gap-2 border-b py-1.5 last:border-0"><span>{d.name}</span><span className="tabular-nums text-muted-foreground">{chosen.payoffMonth[d.id] === null ? "Not paid off" : `Paid off in month ${chosen.payoffMonth[d.id]}`}</span></li>
        ))}
      </ol>
    </Shell>
  );
}

/* ───────── Housing affordability ───────── */
export function HousingCalc({ base, a = DEFAULT_ASSUMPTIONS }: { base: Baseline; a?: PlanningAssumptions }) {
  const housingNow = 0; // replacing existing housing: the new payment replaces it
  const [v, setV] = useState({ N: base.N, G: base.G, nonHousing: base.N !== null ? Math.max(0, base.E + base.debtPayments - housingNow) : null as number | null, down: 20000 as number | null, rate: a.mortgageRate, years: a.mortgageTermYears, fixed: 450 as number | null, tax: 0.011, fee: 0 });
  const common = { N: v.N, G: v.G, otherDebt: base.debtPayments, nonHousingSpending: n0(v.nonHousing), S: base.S, I: base.I, X: base.X, buffer: n0(v.N) * a.bufferRate, rate: v.rate, termYears: v.years, downPayment: n0(v.down), fixedCosts: n0(v.fixed), taxRate: v.tax, financedFixedFees: 0, fundingFeeRate: v.fee };
  const comfortable = housingAffordability({ ...common, netRatio: a.housingNetComfortable, grossRatio: a.housingGrossComfortable });
  const maximum = housingAffordability({ ...common, netRatio: a.housingNetMaximum, grossRatio: a.housingGrossMaximum });
  return (
    <Shell title="Home affordability" description="A comfortable and a maximum price range, limited by take-home pay, gross-income ratios and your actual cash flow.">
      <Grid>
        <NumField id="ha-n" label="Monthly take-home pay" value={v.N} onChange={(x) => setV({ ...v, N: x })} suffix="USD" />
        <NumField id="ha-g" label="Monthly gross income" value={v.G} onChange={(x) => setV({ ...v, G: x })} suffix="USD" hint="Leave empty if unknown." />
        <NumField id="ha-o" label="Non-housing spending + debt / month" value={v.nonHousing} onChange={(x) => setV({ ...v, nonHousing: x })} suffix="USD" hint="Exclude your current rent or mortgage." />
        <NumField id="ha-d" label="Down payment" value={v.down} onChange={(x) => setV({ ...v, down: x })} suffix="USD" />
        <RateField id="ha-r" label="Interest rate" value={v.rate} onChange={(x) => setV({ ...v, rate: n0(x) })} />
        <NumField id="ha-y" label="Term (years)" value={v.years} onChange={(x) => setV({ ...v, years: n0(x) || 30 })} />
        <NumField id="ha-f" label="Insurance, HOA, utilities, upkeep / month" value={v.fixed} onChange={(x) => setV({ ...v, fixed: x })} suffix="USD" />
        <RateField id="ha-t" label="Property tax (yearly % of price)" value={v.tax} onChange={(x) => setV({ ...v, tax: n0(x) })} />
        <RateField id="ha-ff" label="Financed funding fee" value={v.fee} onChange={(x) => setV({ ...v, fee: n0(x) })} hint="Use 0% only if your exemption is verified." />
      </Grid>
      {!comfortable || !maximum ? <p className="text-sm text-muted-foreground">Enter your take-home pay to estimate a price range.</p> : (
        <>
          {comfortable.ratioCheck === "gross_unavailable" && <p className="text-xs text-muted-foreground">Gross income not provided: the gross-income ratio check is unavailable.</p>}
          <div className="grid gap-3 lg:grid-cols-2">
            {[["Comfortable", comfortable], ["Maximum", maximum]].map(([label, r]) => {
              const h = r as typeof comfortable;
              return (
                <div key={label as string} className="rounded-lg border bg-sand-50 p-4">
                  <p className="text-sm font-semibold text-olive-950">{label as string}</p>
                  {!h.feasible ? <p className="mt-2 text-sm text-red-700">Your budget doesn’t cover fixed housing costs at this level.</p> : (
                    <dl className="mt-2 grid grid-cols-2 gap-2 text-sm">
                      <dt className="text-muted-foreground">Home price</dt><dd className="text-right font-semibold tabular-nums">{money(h.price)}</dd>
                      <dt className="text-muted-foreground">All-in monthly</dt><dd className="text-right tabular-nums">{money(h.allIn)}</dd>
                      <dt className="text-muted-foreground">Loan payment</dt><dd className="text-right tabular-nums">{money(h.loanPayment)}</dd>
                      <dt className="text-muted-foreground">Property tax</dt><dd className="text-right tabular-nums">{money(h.monthlyTax)}</dd>
                      <dt className="text-muted-foreground">Loan amount</dt><dd className="text-right tabular-nums">{money(h.loanAmount)}</dd>
                    </dl>
                  )}
                </div>
              );
            })}
          </div>
          <p className="text-xs text-muted-foreground">Housing budget is the lowest of: take-home × ratio ({money(comfortable.A)} / {money(maximum.A)}), gross × ratio − other debt ({money(comfortable.B1)} / {money(maximum.B1)}) and actual cash flow ({money(comfortable.C)}). Planning ratios are not lender underwriting standards.</p>
        </>
      )}
    </Shell>
  );
}

/* ───────── Vehicle ───────── */
export function VehicleCalc({ base, a = DEFAULT_ASSUMPTIONS }: { base: Baseline; a?: PlanningAssumptions }) {
  const [v, setV] = useState({ N: base.N, other: base.N !== null ? base.E + base.debtPayments : null as number | null, remaining: 0 as number | null, own: 300 as number | null, down: 3000 as number | null, tradeValue: 0 as number | null, tradePayoff: 0 as number | null, rate: a.vehicleRate, term: a.vehicleTermMonths, salesTax: 0.06 });
  const N = n0(v.N);
  const r = vehicleAffordability({ N, transportationRatio: a.transportationRatio, remainingTransport: n0(v.remaining), otherSpending: n0(v.other), S: base.S, I: base.I, X: base.X, buffer: N * a.bufferRate, rate: v.rate, termMonths: v.term, ownershipCosts: n0(v.own), downPayment: n0(v.down), tradeValue: n0(v.tradeValue), tradePayoff: n0(v.tradePayoff), financedFees: 0, salesTaxRate: v.salesTax });
  const terms = termComparison(r.loan, v.rate);
  return (
    <Shell title="Vehicle affordability" description="What you can spend on a vehicle in total — payment plus insurance, fuel and upkeep.">
      <Grid>
        <NumField id="va-n" label="Monthly take-home pay" value={v.N} onChange={(x) => setV({ ...v, N: x })} suffix="USD" />
        <NumField id="va-o" label="Other spending + debt / month" value={v.other} onChange={(x) => setV({ ...v, other: x })} suffix="USD" hint="Exclude the vehicle you're replacing." />
        <NumField id="va-rt" label="Other vehicles' costs / month" value={v.remaining} onChange={(x) => setV({ ...v, remaining: x })} suffix="USD" />
        <NumField id="va-own" label="New vehicle insurance, fuel, upkeep" value={v.own} onChange={(x) => setV({ ...v, own: x })} suffix="USD" />
        <NumField id="va-d" label="Down payment" value={v.down} onChange={(x) => setV({ ...v, down: x })} suffix="USD" />
        <NumField id="va-tv" label="Trade-in value" value={v.tradeValue} onChange={(x) => setV({ ...v, tradeValue: x })} suffix="USD" />
        <NumField id="va-tp" label="Trade-in payoff" value={v.tradePayoff} onChange={(x) => setV({ ...v, tradePayoff: x })} suffix="USD" />
        <RateField id="va-r" label="Interest rate" value={v.rate} onChange={(x) => setV({ ...v, rate: n0(x) })} />
        <NumField id="va-t" label="Term (months)" value={v.term} onChange={(x) => setV({ ...v, term: n0(x) || 60 })} />
        <RateField id="va-st" label="Sales tax" value={v.salesTax} onChange={(x) => setV({ ...v, salesTax: n0(x) })} />
      </Grid>
      <Results>
        <Stat label="Total vehicle budget / month" value={money(r.totalCost)} />
        <Stat label="Loan payment" value={money(r.payment)} />
        <Stat label="Vehicle price" value={money(r.price)} />
        <Stat label="Total interest" value={money(r.totalInterest)} />
      </Results>
      {r.flags.negativeEquity && <Warn>Your trade-in is worth less than you owe ({money(r.tradeEquity)}). That difference adds to the new loan.</Warn>}
      {r.flags.ownershipExceedsBudget && <Warn>Ownership costs alone use up the transportation budget — there’s no room for a payment.</Warn>}
      {r.flags.longTerm && <Warn>Terms over 60 months keep you owing more than the vehicle is worth for longer.</Warn>}
      <div className="overflow-x-auto">
        <table className="w-full min-w-[420px] text-sm">
          <caption className="mb-2 text-left text-xs text-muted-foreground">Same loan amount over different terms</caption>
          <thead><tr className="border-b text-left text-xs text-muted-foreground"><th className="py-2 font-medium">Term</th><th className="py-2 text-right font-medium">Payment</th><th className="py-2 text-right font-medium">Total interest</th></tr></thead>
          <tbody>{terms.map((t) => <tr key={t.months} className="border-b last:border-0"><td className="py-1.5">{t.months} months{t.risk && <span className="ml-2 text-xs text-amber-800">long term</span>}</td><td className="py-1.5 text-right tabular-nums">{money(t.payment)}</td><td className="py-1.5 text-right tabular-nums">{money(t.interest)}</td></tr>)}</tbody>
        </table>
      </div>
    </Shell>
  );
}

/* ───────── Retirement ───────── */
export function RetirementCalc({ base, a = DEFAULT_ASSUMPTIONS }: { base: Baseline; a?: PlanningAssumptions }) {
  const [v, setV] = useState({
    age: base.age, retireAge: base.retirement?.desiredAge ?? 62 as number | null, income: base.retirement?.desiredMonthlyIncome ?? 5000 as number | null, other: 0 as number | null,
    basis: base.retirement?.basis ?? "before_tax", balance: base.retirementBalance as number | null, monthly: base.retirementMonthly as number | null, withdrawal: a.withdrawalRate, tax: 0.12,
  });
  const plans = a.growthRates.map((g) => ({ g, r: retirementPlan({ currentAge: v.age, retirementAge: v.retireAge, desiredMonthly: v.income, otherIncome: n0(v.other), basis: v.basis, withdrawalTaxRate: v.tax, withdrawalRate: v.withdrawal, inflation: a.inflation, currentBalance: n0(v.balance), monthlyContribution: n0(v.monthly), growth: g }) }));
  return (
    <Shell title="Retirement planner" description="The portfolio you'd need, what your savings may grow to, and the monthly contribution that closes the gap — at three growth rates.">
      <Grid>
        <NumField id="rp-a" label="Current age" value={v.age} onChange={(x) => setV({ ...v, age: x })} />
        <NumField id="rp-ra" label="Retirement age" value={v.retireAge} onChange={(x) => setV({ ...v, retireAge: x })} />
        <NumField id="rp-i" label="Desired monthly income (today's $)" value={v.income} onChange={(x) => setV({ ...v, income: x })} suffix="USD" />
        <NumField id="rp-o" label="Pension / Social Security / VA (monthly)" value={v.other} onChange={(x) => setV({ ...v, other: x })} suffix="USD" />
        <div className="space-y-1.5"><Label htmlFor="rp-b" className="text-sm font-medium text-olive-950">Income is</Label><NativeSelect id="rp-b" value={v.basis} onChange={(e) => setV({ ...v, basis: e.target.value as "before_tax" | "after_tax" })}><option value="before_tax">Before tax</option><option value="after_tax">After tax</option></NativeSelect></div>
        <NumField id="rp-bal" label="Retirement savings now" value={v.balance} onChange={(x) => setV({ ...v, balance: x })} suffix="USD" />
        <NumField id="rp-m" label="Monthly contributions (incl. employer)" value={v.monthly} onChange={(x) => setV({ ...v, monthly: x })} suffix="USD" />
        <div className="space-y-1.5"><Label htmlFor="rp-w" className="text-sm font-medium text-olive-950">Withdrawal rate</Label><NativeSelect id="rp-w" value={v.withdrawal} onChange={(e) => setV({ ...v, withdrawal: Number(e.target.value) })}>{WITHDRAWAL_OPTIONS.map((w) => <option key={w} value={w}>{(w * 100).toFixed(1)}%</option>)}</NativeSelect></div>
        {v.basis === "after_tax" && <RateField id="rp-t" label="Tax rate on withdrawals" value={v.tax} onChange={(x) => setV({ ...v, tax: n0(x) })} />}
      </Grid>
      {!plans[0].r ? <p className="text-sm text-muted-foreground">Enter your age, retirement age and desired income.</p> : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[560px] text-sm">
            <thead><tr className="border-b text-left text-xs text-muted-foreground"><th className="py-2 font-medium">Growth</th><th className="py-2 text-right font-medium">Portfolio needed (future $)</th><th className="py-2 text-right font-medium">Projected savings</th><th className="py-2 text-right font-medium">Funded</th><th className="py-2 text-right font-medium">Monthly needed</th></tr></thead>
            <tbody>{plans.map(({ g, r }) => r && (
              <tr key={g} className="border-b last:border-0">
                <td className="py-2">{(g * 100).toFixed(0)}% a year</td>
                <td className="py-2 text-right tabular-nums">{money(r.portfolioFuture)}</td>
                <td className="py-2 text-right tabular-nums">{money(r.projected)}</td>
                <td className="py-2 text-right tabular-nums">{pctText(r.projectedFunding, 0)}</td>
                <td className="py-2 text-right tabular-nums">{r.requiredMonthly === null ? "N/A" : money(r.requiredMonthly)}</td>
              </tr>
            ))}</tbody>
          </table>
          <p className="mt-2 text-xs text-muted-foreground">In today’s dollars you’d need about {money(plans[0].r.portfolioToday)} ({(v.withdrawal * 100).toFixed(1)}% withdrawal, {(a.inflation * 100).toFixed(1)}% inflation). Growth rates are hypothetical, not predictions.</p>
        </div>
      )}
    </Shell>
  );
}

/* ───────── Rent vs buy ───────── */
export function RentVsBuyCalc({ a = DEFAULT_ASSUMPTIONS }: { a?: PlanningAssumptions }) {
  const [v, setV] = useState({ years: 7, rent: 1800, rentGrowth: 0.03, insurance: 180, price: 340000, down: 34000, closing: 9000, rate: a.mortgageRate, term: a.mortgageTermYears, ownership: 8400, appreciation: 0.03, selling: 0.06 });
  const r = rentVsBuy({ years: v.years, startingAnnualRent: v.rent * 12, rentGrowth: v.rentGrowth, rentersInsurance: v.insurance, price: v.price, downPayment: v.down, closingCosts: v.closing, rate: v.rate, termYears: v.term, annualOwnershipCosts: v.ownership, appreciation: v.appreciation, sellingCostRate: v.selling });
  const n = (k: keyof typeof v) => (x: number | null) => setV({ ...v, [k]: n0(x) });
  return (
    <Shell title="Rent vs. buy" description="Total cost of renting against the net cost of owning and selling after the same number of years.">
      <Grid>
        <NumField id="rb-y" label="Years you'd stay" value={v.years} onChange={n("years")} />
        <NumField id="rb-r" label="Monthly rent" value={v.rent} onChange={n("rent")} suffix="USD" />
        <RateField id="rb-rg" label="Rent increase / year" value={v.rentGrowth} onChange={n("rentGrowth")} />
        <NumField id="rb-in" label="Renter's insurance / year" value={v.insurance} onChange={n("insurance")} suffix="USD" />
        <NumField id="rb-p" label="Home price" value={v.price} onChange={n("price")} suffix="USD" />
        <NumField id="rb-d" label="Down payment" value={v.down} onChange={n("down")} suffix="USD" />
        <NumField id="rb-c" label="Closing costs" value={v.closing} onChange={n("closing")} suffix="USD" />
        <RateField id="rb-rate" label="Mortgage rate" value={v.rate} onChange={n("rate")} />
        <NumField id="rb-o" label="Tax, insurance, upkeep / year" value={v.ownership} onChange={n("ownership")} suffix="USD" />
        <RateField id="rb-a" label="Home value growth / year" value={v.appreciation} onChange={n("appreciation")} />
        <RateField id="rb-s" label="Selling costs" value={v.selling} onChange={n("selling")} />
      </Grid>
      <Results>
        <Stat label={`Renting for ${v.years} years`} value={money(r.rentTotal)} />
        <Stat label="Net cost of owning" value={money(r.netOwnership)} />
        <Stat label={r.difference >= 0 ? "Buying costs less by" : "Renting costs less by"} value={money(Math.abs(r.difference))} tone={r.difference >= 0 ? "good" : undefined} />
        <Stat label="Mortgage payment" value={money(r.payment)} hint={`Loan left after ${v.years} yrs: ${money(r.remainingLoan)}`} />
      </Results>
    </Shell>
  );
}

/* ───────── Refinance ───────── */
export function RefinanceCalc() {
  const [v, setV] = useState({ payment: 1650, remaining: 280000, principal: 245000, rate: 0.0575, term: 360, financed: 0, upfront: 5200 });
  const r = refinance({ existingPayment: v.payment, existingRemainingRepayment: v.remaining, newPrincipal: v.principal, newRate: v.rate, newTermMonths: v.term, financedFees: v.financed, upfrontFees: v.upfront });
  const n = (k: keyof typeof v) => (x: number | null) => setV({ ...v, [k]: n0(x) });
  return (
    <Shell title="Refinance check" description="Monthly savings, total cost and how long until fees pay for themselves.">
      <Grid>
        <NumField id="rf-p" label="Current monthly payment" value={v.payment} onChange={n("payment")} suffix="USD" />
        <NumField id="rf-r" label="Total left to repay on current loan" value={v.remaining} onChange={n("remaining")} suffix="USD" hint="Payment × months remaining." />
        <NumField id="rf-np" label="New loan principal" value={v.principal} onChange={n("principal")} suffix="USD" />
        <RateField id="rf-nr" label="New rate" value={v.rate} onChange={n("rate")} />
        <NumField id="rf-nt" label="New term (months)" value={v.term} onChange={n("term")} />
        <NumField id="rf-ff" label="Fees added to the loan" value={v.financed} onChange={n("financed")} suffix="USD" />
        <NumField id="rf-uf" label="Fees paid upfront" value={v.upfront} onChange={n("upfront")} suffix="USD" />
      </Grid>
      <Results>
        <Stat label="New payment" value={money(r.newPayment)} />
        <Stat label="Monthly savings" value={money(r.monthlySavings)} tone={r.monthlySavings > 0 ? "good" : "bad"} />
        <Stat label="Break-even" value={r.breakEvenMonths === null ? "Never (no monthly savings)" : monthsText(r.breakEvenMonths)} />
        <Stat label="Lifetime savings" value={money(r.totalSavings)} tone={r.totalSavings >= 0 ? "good" : "bad"} hint="A longer term can lower the payment but raise the total." />
      </Results>
    </Shell>
  );
}

/* ───────── Stress test ───────── */
export function StressCalc({ base }: { base: Baseline }) {
  const [v, setV] = useState({ income: base.N, unaffected: 0 as number | null, loss: 1, essential: base.essential, increase: 0 as number | null, oneTime: 0 as number | null, savings: base.liquid as number | null, months: 6 });
  const r = stressTest({ selectedIncome: n0(v.income), unaffectedIncome: n0(v.unaffected), lossRate: v.loss, essentialObligations: n0(v.essential), expenseIncrease: n0(v.increase), oneTimeCosts: n0(v.oneTime), accessibleSavings: n0(v.savings), desiredMonths: v.months });
  return (
    <Shell title="Stress test" description="What happens to your budget if an income stops or shrinks.">
      <Grid>
        <NumField id="st-i" label="Income that could be affected" value={v.income} onChange={(x) => setV({ ...v, income: x })} suffix="USD" />
        <div className="space-y-1.5"><Label htmlFor="st-l" className="text-sm font-medium text-olive-950">How much is lost</Label><NativeSelect id="st-l" value={v.loss} onChange={(e) => setV({ ...v, loss: Number(e.target.value) })}>{[1, 0.5, 0.25, 0.1].map((l) => <option key={l} value={l}>{l * 100}%</option>)}</NativeSelect></div>
        <NumField id="st-u" label="Income that continues" value={v.unaffected} onChange={(x) => setV({ ...v, unaffected: x })} suffix="USD" />
        <NumField id="st-e" label="Essential obligations / month" value={v.essential} onChange={(x) => setV({ ...v, essential: x })} suffix="USD" />
        <NumField id="st-x" label="Extra costs / month (e.g. insurance)" value={v.increase} onChange={(x) => setV({ ...v, increase: x })} suffix="USD" />
        <NumField id="st-o" label="One-time costs" value={v.oneTime} onChange={(x) => setV({ ...v, oneTime: x })} suffix="USD" />
        <NumField id="st-s" label="Savings you could use" value={v.savings} onChange={(x) => setV({ ...v, savings: x })} suffix="USD" />
        <NumField id="st-m" label="Months to be ready for" value={v.months} onChange={(x) => setV({ ...v, months: n0(x) })} />
      </Grid>
      <Results>
        <Stat label="Monthly gap" value={money(r.monthlyGap)} tone={r.covered ? "good" : "bad"} hint={r.covered ? "Income still covers essentials." : undefined} />
        <Stat label="Savings would last" value={r.runwayMonths === null ? "Not needed" : monthsText(r.runwayMonths)} />
        <Stat label="Extra reserve to cover the period" value={money(r.additionalReserve)} />
        <Stat label="Short for one-time costs" value={money(r.unfundedImmediate)} tone={r.unfundedImmediate > 0 ? "bad" : undefined} />
      </Results>
    </Shell>
  );
}

/* ───────── Single goal ───────── */
export function GoalCalc() {
  const [v, setV] = useState({ target: 10000 as number | null, saved: 2500 as number | null, months: 12 as number | null, contribution: 400 as number | null });
  const r = goalPlan({ target: n0(v.target), designated: n0(v.saved), monthsToGoal: v.months, contribution: v.contribution });
  return (
    <Shell title="Savings goal" description="Monthly amount for a deadline, or how long at your current pace.">
      <Grid>
        <NumField id="gc-t" label="Goal amount" value={v.target} onChange={(x) => setV({ ...v, target: x })} suffix="USD" />
        <NumField id="gc-s" label="Saved for it" value={v.saved} onChange={(x) => setV({ ...v, saved: x })} suffix="USD" />
        <NumField id="gc-m" label="Months until deadline" value={v.months} onChange={(x) => setV({ ...v, months: x })} />
        <NumField id="gc-c" label="Planned monthly contribution" value={v.contribution} onChange={(x) => setV({ ...v, contribution: x })} suffix="USD" />
      </Grid>
      <Results>
        <Stat label="Progress" value={pctText(r.progress, 0)} />
        <Stat label="Remaining" value={money(r.remaining)} />
        <Stat label="Monthly to hit deadline" value={money(r.monthlyTarget)} />
        <Stat label="At your pace" value={r.timeline === null ? "No contribution set" : `${r.timeline} months`} />
      </Results>
    </Shell>
  );
}

