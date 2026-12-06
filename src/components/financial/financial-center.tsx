"use client";

/**
 * Member Financial Readiness Center (spec §4). Expands the existing Financial Tools page — the original budget and
 * home-loan calculators and the resource library stay — with the Financial Snapshot workflow, live profile,
 * planners, goals, action plan, timeline and history. Published, live and hypothetical figures are always labelled.
 */
import { useMemo, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Bell, CheckCircle2, Download, Lock, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/admin/page-header";
import { Panel } from "@/components/dashboard/panel";
import { FinancialCalculator } from "@/components/dashboard/financial-calculator";
import { ResourceCatalog } from "@/components/dashboard/resource-catalog";
import { Button, buttonVariants } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { assessmentInfo, emptyFinancialData } from "@/features/financial/assessments";
import { budget503020, coreOutputs, goalOverallocation, goalPlan, debtProgress, personalizedBudget, cashFlowIndicator, emergencyIndicator, dtiIndicator } from "@/features/financial/engine";
import { useActionProgress, useFinancialSettings, useMemberFinance, useMilestones } from "@/features/financial/hooks";
import { actionCompletion, compareHistory, historyPoint, type HistoryPoint } from "@/features/financial/snapshot";
import { hasFeature } from "@/features/membership/access";
import { useResolvedPlan } from "@/features/membership/hooks";
import { useSession } from "@/hooks/use-session";
import { formatDate, localTodayISO, daysBetween } from "@/lib/date";
import { cn } from "@/lib/utils";
import { financialService } from "@/services/financial-service";
import { ActiveCase, BookAssessment, Questionnaire } from "./booking";
import { DebtPayoffCalc, EmergencyCalc, GoalCalc, HousingCalc, RefinanceCalc, RentVsBuyCalc, RetirementCalc, StressCalc, VehicleCalc, useBaseline } from "./calculators";
import { DataSection, GoalRows } from "./data-editor";
import { Indicator, SourceTag, Stat, money, monthsText, pctText } from "./format";
import { MilitaryPlanning } from "./military-tools";
import { ACTION_STATUS_LABEL, SnapshotReport } from "./snapshot-report";
import type { ActionStatus, AppUser, FinancialData, PublishedSnapshot, TimelineMilestone } from "@/types";

const TABS = [
  ["overview", "Overview"], ["snapshot", "My Financial Snapshot"], ["calculators", "Calculators"], ["budget", "Budget"], ["goals", "Goals"],
  ["actions", "Action Plan"], ["military", "Military Planning"], ["timeline", "Readiness Timeline"], ["history", "History"], ["guides", "Guides & Resources"],
] as const;
type TabId = (typeof TABS)[number][0];

const asAudience = (u: AppUser) => (u.userType === "veteran" ? "veteran" : "civilian") as "veteran" | "civilian";

export function FinancialCenter() {
  const user = useSession();
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const tab = (TABS.some(([id]) => id === params.get("tab")) ? params.get("tab") : "overview") as TabId;
  const setTab = (t: string) => router.replace(t === "overview" ? pathname : `${pathname}?tab=${t}`, { scroll: false });
  if (!user) return null;
  return (
    <>
      <PageHeader title="Financial Readiness Center" description="Your Financial Snapshot, planning tools and progress in one place. Educational estimates — not financial, tax or legal advice." />
      <Tabs value={tab} onValueChange={(v) => setTab(String(v))}>
        <div className="-mx-1 overflow-x-auto px-1 pb-1">
          <TabsList className="!h-auto w-max justify-start p-1">
            {TABS.map(([id, label]) => <TabsTrigger key={id} value={id} className="h-9 px-3">{label}</TabsTrigger>)}
          </TabsList>
        </div>
        <Center user={user} tab={tab} setTab={setTab} />
      </Tabs>
    </>
  );
}

function Center({ user, tab, setTab }: { user: AppUser; tab: TabId; setTab: (t: string) => void }) {
  const audience = asAudience(user);
  const plan = useResolvedPlan(audience, user.id);
  const advanced = hasFeature(plan, "financial_advanced");
  const fin = useMemberFinance(user.id);
  const settings = useFinancialSettings();
  // Planners start from the live profile, else the latest approved inputs, else nothing.
  const working: FinancialData | undefined = fin.profile?.data ?? fin.latest?.approvedInputs;
  const base = useBaseline(working);
  const [questionnaireFor, setQuestionnaireFor] = useState<string | null>(null);
  const qCase = fin.cases.find((c) => c.id === questionnaireFor);
  const a = settings.assumptions;


  return (
    <>
      <TabsContent value="overview" className="space-y-6">
        {qCase ? <Questionnaire c={qCase} user={user} onDone={() => setQuestionnaireFor(null)} /> : (
          <>
            {fin.active ? <ActiveCase c={fin.active} user={user} onQuestionnaire={() => setQuestionnaireFor(fin.active!.id)} /> : <BookAssessment user={user} tier={plan?.name ?? "Free"} />}
            {tab === "overview" && <Overview fin={fin} setTab={setTab} />}
          </>
        )}
      </TabsContent>

      <TabsContent value="snapshot"><SnapshotTab reports={fin.reports} memberId={user.id} onBook={() => setTab("overview")} /></TabsContent>

      <TabsContent value="calculators" className="space-y-6">
        <p className="text-sm text-muted-foreground">Calculators never save anything. {working ? "They start from your own numbers — change anything to explore." : "Add your numbers on the Budget tab to pre-fill them."}</p>
        <FinancialCalculator audience={audience} userId={user.id} />
        <EmergencyCalc base={base} a={a} />
        {advanced ? (
          <>
            <DebtPayoffCalc base={base} />
            <HousingCalc base={base} a={a} />
            <VehicleCalc base={base} a={a} />
            <RetirementCalc base={base} a={a} />
            <RentVsBuyCalc a={a} />
            <RefinanceCalc />
            <StressCalc base={base} />
          </>
        ) : <Locked what="Advanced planners" />}
      </TabsContent>

      <TabsContent value="budget"><BudgetTab user={user} profileData={fin.profile?.data} fallback={fin.latest?.approvedInputs} updatedAt={fin.profile?.updatedAt} bufferRate={a.bufferRate} split={a.budgetSplit} /></TabsContent>

      <TabsContent value="goals" className="space-y-6">
        <GoalsTab user={user} data={fin.profile?.data} published={fin.latest} />
        <GoalCalc />
      </TabsContent>

      <TabsContent value="actions"><ActionsTab report={fin.latest} memberId={user.id} /></TabsContent>

      <TabsContent value="military">{advanced ? <MilitaryPlanning data={working} a={a} /> : <Locked what="Military planning tools" />}</TabsContent>

      <TabsContent value="timeline"><TimelineTab user={user} data={working} cases={fin.cases} report={fin.latest} /></TabsContent>

      <TabsContent value="history"><HistoryTab reports={fin.reports} live={fin.profile} /></TabsContent>

      <TabsContent value="guides">
        <ResourceCatalog kinds={["financial-tool", "financial-education"]} audience={audience} userId={user.id} searchLabel="Search financial guides and resources" />
      </TabsContent>
    </>
  );
}

function Locked({ what }: { what: string }) {
  return (
    <Panel title={what}>
      <p className="flex items-start gap-2 text-sm text-muted-foreground"><Lock className="mt-0.5 size-4 shrink-0" aria-hidden />{what} {what.endsWith("s") ? "are" : "is"} included with a paid plan.</p>
      <Link href="/dashboard/membership" className={cn(buttonVariants(), "mt-4")}>See plans</Link>
    </Panel>
  );
}

/* ───────── Overview ───────── */
function Overview({ fin, setTab }: { fin: ReturnType<typeof useMemberFinance>; setTab: (t: string) => void }) {
  const progress = useActionProgress();
  const r = fin.latest;
  const live = fin.profile ? coreOutputs(fin.profile.data) : null;
  const statuses = r ? r.actions.map((x) => progress.find((p) => p.id === `${r.id}:${x.id}`)?.status ?? x.status) : [];
  const completion = actionCompletion(statuses);
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Panel title="Latest Financial Snapshot" action={r ? <SourceTag kind="published" /> : undefined}>
        {!r ? <p className="text-sm text-muted-foreground">No published snapshot yet. Book an assessment above — your staff-reviewed snapshot appears here after your appointment.</p> : (
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground">{assessmentInfo(r.assessmentType).label} · published {formatDate(r.publishedAt)} by {r.staffName}{r.version > 1 ? ` · version ${r.version}` : ""}</p>
            <dl className="grid grid-cols-2 gap-3">
              <Stat label="Monthly surplus" value={money(r.results.core.surplus)} tone={(r.results.core.surplus ?? 0) < 0 ? "bad" : undefined} />
              <Stat label="Emergency coverage" value={monthsText(r.results.indicators.emergencyMonths)} />
              <Stat label="Debt-to-income" value={pctText(r.results.core.dti)} />
              <Stat label="Action plan" value={completion === null ? "N/A" : `${Math.round(completion)}% done`} />
            </dl>
            <div className="flex flex-wrap gap-2"><Indicator level={r.results.indicators.cashFlow} /><Indicator level={r.results.indicators.emergency} /><Indicator level={r.results.indicators.dti} /></div>
            <Button variant="outline" onClick={() => setTab("snapshot")}>Open full snapshot</Button>
          </div>
        )}
      </Panel>
      <Panel title="Your numbers today" action={live ? <SourceTag kind="live" /> : undefined}>
        {!live ? <p className="text-sm text-muted-foreground">Keep a live profile to track your numbers between appointments. <button type="button" className="font-medium text-olive-800 underline underline-offset-2" onClick={() => setTab("budget")}>Add your numbers</button></p> : (
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground">Updated {formatDate(fin.profile!.updatedAt)}. These are your own updates and haven’t been reviewed by staff.</p>
            <dl className="grid grid-cols-2 gap-3">
              <Stat label="Take-home / month" value={money(live.N)} />
              <Stat label="Monthly surplus" value={money(live.surplus)} tone={(live.surplus ?? 0) < 0 ? "bad" : undefined} />
              <Stat label="Total debt" value={money(live.totalDebt)} />
              <Stat label="Net worth" value={money(live.netWorth)} />
            </dl>
            <Button variant="outline" onClick={() => setTab("history")}>Compare with your snapshot</Button>
          </div>
        )}
      </Panel>
    </div>
  );
}

