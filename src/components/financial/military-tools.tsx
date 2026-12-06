"use client";

/**
 * Military Planning tab (spec Steps 8–11): TSP/BRS match, pension estimates, civilian salary target, separation
 * runway, deployment, PCS, Guard/Reserve activation, military spouse employment and SCRA. All hypothetical; inputs
 * pre-fill from the member's own figures. Pay tables, BAH and TSP limits are NOT built in — members enter their own
 * LES figures (see Reference data in admin settings).
 */
import { useState } from "react";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { Panel } from "@/components/dashboard/panel";
import { Checkbox } from "@/components/ui/checkbox";
import {
  DEFAULT_ASSUMPTIONS, deploymentPlan, grossSalaryFor, guardReserve, militaryPension, pcsPlan, reservePension, scraDifference, separationReadiness, spousePlanning, tspContribution,
} from "@/features/financial/engine";
import { NumField, RateField, SourceTag, Stat, money, monthsText, pctText } from "./format";
import type { FinancialData, PlanningAssumptions } from "@/types";

const n0 = (v: number | null | undefined) => (typeof v === "number" && Number.isFinite(v) ? v : 0);
const Grid = ({ children }: { children: React.ReactNode }) => <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{children}</div>;
const Results = ({ children }: { children: React.ReactNode }) => <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{children}</dl>;
function Tool({ title, sub, children }: { title: string; sub: string; children: React.ReactNode }) {
  return <Panel title={title} subtitle={sub} action={<SourceTag kind="hypothetical" />}><div className="space-y-5">{children}</div></Panel>;
}

