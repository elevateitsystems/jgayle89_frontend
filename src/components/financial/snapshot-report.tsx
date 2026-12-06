"use client";

import { AlertTriangle, CheckCircle2, Info } from "lucide-react";
import { NativeSelect } from "@/components/ui/native-select";
import { assessmentInfo, ELIGIBILITY_LABEL } from "@/features/financial/assessments";
import { SCENARIO_LABEL, actionCompletion, type SnapshotResults } from "@/features/financial/snapshot";
import { formatDate } from "@/lib/date";
import { cn } from "@/lib/utils";
import { Indicator, SourceTag, Stat, money, money0, monthsText, pctText } from "./format";
import type { ActionItem, ActionStatus, PublishedSnapshot } from "@/types";

export type ReportView = Pick<PublishedSnapshot, "assessmentType" | "appointmentDate" | "staffName" | "results" | "findings" | "actions" | "goals" | "resources" | "memberNotes" | "targets" | "scenarios" | "disclosures" | "assumptions" | "calculationVersion" | "assumptionVersion"> &
  Partial<Pick<PublishedSnapshot, "publishedAt" | "version" | "revisionReason" | "id" | "status">>;

export const ACTION_STATUS_LABEL: Record<ActionStatus, string> = { not_started: "Not started", in_progress: "In progress", completed: "Completed", deferred: "Deferred" };

function Section({ title, children, hypothetical, className }: { title: string; children: React.ReactNode; hypothetical?: boolean; className?: string }) {
  return (
    <section className={cn("break-inside-avoid space-y-3", className)}>
      <div className="flex flex-wrap items-center gap-2"><h3 className="text-lg font-semibold text-olive-950">{title}</h3>{hypothetical && <SourceTag kind="hypothetical" />}</div>
      {children}
    </section>
  );
}