/* ───────── My Financial Snapshot ───────── */
function SnapshotTab({ reports, memberId, onBook }: { reports: PublishedSnapshot[]; memberId: string; onBook: () => void }) {
  const progress = useActionProgress();
  const [id, setId] = useState<string>("");
  const report = reports.find((r) => r.id === id) ?? reports.find((r) => r.status === "published") ?? reports[0];
  if (!report) return <Panel title="My Financial Snapshot"><p className="text-sm text-muted-foreground">You don’t have a published Financial Snapshot yet.</p><Button className="mt-4" onClick={onBook}>Book an assessment</Button></Panel>;
  const statusOf = (aid: string) => progress.find((p) => p.id === `${report.id}:${aid}`)?.status;
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        {reports.length > 1 && (
          <div className="min-w-64 space-y-1.5">
            <Label htmlFor="snap-version" className="text-sm font-medium">Report</Label>
            <NativeSelect id="snap-version" value={report.id} onChange={(e) => setId(e.target.value)}>
              {reports.map((r) => <option key={r.id} value={r.id}>{formatDate(r.publishedAt)} · {assessmentInfo(r.assessmentType).label}{r.status === "superseded" ? " (replaced)" : ""}</option>)}
            </NativeSelect>
          </div>
        )}
        <Link href={`/financial-report/${report.id}`} target="_blank" className={buttonVariants({ variant: "outline" })}><Download /> Download PDF</Link>
      </div>
      {report.status === "superseded" && <p className="rounded-md bg-amber-50 p-3 text-sm text-amber-900">This version was replaced by a later revision. It’s kept unchanged for your records.</p>}
      <div className="rounded-lg border bg-card p-5 shadow-card sm:p-8">
        <SnapshotReport report={report} statusOf={(a) => statusOf(a.id) ?? a.status} onStatus={report.status === "published" ? (a, s) => { financialService.setActionStatus(memberId, report.id, a.id, s); toast.success("Action updated."); } : undefined} />
      </div>
    </div>
  );
}