export function MilitaryPlanning({ data, a = DEFAULT_ASSUMPTIONS }: { data: FinancialData | undefined; a?: PlanningAssumptions }) {
  const m = data?.military;
  const basic = n0(m?.les.basicPay);
  const [tsp, setTsp] = useState({ basic: basic || 4000, rate: m?.tspRate ?? 0.05, match: m?.matchEligible ?? true, auto: m?.retirementSystem !== "high3" });
  const t = tspContribution({ basicPay: tsp.basic, rate: tsp.rate, matchEligible: tsp.match, autoEligible: tsp.auto });

  const [pen, setPen] = useState({ high36: basic || 6000, years: Math.max(20, n0(m?.yearsOfService)), system: (m?.retirementSystem === "brs" ? "brs" : "high3") as "high3" | "brs", points: n0(m?.retirementPoints) || 2400 });
  const pension = militaryPension({ high36: pen.high36, years: pen.years, system: pen.system });
  const reserve = reservePension({ points: pen.points, retiredPayBase: pen.high36, system: pen.system });

  const [sal, setSal] = useState({ net: 5200, deductions: 450, tax: a.effectiveTaxRate });
  const gross = grossSalaryFor(sal.net, sal.deductions, sal.tax);

  const sep0 = data?.planning.separation;
  const [sep, setSep] = useState({ expenses: sep0?.civilianExpenses ?? 4500, income: sep0?.reliableIncome ?? 0, months: sep0?.coverageMonths ?? 6, oneTime: sep0?.oneTimeCosts ?? 3000, contingency: 1500, saved: 8000, toSep: 12 });
  const s = separationReadiness({ civilianExpenses: sep.expenses, reliableIncome: sep.income, coverageMonths: sep.months, oneTimeCosts: sep.oneTime, contingency: sep.contingency, designated: sep.saved, monthsToSeparation: sep.toSep });

  const dep0 = data?.planning.deployment;
  const [dep, setDep] = useState({ net: 4800, temp: dep0?.tempPayChange ?? 600, tax: dep0?.taxSavings ?? 250, expenses: 4100, eliminated: dep0?.eliminated ?? 350, additional: dep0?.additional ?? 200, months: n0(m?.deploymentMonths) || 7 });
  const d = deploymentPlan({ normalNet: dep.net, tempPayChange: dep.temp, taxSavings: dep.tax, normalExpenses: dep.expenses, eliminated: dep.eliminated, additional: dep.additional, months: dep.months });

  const pcs0 = data?.planning.pcs;
  const [pcs, setPcs] = useState({ moving: pcs0?.movingExpenses ?? 6500, reimb: pcs0?.reimbursements ?? 4200, loss: pcs0?.tempIncomeLoss ?? 0, contingency: 1000, saved: 1500, months: 4, before: pcs0?.costsBeforeReimbursement ?? 3500, advances: pcs0?.advances ?? 1000, housing: pcs0?.housingChange ?? 150 });
  const p = pcsPlan({ movingExpenses: pcs.moving, reimbursements: pcs.reimb, tempIncomeLoss: pcs.loss, contingency: pcs.contingency, designated: pcs.saved, monthsToMove: pcs.months, costsBeforeReimbursement: pcs.before, advances: pcs.advances, newSurplus: -pcs.housing, currentSurplus: 0 });

  const g0 = data?.planning.guard;
  const [gr, setGr] = useState({ reserve: g0?.annualReserveNet ?? 5400, civilian: 4600, other: 0, continuing: g0?.continuingCivilian ?? 0, activation: g0?.activationNet ?? 4300, diff: g0?.differentialPay ?? 300, expenses: g0?.activatedExpenses ?? 4400, months: g0?.months ?? 6, oneTime: g0?.oneTime ?? 800 });
  const gx = guardReserve({ annualReserveNet: gr.reserve, civilianNet: gr.civilian, otherNet: gr.other, continuingCivilian: gr.continuing, activationNet: gr.activation, differentialPay: gr.diff, activatedExpenses: gr.expenses, months: gr.months, oneTime: gr.oneTime });

  const sp0 = data?.planning.spouse;
  const [sp, setSp] = useState({ income: 4800, essential: 4200, months: sp0?.unemploymentMonths ?? 4, add: 2600, childcare: sp0?.childcare ?? 900, transport: 150, work: sp0?.workCosts ?? 100, surplus: 200, licensing: sp0?.licensing ?? 400, certs: sp0?.certifications ?? 0, search: sp0?.jobSearch ?? 150 });
  const spx = spousePlanning({ remainingReliableIncome: sp.income, essentialObligations: sp.essential, unemploymentMonths: sp.months, additionalNet: sp.add, childcare: sp.childcare, transport: sp.transport, otherWorkCosts: sp.work, desiredSurplus: sp.surplus, licensing: sp.licensing, certifications: sp.certs, jobSearch: sp.search });

  const preService = (data?.debts ?? []).filter((x) => x.preService && n0(x.apr) > 0.06);
  const [scra, setScra] = useState({ balance: preService[0]?.balance ?? 6000, apr: preService[0]?.apr ?? 0.21 });

  const num = <T extends Record<string, number | boolean | string>>(state: T, set: (v: T) => void, k: keyof T) => (x: number | null) => set({ ...state, [k]: n0(x) });

  return (
    <div className="space-y-6">
      <p className="rounded-md bg-sand-50 p-3 text-sm text-muted-foreground">Enter figures from your own LES. Pay tables, BAH rates and TSP limits change every year and are not built in — check <span className="font-medium">militarypay.defense.gov</span>, <span className="font-medium">tsp.gov</span> and <span className="font-medium">dfas.mil</span>. Never enter deployment locations or dates of movement.</p>

      <Tool title="TSP and BRS matching" sub="Your contribution, the government match and any match you're leaving on the table.">
        <Grid>
          <NumField id="mp-bp" label="Monthly basic pay" value={tsp.basic} onChange={num(tsp, setTsp, "basic")} suffix="USD" />
          <RateField id="mp-tr" label="Your contribution rate" value={tsp.rate} onChange={num(tsp, setTsp, "rate")} />
          <label className="flex min-h-10 items-center gap-2 self-end text-sm"><Checkbox checked={tsp.match} onCheckedChange={(v) => setTsp({ ...tsp, match: !!v })} />Eligible for BRS matching</label>
          <label className="flex min-h-10 items-center gap-2 self-end text-sm"><Checkbox checked={tsp.auto} onCheckedChange={(v) => setTsp({ ...tsp, auto: !!v })} />Receives 1% automatic</label>
        </Grid>
        <Results>
          <Stat label="You contribute" value={money(t.personal)} />
          <Stat label="Government match" value={money(t.match)} hint={`${pctText(t.matchRate * 100, 1)} of basic pay`} />
          <Stat label="Total into TSP / month" value={money(t.total)} />
          <Stat label="Match left unclaimed" value={money(t.unusedMatch)} tone={t.unusedMatch > 0 ? "bad" : "good"} hint={t.unusedMatch > 0 ? "Contribute at least 5% to get the full match." : undefined} />
        </Results>
      </Tool>

      <Tool title="Military pension estimate" sub="Monthly retired pay before tax, using your High-36 average basic pay.">
        <Grid>
          <NumField id="mp-h" label="High-36 average basic pay" value={pen.high36} onChange={num(pen, setPen, "high36")} suffix="USD" />
          <NumField id="mp-y" label="Years of service at retirement" value={pen.years} onChange={num(pen, setPen, "years")} />
          <div className="space-y-1.5"><Label htmlFor="mp-sys" className="text-sm font-medium text-olive-950">Retirement system</Label><NativeSelect id="mp-sys" value={pen.system} onChange={(e) => setPen({ ...pen, system: e.target.value as "high3" | "brs" })}><option value="high3">Legacy High-3 (2.5%)</option><option value="brs">Blended Retirement (2.0%)</option></NativeSelect></div>
          <NumField id="mp-pts" label="Guard/Reserve points" value={pen.points} onChange={num(pen, setPen, "points")} />
        </Grid>
        <Results>
          <Stat label="Active-duty pension / month" value={money(pension)} hint={`${pen.years} yrs × ${pen.system === "brs" ? "2.0" : "2.5"}%`} />
          <Stat label="Guard/Reserve equivalent years" value={reserve.equivalentYears.toFixed(2)} hint="Points ÷ 360" />
          <Stat label="Reserve pension / month (at 60)" value={money(reserve.monthly)} />
        </Results>
      </Tool>

      <Tool title="Civilian salary target" sub="Gross salary needed to match the take-home pay your budget needs.">
        <Grid>
          <NumField id="mp-sn" label="Take-home needed / month" value={sal.net} onChange={num(sal, setSal, "net")} suffix="USD" hint="Include the value of BAH/BAS you'd lose." />
          <NumField id="mp-sd" label="Benefits & retirement deductions / month" value={sal.deductions} onChange={num(sal, setSal, "deductions")} suffix="USD" />
          <RateField id="mp-st" label="Effective tax rate" value={sal.tax} onChange={num(sal, setSal, "tax")} />
        </Grid>
        <Results><Stat label="Gross salary needed / year" value={money(gross)} /><Stat label="Per month" value={money(gross / 12)} /></Results>
      </Tool>

      <Tool title="Separation runway" sub="Money to set aside before you leave service.">
        <Grid>
          <NumField id="mp-se" label="Civilian expenses / month" value={sep.expenses} onChange={num(sep, setSep, "expenses")} suffix="USD" />
          <NumField id="mp-si" label="Reliable income after separation" value={sep.income} onChange={num(sep, setSep, "income")} suffix="USD" hint="Leave out unawarded VA compensation." />
          <NumField id="mp-sm" label="Months to cover" value={sep.months} onChange={num(sep, setSep, "months")} />
          <NumField id="mp-so" label="One-time costs" value={sep.oneTime} onChange={num(sep, setSep, "oneTime")} suffix="USD" />
          <NumField id="mp-sc" label="Contingency" value={sep.contingency} onChange={num(sep, setSep, "contingency")} suffix="USD" />
          <NumField id="mp-ss" label="Saved for separation" value={sep.saved} onChange={num(sep, setSep, "saved")} suffix="USD" />
          <NumField id="mp-sts" label="Months until separation" value={sep.toSep} onChange={num(sep, setSep, "toSep")} />
        </Grid>
        <Results>
          <Stat label="Monthly shortfall" value={money(s.shortfall)} />
          <Stat label="Separation fund target" value={money(s.target)} />
          <Stat label="Still to save" value={money(s.remaining)} />
          <Stat label="Save per month" value={money(s.monthlyTarget)} hint={s.runwayMonths !== null ? `Current savings last ${monthsText(s.runwayMonths)}` : undefined} />
        </Results>
      </Tool>

      <Tool title="Deployment budget" sub="Your budget before, during and after — and what you could save.">
        <Grid>
          <NumField id="mp-dn" label="Normal take-home / month" value={dep.net} onChange={num(dep, setDep, "net")} suffix="USD" />
          <NumField id="mp-dt" label="Temporary pay change" value={dep.temp} onChange={num(dep, setDep, "temp")} suffix="USD" />
          <NumField id="mp-dx" label="Tax savings (not already in pay)" value={dep.tax} onChange={num(dep, setDep, "tax")} suffix="USD" />
          <NumField id="mp-de" label="Normal expenses / month" value={dep.expenses} onChange={num(dep, setDep, "expenses")} suffix="USD" />
          <NumField id="mp-del" label="Costs that stop while away" value={dep.eliminated} onChange={num(dep, setDep, "eliminated")} suffix="USD" />
          <NumField id="mp-da" label="Extra household costs" value={dep.additional} onChange={num(dep, setDep, "additional")} suffix="USD" />
          <NumField id="mp-dm" label="Approx. length (months)" value={dep.months} onChange={num(dep, setDep, "months")} />
        </Grid>
        <Results>
          <Stat label="Surplus now" value={money(d.normalSurplus)} />
          <Stat label="Surplus while deployed" value={money(d.surplus)} tone={d.surplus < 0 ? "bad" : undefined} />
          <Stat label="Extra savings potential" value={money(d.extraSavings)} tone="good" />
          <Stat label="Shortfall over deployment" value={money(d.shortfall)} tone={d.shortfall > 0 ? "bad" : undefined} />
        </Results>
      </Tool>

      <Tool title="PCS move" sub="Out-of-pocket cost, cash needed before reimbursement and the new monthly budget.">
        <Grid>
          <NumField id="mp-pm" label="Total moving expenses" value={pcs.moving} onChange={num(pcs, setPcs, "moving")} suffix="USD" />
          <NumField id="mp-pr" label="Confirmed reimbursements" value={pcs.reimb} onChange={num(pcs, setPcs, "reimb")} suffix="USD" />
          <NumField id="mp-pl" label="Temporary income loss" value={pcs.loss} onChange={num(pcs, setPcs, "loss")} suffix="USD" />
          <NumField id="mp-pc" label="Contingency" value={pcs.contingency} onChange={num(pcs, setPcs, "contingency")} suffix="USD" />
          <NumField id="mp-ps" label="Saved for the move" value={pcs.saved} onChange={num(pcs, setPcs, "saved")} suffix="USD" />
          <NumField id="mp-pmo" label="Months until the move" value={pcs.months} onChange={num(pcs, setPcs, "months")} />
          <NumField id="mp-pb" label="Costs due before reimbursement" value={pcs.before} onChange={num(pcs, setPcs, "before")} suffix="USD" />
          <NumField id="mp-pa" label="Confirmed advances" value={pcs.advances} onChange={num(pcs, setPcs, "advances")} suffix="USD" />
          <NumField id="mp-ph" label="Housing cost increase / month" value={pcs.housing} onChange={num(pcs, setPcs, "housing")} suffix="USD" />
        </Grid>
        <Results>
          <Stat label="Net out-of-pocket" value={money(p.netCost)} />
          <Stat label="PCS fund target" value={money(p.target)} />
          <Stat label="Save per month" value={money(p.monthlySavings)} />
          <Stat label="Cash needed upfront" value={money(p.upfrontCash)} hint={`Monthly budget change: ${money(p.cashFlowChange)}`} />
        </Results>
      </Tool>

      <Tool title="Guard / Reserve activation" sub="Household income when activated compared with normal, and the reserve to cover any gap.">
        <Grid>
          <NumField id="mp-gr" label="Drill/AT net pay per year" value={gr.reserve} onChange={num(gr, setGr, "reserve")} suffix="USD" />
          <NumField id="mp-gc" label="Civilian take-home / month" value={gr.civilian} onChange={num(gr, setGr, "civilian")} suffix="USD" />
          <NumField id="mp-go" label="Other household take-home" value={gr.other} onChange={num(gr, setGr, "other")} suffix="USD" />
          <NumField id="mp-gcc" label="Civilian pay that continues" value={gr.continuing} onChange={num(gr, setGr, "continuing")} suffix="USD" />
          <NumField id="mp-ga" label="Activation take-home / month" value={gr.activation} onChange={num(gr, setGr, "activation")} suffix="USD" />
          <NumField id="mp-gd" label="Employer differential pay" value={gr.diff} onChange={num(gr, setGr, "diff")} suffix="USD" />
          <NumField id="mp-ge" label="Household costs while activated" value={gr.expenses} onChange={num(gr, setGr, "expenses")} suffix="USD" />
          <NumField id="mp-gm" label="Activation length (months)" value={gr.months} onChange={num(gr, setGr, "months")} />
          <NumField id="mp-g1" label="One-time costs" value={gr.oneTime} onChange={num(gr, setGr, "oneTime")} suffix="USD" />
        </Grid>
        <Results>
          <Stat label="Normal income / month" value={money(gx.normal)} />
          <Stat label="Activated income / month" value={money(gx.activated)} />
          <Stat label="Change" value={money(gx.change)} tone={gx.change < 0 ? "bad" : "good"} />
          <Stat label="Activation reserve needed" value={money(gx.reserve)} />
        </Results>
      </Tool>

      <Tool title="Military spouse employment" sub="Single-income resilience between jobs and what a new job really adds.">
        <Grid>
          <NumField id="mp-si2" label="Income without spouse's pay" value={sp.income} onChange={num(sp, setSp, "income")} suffix="USD" />
          <NumField id="mp-se2" label="Essential obligations" value={sp.essential} onChange={num(sp, setSp, "essential")} suffix="USD" />
          <NumField id="mp-sm2" label="Expected months between jobs" value={sp.months} onChange={num(sp, setSp, "months")} />
          <NumField id="mp-sa" label="New job take-home / month" value={sp.add} onChange={num(sp, setSp, "add")} suffix="USD" />
          <NumField id="mp-scc" label="Childcare if working" value={sp.childcare} onChange={num(sp, setSp, "childcare")} suffix="USD" />
          <NumField id="mp-str" label="Commute" value={sp.transport} onChange={num(sp, setSp, "transport")} suffix="USD" />
          <NumField id="mp-sw" label="Other work costs" value={sp.work} onChange={num(sp, setSp, "work")} suffix="USD" />
          <NumField id="mp-sl" label="License transfer + certifications + search" value={sp.licensing + sp.certs + sp.search} onChange={(x) => setSp({ ...sp, licensing: n0(x), certs: 0, search: 0 })} suffix="USD" />
        </Grid>
        <Results>
          <Stat label="Single-income surplus" value={money(spx.singleIncomeSurplus)} tone={spx.singleIncomeSurplus < 0 ? "bad" : undefined} />
          <Stat label="Fund for time between jobs" value={money(spx.interruptionFund)} />
          <Stat label="Net gain from working" value={money(spx.netEmploymentBenefit)} />
          <Stat label="Relocation job fund" value={money(spx.relocationFund)} />
        </Results>
      </Tool>

      <Tool title="SCRA interest-rate cap" sub="Debts taken out before active service may qualify for a 6% cap. Eligibility must be confirmed with the lender.">
        {preService.length > 0 && <p className="text-sm text-muted-foreground">From your profile: {preService.map((x) => x.nickname || x.type).join(", ")} marked as pre-service with an APR above 6%.</p>}
        <Grid>
          <NumField id="mp-scb" label="Balance" value={scra.balance} onChange={num(scra, setScra, "balance")} suffix="USD" />
          <RateField id="mp-sca" label="Current APR" value={scra.apr} onChange={num(scra, setScra, "apr")} />
        </Grid>
        <Results><Stat label="Possible interest saved / year" value={money(scraDifference(n0(scra.balance), n0(scra.apr)))} hint="Potential — not a confirmed benefit." /></Results>
      </Tool>
    </div>
  );
}