/** The member-facing Financial Snapshot. Used for the member page, the staff preview and the printable PDF. */
export function SnapshotReport({ report, preview, statusOf, onStatus }: { report: ReportView; preview?: boolean; statusOf?: (a: ActionItem) => ActionStatus; onStatus?: (a: ActionItem, s: ActionStatus) => void }) {
  const r: SnapshotResults = report.results;
  const c = r.core;
  const statusFor = (a: ActionItem) => statusOf?.(a) ?? a.status;
  const completion = actionCompletion(report.actions.map(statusFor));
  return (
    <article className="space-y-8">
      <header className="space-y-2 border-b pb-4">
        <div className="flex flex-wrap items-center gap-2">
          {preview ? <span className="rounded-full bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-800">Preview — exactly what the member will see</span> : <SourceTag kind="published" />}
          {report.version && report.version > 1 && <span className="rounded-full bg-sand-100 px-2 py-0.5 text-xs font-semibold text-sand-700">Revision {report.version}</span>}
          {report.status === "superseded" && <span className="rounded-full bg-sand-100 px-2 py-0.5 text-xs font-semibold text-muted-foreground">Superseded by a newer version</span>}
        </div>
        <h2 className="font-heading text-2xl font-semibold text-olive-950">{assessmentInfo(report.assessmentType).label}</h2>
        <p className="text-sm text-muted-foreground">
          Appointment {formatDate(report.appointmentDate)}{report.publishedAt ? ` · published ${formatDate(report.publishedAt.slice(0, 10))}` : ""} · reviewed by {report.staffName}
          {report.revisionReason ? ` · revised: ${report.revisionReason}` : ""}
        </p>
        {report.memberNotes && <p className="rounded-md bg-sand-50 p-3 text-sm text-olive-950">{report.memberNotes}</p>}
      </header>

      <Section title="Current finances">
        <dl className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <Stat label="Take-home income / month" value={money(c.N)} hint={`Gross ${money(c.G)}`} />
          <Stat label="Spending / month" value={money(c.currentExpenses)} hint={c.debtPaymentsEstimated ? "Debt payments estimated from minimums" : undefined} />
          <Stat label="Left over / month" value={money(c.surplus)} tone={c.surplus !== null && c.surplus < 0 ? "bad" : undefined} hint={<>Cash-flow margin {pctText(c.cashFlowMargin)} <Indicator level={r.indicators.cashFlow} /></>} />
          <Stat label="Net worth" value={money0(c.netWorth)} hint={`Assets ${money0(c.totalAssets)} · debt ${money0(c.totalDebt)}`} />
          <Stat label="Debt-to-income" value={pctText(c.dti)} hint={<><Indicator level={r.indicators.dti} /> Net burden {pctText(c.netDebtBurden)}</>} />
          <Stat label="Credit utilization" value={pctText(c.creditUtilization)} hint={c.utilizationPartial ? "Partial — a card limit is missing" : undefined} />
          <Stat label="Interest paid / month (est.)" value={money(c.monthlyInterest)} />
          <Stat label="Savings rate" value={pctText(c.savingsRate)} hint={`Unallocated cash ${money(c.unallocated)}`} />
        </dl>
        {c.excludedIncome > 0 && <p className="text-xs text-muted-foreground">{money(c.excludedIncome)}/month of temporary or unconfirmed income is not counted in these figures.</p>}
        {r.flags.length > 0 && (
          <ul className="space-y-1.5 rounded-md border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
            {r.flags.map((f) => <li key={f} className="flex gap-2"><AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />{f}</li>)}
          </ul>
        )}
      </Section>

      {r.budget.personalized && (
        <Section title="Spending allowances">
          <dl className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <Stat label="Discretionary / month" value={money(r.budget.personalized.monthlyAllowance)} tone={r.budget.personalized.shortfall > 0 ? "bad" : "good"} hint={r.budget.personalized.shortfall > 0 ? `Shortfall ${money(r.budget.personalized.shortfall)}` : undefined} />
            <Stat label="Discretionary / week" value={money(r.budget.personalized.weeklyAllowance)} />
            <Stat label="Max bills & spending" value={money(r.budget.personalized.maxBillsAndSpending)} />
            <Stat label="Safety buffer" value={money(r.budget.personalized.buffer)} hint={`${Math.round(report.assumptions.bufferRate * 100)}% of take-home`} />
          </dl>
          {r.budget.split && (
            <table className="w-full text-sm">
              <thead className="text-left text-xs text-muted-foreground"><tr className="border-b"><th className="py-1.5 font-medium">50/30/20 guide</th><th className="py-1.5 text-right font-medium">Target</th><th className="py-1.5 text-right font-medium">Actual</th><th className="py-1.5 text-right font-medium">Difference</th></tr></thead>
              <tbody>{r.budget.split.map((row) => <tr key={row.key} className="border-b"><td className="py-1.5">{row.label}</td><td className="py-1.5 text-right tabular-nums">{money(row.target)}</td><td className="py-1.5 text-right tabular-nums">{money(row.actual)}</td><td className={cn("py-1.5 text-right tabular-nums", row.key !== "goals" && row.variance > 0 && "text-red-700")}>{row.variance > 0 ? "+" : ""}{money(row.variance)}</td></tr>)}</tbody>
            </table>
          )}
        </Section>
      )}

      {r.emergency && (
        <Section title="Emergency savings">
          <dl className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <Stat label="Months covered" value={monthsText(r.emergency.coverage)} hint={<Indicator level={r.indicators.emergency} />} />
            <Stat label={`${report.assumptions.emergencyMonths}-month target`} value={money0(r.emergency.target)} />
            <Stat label="Still to save" value={money0(r.emergency.remaining)} />
            <Stat label="Time to target" value={r.emergency.met ? "Met" : r.emergency.monthsToGoal !== null ? `${r.emergency.monthsToGoal} months` : "No savings planned"} tone={r.emergency.unfunded ? "bad" : undefined} />
          </dl>
        </Section>
      )}

      {r.housing && (
        <Section title="Housing affordability" hypothetical>
          <div className="grid gap-3 md:grid-cols-2">
            {(["comfortable", "maximum"] as const).map((k) => {
              const h = r.housing![k];
              return (
                <div key={k} className="rounded-lg border bg-white p-4 text-sm">
                  <p className="font-semibold capitalize text-olive-950">{k} estimate</p>
                  {!h ? <p className="text-muted-foreground">Needs take-home income.</p> : !h.feasible ? <p className="mt-1 text-red-700">Not feasible: costs other than the loan already exceed the housing budget.</p> : (
                    <dl className="mt-2 space-y-1">
                      <div className="flex justify-between"><dt className="text-muted-foreground">Estimated price</dt><dd className="font-heading text-xl font-semibold tabular-nums">{money0(h.price)}</dd></div>
                      <div className="flex justify-between"><dt className="text-muted-foreground">All-in monthly cost</dt><dd className="tabular-nums">{money(h.allIn)}</dd></div>
                      <div className="flex justify-between"><dt className="text-muted-foreground">Loan payment</dt><dd className="tabular-nums">{money(h.loanPayment)}</dd></div>
                      <div className="flex justify-between"><dt className="text-muted-foreground">Limits (net · gross · cash flow)</dt><dd className="tabular-nums">{money0(h.A)} · {h.B1 === null ? "N/A" : money0(h.B1)} · {money0(h.C)}</dd></div>
                    </dl>
                  )}
                  {h?.ratioCheck === "gross_unavailable" && <p className="mt-1 text-xs text-muted-foreground">Gross-income ratio check unavailable; cash-flow estimate shown.</p>}
                </div>
              );
            })}
          </div>
          <p className="text-xs text-muted-foreground">Closing cash needed {money0(r.housing.closingCash)} · available after protected reserves {money0(r.housing.availableCash)}{r.housing.cashShort ? " — short of closing cash" : ""}. Planning ratios are conservative assumptions, not lender approval.</p>
        </Section>
      )}

      {r.vehicle && (
        <Section title="Vehicle total cost" hypothetical>
          <dl className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <Stat label="Affordable total cost / month" value={money(r.vehicle.totalCost)} />
            <Stat label="Affordable price" value={money0(r.vehicle.price)} />
            <Stat label="Loan payment" value={money(r.vehicle.payment)} />
            <Stat label="Total loan interest" value={money0(r.vehicle.totalInterest)} />
          </dl>
          {(r.vehicle.flags.negativeEquity || r.vehicle.flags.ownershipExceedsBudget) && <p className="text-sm text-amber-800">{r.vehicle.flags.negativeEquity ? "Trade-in has negative equity. " : ""}{r.vehicle.flags.ownershipExceedsBudget ? "Ownership costs exceed the budget even with no loan." : ""}</p>}
        </Section>
      )}

      {r.combined && (
        <Section title="Home and vehicle together" hypothetical>
          <p className={cn("flex items-start gap-2 rounded-md p-3 text-sm", r.combined.feasible ? "bg-olive-50 text-olive-900" : "bg-red-50 text-red-800")}>
            {r.combined.feasible ? <CheckCircle2 className="mt-0.5 size-4 shrink-0" /> : <AlertTriangle className="mt-0.5 size-4 shrink-0" />}
            Remaining cash flow {money(r.combined.remainingCashFlow)}/month · remaining purchase cash {money0(r.combined.remainingCash)}. {r.combined.feasible ? "Both fit together." : "Not feasible together — the same cash or income would be used twice."} Standalone maximums are not simultaneous recommendations.
          </p>
        </Section>
      )}

      {r.retirement && (
        <Section title="Savings, investing and retirement" hypothetical>
          <p className="text-sm text-muted-foreground">Investment capacity from take-home pay: <strong className="text-olive-950">{money(r.retirement.capacity)}/month</strong>. Other expected retirement income counted: {money(r.retirement.otherIncome)}/month.</p>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[34rem] text-sm">
              <thead className="text-left text-xs text-muted-foreground"><tr className="border-b"><th className="py-1.5 font-medium">Growth scenario</th><th className="py-1.5 text-right font-medium">Portfolio target (today&apos;s $)</th><th className="py-1.5 text-right font-medium">Projected balance</th><th className="py-1.5 text-right font-medium">Projected funding</th><th className="py-1.5 text-right font-medium">Needed / month</th></tr></thead>
              <tbody>{r.retirement.scenarios.map(({ growth, plan }) => (
                <tr key={growth} className="border-b"><td className="py-1.5">{Math.round(growth * 100)}% a year</td>
                  {plan ? <><td className="py-1.5 text-right tabular-nums">{money0(plan.portfolioToday)}</td><td className="py-1.5 text-right tabular-nums">{money0(plan.projected)}</td><td className="py-1.5 text-right tabular-nums">{pctText(plan.projectedFunding, 0)}</td><td className="py-1.5 text-right tabular-nums">{plan.requiredMonthly === null ? "—" : money0(plan.requiredMonthly)}</td></> : <td colSpan={4} className="py-1.5 text-muted-foreground">Needs age, retirement age and desired income.</td>}
                </tr>
              ))}</tbody>
            </table>
          </div>
          <p className="text-xs text-muted-foreground">Returns, inflation ({(report.assumptions.inflation * 100).toFixed(1)}%) and a {(report.assumptions.withdrawalRate * 100).toFixed(1)}% withdrawal rate are hypothetical — not guarantees. Taxes, fees and contribution timing will change results.</p>
        </Section>
      )}

      {r.debt && (
        <Section title="Debt payoff" hypothetical>
          <div className="grid gap-3 md:grid-cols-3">
            {(["current", "snowball", "avalanche"] as const).map((k) => {
              const d = r.debt![k];
              return <div key={k} className="rounded-lg border bg-white p-3 text-sm"><p className="font-semibold capitalize text-olive-950">{k === "current" ? "Current payments" : k}</p><p className="mt-1">{d.months === null ? "Not paid off within 50 years" : `Debt-free in ${d.months} months`}</p><p className="text-xs text-muted-foreground">Total interest {money0(d.totalInterest)}</p></div>;
            })}
          </div>
          {r.debt.current.nonAmortizing.length > 0 && <p className="text-sm text-amber-800">Payments do not cover interest on: {r.debt.current.nonAmortizing.join(", ")}.</p>}
        </Section>
      )}

      {(r.militaryPay || r.tsp || r.pension || r.civilianSalary || r.separation || r.deployment || r.pcs || r.guard || r.spouse || r.business) && (
        <Section title="Military and life-stage findings">
          <dl className="grid grid-cols-2 gap-3 md:grid-cols-3">
            {r.militaryPay && <Stat label="Baseline military net pay" value={money(r.militaryPay.baselineNet)} hint={r.militaryPay.source === "components" ? "Rebuilt from LES components; temporary pay excluded" : "From LES net pay"} />}
            {r.tsp && <Stat label="TSP contributions / month" value={money(r.tsp.total)} hint={`You ${money(r.tsp.personal)} · government ${money(r.tsp.government)}${r.tsp.unusedMatch > 0 ? ` · unused match ${money(r.tsp.unusedMatch)}` : ""}`} />}
            {r.pension && (r.pension.high3 !== null || r.pension.brs !== null || r.pension.reserve) && <Stat label="Estimated pension (gross)" value={money(r.pension.brs ?? r.pension.high3 ?? r.pension.reserve?.monthly ?? null)} hint={r.pension.reserve ? `${r.pension.reserve.equivalentYears.toFixed(1)} equivalent years` : "Verify eligibility"} />}
            {r.civilianSalary && <Stat label="Civilian salary to match" value={money0(r.civilianSalary.grossAnnual)} hint={`Net target ${money(r.civilianSalary.netTarget)}/month`} />}
            {r.separation && <Stat label="Transition fund target" value={money0(r.separation.target)} hint={`Save ${r.separation.monthlyTarget === null ? "N/A" : money(r.separation.monthlyTarget)}/month · runway ${r.separation.runwayMonths === null ? "N/A" : `${r.separation.runwayMonths.toFixed(1)} months`}`} />}
            {r.deployment && <Stat label="Deployment extra savings" value={money0(r.deployment.extraSavings)} hint={r.deployment.shortfall > 0 ? `Shortfall ${money0(r.deployment.shortfall)}` : `Surplus during ${money(r.deployment.surplus)}/month`} />}
            {r.pcs && <Stat label="PCS reserve target" value={money0(r.pcs.target)} hint={`Upfront cash ${money0(r.pcs.upfrontCash)} · net cost ${money0(r.pcs.netCost)}`} />}
            {r.guard && <Stat label="Activation reserve" value={money0(r.guard.reserve)} hint={`Income change when activated ${money(r.guard.change)}/month`} />}
            {r.spouse && <Stat label="Employment interruption fund" value={money0(r.spouse.interruptionFund)} hint={`Net benefit of spouse work ${money(r.spouse.netEmploymentBenefit)}/month`} />}
            {r.business && <Stat label="Business startup target" value={money0(r.business.target)} />}
          </dl>
          {r.pension && <p className="text-xs text-muted-foreground">{r.pension.note}</p>}
        </Section>
      )}

      {r.benefits && (
        <Section title="Benefits and protections to check">
          <ul className="grid gap-2 md:grid-cols-2">
            {r.benefits.filter((b) => b.eligibility !== "not_applicable").map((b) => (
              <li key={b.id} className="rounded-md border bg-white p-3 text-sm"><span className="flex items-center justify-between gap-2"><span className="font-medium text-olive-950">{b.name}</span><span className="rounded-full bg-sand-100 px-2 py-0.5 text-xs">{ELIGIBILITY_LABEL[b.eligibility]}</span></span>{b.note && <span className="mt-1 block text-xs text-muted-foreground">{b.note}</span>}</li>
            ))}
          </ul>
        </Section>
      )}

      {r.stress && (
        <Section title="Stress test" hypothetical>
          <table className="w-full text-sm">
            <thead className="text-left text-xs text-muted-foreground"><tr className="border-b"><th className="py-1.5 font-medium">Scenario</th><th className="py-1.5 text-right font-medium">Monthly gap</th><th className="py-1.5 text-right font-medium">Savings last</th><th className="py-1.5 text-right font-medium">Extra reserve needed</th></tr></thead>
            <tbody>{r.stress.map((s) => <tr key={s.label} className="border-b"><td className="py-1.5">{s.label}</td><td className="py-1.5 text-right tabular-nums">{s.result.covered ? "Covered" : money(s.result.monthlyGap)}</td><td className="py-1.5 text-right tabular-nums">{s.result.runwayMonths === null ? "—" : monthsText(s.result.runwayMonths)}</td><td className="py-1.5 text-right tabular-nums">{money0(s.result.additionalReserve)}</td></tr>)}</tbody>
          </table>
        </Section>
      )}

      {report.findings.length > 0 && (
        <Section title="Staff findings">
          <ul className="space-y-2">{report.findings.map((f) => <li key={f.id} className={cn("flex gap-2 rounded-md p-3 text-sm", f.tone === "priority" ? "bg-red-50 text-red-900" : f.tone === "attention" ? "bg-amber-50 text-amber-900" : f.tone === "positive" ? "bg-olive-50 text-olive-900" : "bg-sand-50 text-olive-950")}><Info className="mt-0.5 size-4 shrink-0" aria-hidden />{f.text}</li>)}</ul>
        </Section>
      )}

      {report.targets.length > 0 && (
        <Section title="Targets proposed by your reviewer">
          <p className="text-xs text-muted-foreground">These are staff-proposed targets, separate from the calculated results above.</p>
          <ul className="grid gap-2 md:grid-cols-2">{report.targets.map((t) => <li key={t.id} className="rounded-md border bg-white p-3 text-sm"><span className="flex justify-between gap-2"><span className="font-medium">{t.label}</span><span className="tabular-nums">{money(t.value)}</span></span>{t.note && <span className="block text-xs text-muted-foreground">{t.note}</span>}</li>)}</ul>
        </Section>
      )}

      <Section title="Action plan">
        {completion !== null && <p className="text-sm text-muted-foreground">{Math.round(completion)}% complete (deferred actions are not counted).</p>}
        <ol className="space-y-2">
          {report.actions.map((a, i) => (
            <li key={a.id} className="flex flex-wrap items-start gap-3 rounded-lg border bg-white p-3 text-sm">
              <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-olive-700 font-semibold text-white">{i + 1}</span>
              <span className="min-w-0 flex-1">
                <span className="block font-semibold text-olive-950">{a.title} <span className="ml-1 rounded-full bg-sand-100 px-1.5 text-xs font-medium capitalize text-sand-700">{a.priority}</span></span>
                <span className="block text-muted-foreground">{a.description}</span>
                <span className="block text-xs text-muted-foreground">{a.targetAmount !== null ? `Target ${money(a.targetAmount)} · ` : ""}{a.targetDate ? `by ${formatDate(a.targetDate)}` : ""}{a.linkedResource ? ` · ${a.linkedResource}` : ""}</span>
              </span>
              {onStatus ? (
                <NativeSelect aria-label={`Status of ${a.title}`} value={statusFor(a)} onChange={(e) => onStatus(a, e.target.value as ActionStatus)} className="w-36 print:hidden">
                  {(Object.keys(ACTION_STATUS_LABEL) as ActionStatus[]).map((s) => <option key={s} value={s}>{ACTION_STATUS_LABEL[s]}</option>)}
                </NativeSelect>
              ) : <span className="rounded-full bg-sand-100 px-2 py-0.5 text-xs">{ACTION_STATUS_LABEL[statusFor(a)]}</span>}
            </li>
          ))}
        </ol>
      </Section>

      {report.goals.length > 0 && (
        <Section title="Goals at the time of review">
          <ul className="grid gap-2 md:grid-cols-2">{report.goals.map((g) => <li key={g.id} className="rounded-md border bg-white p-3 text-sm"><span className="font-medium">{g.name}</span><span className="block text-xs text-muted-foreground">{g.kind === "debt" ? `Balance ${money0(g.current)} → ${money0(g.targetDebt ?? 0)}` : `${money0(g.current)} of ${money0(g.target)}`}{g.targetDate ? ` · by ${formatDate(g.targetDate)}` : ""}</span></li>)}</ul>
        </Section>
      )}

      {report.resources.length > 0 && (
        <Section title="Recommended resources"><ul className="list-disc space-y-1 pl-5 text-sm">{report.resources.map((x) => <li key={x}>{x}</li>)}</ul></Section>
      )}

      <footer className="space-y-1 border-t pt-4 text-xs text-muted-foreground">
        <p>Scenarios: {report.scenarios.map((s) => SCENARIO_LABEL[s]).join(", ")} · Calculation version {report.calculationVersion} · assumptions version {report.assumptionVersion}</p>
        {report.disclosures.map((d) => <p key={d}>{d}</p>)}
      </footer>
    </article>
  );
}