/* ───────── Budget (live profile) ───────── */
function BudgetTab({ user, profileData, fallback, updatedAt, bufferRate, split }: { user: AppUser; profileData?: FinancialData; fallback?: FinancialData; updatedAt?: string; bufferRate: number; split: [number, number, number] }) {
  const [data, setData] = useState<FinancialData>(() => profileData ?? fallback ?? emptyFinancialData());
  const [section, setSection] = useState<"income" | "expenses" | "debts" | "assets" | "contributions">("income");
  const [consent, setConsent] = useState(!!profileData);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const core = useMemo(() => coreOutputs(data), [data]);
  const budget = core.N !== null ? personalizedBudget({ N: core.N, E: core.E, M: core.debtPaymentsUsed ?? 0, S: core.S, I: core.I, X: core.X, bufferRate }) : null;
  const essentials = data.expenses.filter((e) => e.essential).reduce((n, e) => n + (e.amount ?? 0), 0) + (core.debtPaymentsUsed ?? 0);
  const wants = core.E - data.expenses.filter((e) => e.essential).reduce((n, e) => n + (e.amount ?? 0), 0);
  const split503020 = budget503020(core.N, { essentials, wants: Math.max(0, wants), goals: core.S + core.I + core.X }, split);
  const save = () => {
    try { financialService.saveLiveProfile(user.id, data, { save: consent, sharing: false }); toast.success("Financial profile saved."); } catch (e) { toast.error(e instanceof Error ? e.message : "Couldn't save."); }
  };
  return (
    <div className="space-y-6">
      <Panel title="Your live budget" subtitle={updatedAt ? `Last saved ${formatDate(updatedAt)}` : "Not saved yet"} action={<SourceTag kind="live" />}>
        <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Stat label="Take-home / month" value={money(core.N)} hint={core.excludedIncome > 0 ? `${money(core.excludedIncome)} temporary/unconfirmed income left out` : undefined} />
          <Stat label="Expenses + debt payments" value={money(core.currentExpenses)} hint={core.debtPaymentsEstimated ? "Some debt payments use minimums (estimate)" : undefined} />
          <Stat label="Monthly surplus" value={money(core.surplus)} tone={(core.surplus ?? 0) < 0 ? "bad" : "good"} hint={<Indicator level={cashFlowIndicator(core.cashFlowMargin)} />} />
          <Stat label="Weekly spending allowance" value={money(budget?.weeklyAllowance)} hint={budget && budget.shortfall > 0 ? `Short ${money(budget.shortfall)} a month after savings and a ${(bufferRate * 100).toFixed(0)}% buffer` : `After savings, investing and a ${(bufferRate * 100).toFixed(0)}% buffer`} />
          <Stat label="Emergency coverage" value={monthsText(core.essentialObligations ? core.emergencySavings / core.essentialObligations : null)} hint={<Indicator level={emergencyIndicator(core.essentialObligations ? core.emergencySavings / core.essentialObligations : null)} />} />
          <Stat label="Debt-to-income" value={pctText(core.dti)} hint={<Indicator level={dtiIndicator(core.dti)} />} />
          <Stat label="Credit utilization" value={pctText(core.creditUtilization)} hint={core.utilizationPartial ? "Some cards are missing a limit" : undefined} />
          <Stat label="Net worth" value={money(core.netWorth)} />
        </dl>
        {split503020 && (
          <div className="mt-5 overflow-x-auto">
            <table className="w-full min-w-[440px] text-sm">
              <caption className="mb-2 text-left text-xs text-muted-foreground">50/30/20 comparison (a reference point, not a rule)</caption>
              <thead><tr className="border-b text-left text-xs text-muted-foreground"><th className="py-2 font-medium">Category</th><th className="py-2 text-right font-medium">Guide</th><th className="py-2 text-right font-medium">Yours</th><th className="py-2 text-right font-medium">Difference</th></tr></thead>
              <tbody>{split503020.map((r) => <tr key={r.key} className="border-b last:border-0"><td className="py-1.5">{r.label}</td><td className="py-1.5 text-right tabular-nums">{money(r.target)}</td><td className="py-1.5 text-right tabular-nums">{money(r.actual)}</td><td className="py-1.5 text-right tabular-nums">{money(r.variance)}</td></tr>)}</tbody>
            </table>
          </div>
        )}
      </Panel>
      <Panel title="Update your numbers" subtitle="Changes here update your live profile only. Your published snapshot never changes.">
        <div className="space-y-4">
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Section">
            {(["income", "expenses", "debts", "assets", "contributions"] as const).map((s) => (
              <button key={s} type="button" aria-pressed={section === s} onClick={() => setSection(s)} className={cn("min-h-9 rounded-full border px-3 text-sm capitalize", section === s ? "border-olive-700 bg-olive-700 text-white" : "bg-white hover:bg-sand-100")}>{s === "contributions" ? "Savings & goals" : s}</button>
            ))}
          </div>
          <DataSection section={section} value={data} onChange={setData} p="live" />
          <div className="space-y-3 border-t pt-4">
            <label className="flex items-start gap-2 text-sm"><Checkbox checked={consent} onCheckedChange={(v) => setConsent(!!v)} className="mt-0.5" />Save my financial profile to my account. I can delete it at any time.</label>
            <div className="flex flex-wrap gap-2">
              <Button onClick={save} disabled={!consent}>Save profile</Button>
              {profileData && <Button variant="ghost" onClick={() => setConfirmDelete(true)}><Trash2 /> Delete my profile</Button>}
            </div>
          </div>
        </div>
      </Panel>
      <Dialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <DialogContent>
          <DialogHeader><DialogTitle>Delete your financial profile?</DialogTitle><DialogDescription>This removes your live numbers. Published Financial Snapshots are kept under the retention policy.</DialogDescription></DialogHeader>
          <DialogFooter><Button variant="outline" onClick={() => setConfirmDelete(false)}>Keep it</Button><Button variant="destructive" onClick={() => { financialService.deleteLiveProfile(user.id); setData(emptyFinancialData()); setConsent(false); setConfirmDelete(false); toast.success("Profile deleted."); }}>Delete</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

/* ───────── Goals ───────── */
function GoalsTab({ user, data, published }: { user: AppUser; data?: FinancialData; published?: PublishedSnapshot }) {
  const [goals, setGoals] = useState(() => data?.goals ?? published?.goals ?? []);
  const designated = (data?.assets ?? []).reduce((n, a) => n + (a.reserves.other ?? 0) + (a.reserves.emergency ?? 0) + (a.reserves.pcs ?? 0) + (a.reserves.transition ?? 0), 0);
  const over = data ? goalOverallocation(goals.filter((g) => g.kind !== "debt"), designated) : 0;
  const save = () => {
    try { financialService.saveLiveProfile(user.id, { ...(data ?? published?.approvedInputs ?? emptyFinancialData()), goals }, { save: true, sharing: false }); toast.success("Goals saved."); } catch (e) { toast.error(e instanceof Error ? e.message : "Couldn't save."); }
  };
  return (
    <div className="space-y-6">
      <Panel title="Goal progress" action={<SourceTag kind="live" />}>
        {goals.length === 0 ? <p className="text-sm text-muted-foreground">No goals yet. Add one below.</p> : (
          <ul className="space-y-4">
            {goals.map((g) => {
              const months = g.targetDate ? Math.max(0, Math.round(daysBetween(localTodayISO(), g.targetDate) / 30.44)) : null;
              const debt = g.kind === "debt";
              const p = debt ? null : goalPlan({ target: g.target, designated: g.current, monthsToGoal: months, contribution: g.monthlyContribution });
              const progress = debt ? debtProgress(g.startingDebt ?? 0, g.current) : p!.progress;
              const vis = Math.min(100, Math.max(0, progress ?? 0));
              return (
                <li key={g.id} className="space-y-1.5">
                  <div className="flex flex-wrap justify-between gap-2 text-sm"><span className="font-medium text-olive-950">{g.name || "Untitled goal"}</span><span className="tabular-nums text-muted-foreground">{debt ? `${money(g.current)} left of ${money(g.startingDebt)}` : `${money(g.current)} of ${money(g.target)}`}</span></div>
                  <div className="h-2.5 overflow-hidden rounded-full bg-sand-200" role="progressbar" aria-valuenow={Math.round(vis)} aria-valuemin={0} aria-valuemax={100} aria-label={`${g.name} progress`}><div className="h-full rounded-full bg-olive-700" style={{ width: `${vis}%` }} /></div>
                  <p className="text-xs text-muted-foreground">
                    {pctText(progress, 0)} {debt ? "paid down" : "saved"}
                    {p && p.remaining > 0 && (p.monthlyTarget !== null ? ` · ${money(p.monthlyTarget)}/month to hit ${formatDate(g.targetDate!)}` : "")}
                    {p && p.remaining > 0 && (p.timeline !== null ? ` · about ${p.timeline} months at your current pace` : " · no monthly contribution set")}
                  </p>
                </li>
              );
            })}
          </ul>
        )}
        {over > 0 && <p className="mt-4 rounded-md bg-amber-50 p-3 text-sm text-amber-900">Your goals count {money(over)} more than you’ve set aside in savings. The same money can’t fund two goals.</p>}
      </Panel>
      <Panel title="Edit goals">
        <GoalRows goals={goals} onChange={setGoals} p="goals" />
        <Button className="mt-4" onClick={save}>Save goals</Button>
        <p className="mt-2 text-xs text-muted-foreground">Saving updates your live profile (with your consent). Goals in your published snapshot stay as reviewed.</p>
      </Panel>
    </div>
  );
}

/* ───────── Action plan ───────── */
function ActionsTab({ report, memberId }: { report?: PublishedSnapshot; memberId: string }) {
  const progress = useActionProgress();
  if (!report) return <Panel title="Action plan"><p className="text-sm text-muted-foreground">Your action plan appears here once your Financial Snapshot is published.</p></Panel>;
  const statusOf = (aid: string, fallback: ActionStatus) => progress.find((p) => p.id === `${report.id}:${aid}`)?.status ?? fallback;
  const completion = actionCompletion(report.actions.map((a) => statusOf(a.id, a.status)));
  return (
    <Panel title="Action plan" subtitle={`From your snapshot published ${formatDate(report.publishedAt)}. Deferred actions don't count against you.`} action={<span className="text-sm font-semibold tabular-nums text-olive-900">{completion === null ? "N/A" : `${Math.round(completion)}% complete`}</span>}>
      <ol className="space-y-3">
        {report.actions.map((a, i) => {
          const s = statusOf(a.id, a.status);
          return (
            <li key={a.id} className="flex flex-col gap-3 rounded-lg border bg-white p-4 sm:flex-row sm:items-start sm:justify-between">
              <div className="min-w-0">
                <p className="font-medium text-olive-950">{i + 1}. {a.title} {s === "completed" && <CheckCircle2 className="inline size-4 text-olive-700" aria-label="Completed" />}</p>
                {a.description && <p className="mt-1 text-sm text-muted-foreground">{a.description}</p>}
                <p className="mt-1 text-xs text-muted-foreground">{[`${a.priority[0].toUpperCase()}${a.priority.slice(1)} priority`, a.targetAmount ? `Target ${money(a.targetAmount)}` : null, a.targetDate ? `By ${formatDate(a.targetDate)}` : null].filter(Boolean).join(" · ")}</p>
              </div>
              <div className="w-full shrink-0 sm:w-44">
                <Label htmlFor={`act-${a.id}`} className="sr-only">Status for {a.title}</Label>
                <NativeSelect id={`act-${a.id}`} value={s} disabled={report.status !== "published"} onChange={(e) => { financialService.setActionStatus(memberId, report.id, a.id, e.target.value as ActionStatus); toast.success("Action updated."); }}>
                  {Object.entries(ACTION_STATUS_LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                </NativeSelect>
              </div>
            </li>
          );
        })}
      </ol>
    </Panel>
  );
}

/* ───────── Readiness timeline ───────── */
const MILESTONE_KIND: [TimelineMilestone["kind"], string][] = [["savings", "Savings"], ["debt", "Debt payoff"], ["purchase", "Major purchase"], ["deployment", "Deployment"], ["pcs", "PCS move"], ["separation", "Separation"], ["certification", "Certification"], ["employment", "Employment"], ["business", "Business"], ["retirement", "Retirement"]];

function TimelineTab({ user, data, cases, report }: { user: AppUser; data?: FinancialData; cases: ReturnType<typeof useMemberFinance>["cases"]; report?: PublishedSnapshot }) {
  const all = useMilestones();
  const mine = all.filter((m) => m.memberId === user.id);
  const [draft, setDraft] = useState({ title: "", kind: "savings" as TimelineMilestone["kind"], date: "", reminder: true });
  // Dates the member already gave us become read-only milestones, so nothing is entered twice.
  const derived = [
    ...(data?.military?.separationDate ? [{ id: "d-sep", title: "Expected separation", date: data.military.separationDate, kind: "separation" as const, source: "Your profile" }] : []),
    ...(data?.military?.pcsDate ? [{ id: "d-pcs", title: "Approximate PCS month", date: data.military.pcsDate, kind: "pcs" as const, source: "Your profile" }] : []),
    ...cases.filter((c) => ["requested", "confirmed"].includes(c.appointment.status)).map((c) => ({ id: `d-${c.id}`, title: `${assessmentInfo(c.assessmentType).label} appointment`, date: c.appointment.date, kind: "savings" as const, source: "Booking" })),
    ...(report?.actions ?? []).filter((a) => a.targetDate).map((a) => ({ id: `d-${a.id}`, title: a.title, date: a.targetDate!, kind: "savings" as const, source: "Action plan" })),
    ...(data?.goals ?? []).filter((g) => g.targetDate).map((g) => ({ id: `d-${g.id}`, title: `Goal: ${g.name}`, date: g.targetDate!, kind: "savings" as const, source: "Goals" })),
  ];
  const items = [
    ...mine.map((m) => ({ ...m, source: null as string | null })),
    ...derived.map((d) => ({ ...d, memberId: user.id, reminder: false, done: false })),
  ].sort((a, b) => a.date.localeCompare(b.date));
  const today = localTodayISO();
  const add = () => {
    try { financialService.saveMilestone({ ...draft, memberId: user.id, done: false }); setDraft({ title: "", kind: "savings", date: "", reminder: true }); toast.success("Milestone added."); } catch (e) { toast.error(e instanceof Error ? e.message : "Couldn't save."); }
  };
  return (
    <div className="space-y-6">
      <Panel title="Readiness timeline" subtitle="Key dates from your profile, bookings, action plan and goals, plus your own milestones.">
        {items.length === 0 ? <p className="text-sm text-muted-foreground">No milestones yet.</p> : (
          <ol className="relative space-y-4 border-l-2 border-sand-200 pl-5">
            {items.map((m) => (
              <li key={m.id} className="relative">
                <span className={cn("absolute -left-[27px] top-1 size-3 rounded-full border-2 border-white", m.done ? "bg-olive-700" : m.date < today ? "bg-amber-500" : "bg-sand-400")} aria-hidden />
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className={cn("font-medium text-olive-950", m.done && "line-through opacity-70")}>{m.title}</p>
                    <p className="text-xs text-muted-foreground">{formatDate(m.date)} · {MILESTONE_KIND.find(([k]) => k === m.kind)?.[1]}{m.source ? ` · from ${m.source}` : ""}{m.reminder ? " · reminder on" : ""}{!m.done && m.date < today ? " · past due" : ""}</p>
                  </div>
                  {!m.source && (
                    <div className="flex items-center gap-1">
                      <Button variant="ghost" size="sm" onClick={() => financialService.saveMilestone({ ...m, done: !m.done })}>{m.done ? "Undo" : "Mark done"}</Button>
                      <Button variant="ghost" size="icon-sm" aria-label={m.reminder ? `Turn off reminder for ${m.title}` : `Remind me about ${m.title}`} onClick={() => financialService.saveMilestone({ ...m, reminder: !m.reminder })}><Bell className={m.reminder ? "fill-current" : undefined} /></Button>
                      <Button variant="ghost" size="icon-sm" aria-label={`Remove ${m.title}`} onClick={() => financialService.removeMilestone(m.id, user.id)}><Trash2 /></Button>
                    </div>
                  )}
                </div>
              </li>
            ))}
          </ol>
        )}
      </Panel>
      <Panel title="Add a milestone">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="space-y-1.5 lg:col-span-2"><Label htmlFor="ms-t" className="text-sm font-medium">Milestone</Label><Input id="ms-t" value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} placeholder="e.g. Finish Security+ certification" /></div>
          <div className="space-y-1.5"><Label htmlFor="ms-k" className="text-sm font-medium">Type</Label><NativeSelect id="ms-k" value={draft.kind} onChange={(e) => setDraft({ ...draft, kind: e.target.value as TimelineMilestone["kind"] })}>{MILESTONE_KIND.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</NativeSelect></div>
          <div className="space-y-1.5"><Label htmlFor="ms-d" className="text-sm font-medium">Date</Label><Input id="ms-d" type="date" value={draft.date} onChange={(e) => setDraft({ ...draft, date: e.target.value })} /></div>
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-4">
          <label className="flex items-center gap-2 text-sm"><Checkbox checked={draft.reminder} onCheckedChange={(v) => setDraft({ ...draft, reminder: !!v })} />Remind me</label>
          <Button onClick={add}><Plus /> Add milestone</Button>
        </div>
        <p className="mt-2 text-xs text-muted-foreground">Reminders are saved with the milestone. Sending them by email needs the notification service (not connected in this demo).</p>
      </Panel>
    </div>
  );
}

/* ───────── History ───────── */
function HistoryTab({ reports, live }: { reports: PublishedSnapshot[]; live?: ReturnType<typeof useMemberFinance>["profile"] }) {
  const points: (HistoryPoint & { id: string; kind: "published" | "live" })[] = [
    ...(live ? [{ ...historyPoint("Today (live)", live.updatedAt, live.data), id: "live", kind: "live" as const }] : []),
    ...reports.map((r) => ({ ...historyPoint(`${formatDate(r.publishedAt)} snapshot${r.status === "superseded" ? " (replaced)" : ""}`, r.publishedAt, r.approvedInputs), id: r.id, kind: "published" as const })),
  ];
  const [curId, setCur] = useState(points[0]?.id ?? "");
  const [prevId, setPrev] = useState(points[1]?.id ?? "");
  if (points.length < 2) return <Panel title="History"><p className="text-sm text-muted-foreground">History comparisons appear once you have two snapshots, or a snapshot and a live profile.</p></Panel>;
  const cur = points.find((p) => p.id === curId) ?? points[0];
  const prev = points.find((p) => p.id === prevId) ?? points[1];
  const cmp = compareHistory(cur, prev);
  const rows: [string, number | null, number | null, { dollar: number | null; percent: number | null } | null, boolean][] = [
    ["Take-home income", cur.income, prev.income, cmp.income, true],
    ["Expenses + debt payments", cur.expenses, prev.expenses, cmp.expenses, false],
    ["Monthly surplus", cur.surplus, prev.surplus, cmp.surplus, true],
    ["Total debt", cur.debt, prev.debt, cmp.debt, false],
    ["Cash savings", cur.savings, prev.savings, cmp.savings, true],
    ["Investments", cur.investments, prev.investments, cmp.investments, true],
    ["Net worth", cur.netWorth, prev.netWorth, cmp.netWorth, true],
  ];
  return (
    <Panel title="Compare over time" subtitle="Published snapshots are staff-reviewed; the live profile is your own update.">
      <div className="mb-4 grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5"><Label htmlFor="h-cur" className="text-sm font-medium">Compare</Label><NativeSelect id="h-cur" value={cur.id} onChange={(e) => setCur(e.target.value)}>{points.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}</NativeSelect></div>
        <div className="space-y-1.5"><Label htmlFor="h-prev" className="text-sm font-medium">With</Label><NativeSelect id="h-prev" value={prev.id} onChange={(e) => setPrev(e.target.value)}>{points.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}</NativeSelect></div>
      </div>
      <div className="mb-3 flex flex-wrap gap-2"><SourceTag kind={cur.kind} /><span className="text-xs text-muted-foreground self-center">vs</span><SourceTag kind={prev.kind} /></div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[520px] text-sm">
          <thead><tr className="border-b text-left text-xs text-muted-foreground"><th className="py-2 font-medium">Measure</th><th className="py-2 text-right font-medium">{prev.label}</th><th className="py-2 text-right font-medium">{cur.label}</th><th className="py-2 text-right font-medium">Change</th></tr></thead>
          <tbody>
            {rows.map(([label, c, p, ch, upGood]) => {
              const good = ch?.dollar == null || ch.dollar === 0 ? null : (ch.dollar > 0) === upGood;
              return (
                <tr key={label} className="border-b last:border-0">
                  <td className="py-2">{label}</td>
                  <td className="py-2 text-right tabular-nums">{money(p)}</td>
                  <td className="py-2 text-right tabular-nums">{money(c)}</td>
                  <td className={cn("py-2 text-right tabular-nums", good === true && "text-olive-800", good === false && "text-red-700")}>{ch?.dollar == null ? "N/A" : `${ch.dollar > 0 ? "+" : ""}${money(ch.dollar)}`}{ch?.percent != null && <span className="ml-1 text-xs">({ch.percent > 0 ? "+" : ""}{ch.percent.toFixed(1)}%)</span>}</td>
                </tr>
              );
            })}
            <tr><td className="py-2">Debt-to-income</td><td className="py-2 text-right tabular-nums">{pctText(prev.dti)}</td><td className="py-2 text-right tabular-nums">{pctText(cur.dti)}</td><td className="py-2 text-right tabular-nums">{cmp.dti === null ? "N/A" : `${cmp.dti > 0 ? "+" : ""}${cmp.dti.toFixed(1)} pts`}</td></tr>
          </tbody>
        </table>
      </div>
      {cmp.debtReduction > 0 && <p className="mt-3 text-sm text-olive-800">You’ve paid down {money(cmp.debtReduction)} of debt between these two points.</p>}
    </Panel>
  );
}
