"use client";

/**
 * Staff Financial Snapshot workspace (spec Steps 13–15). Staff verify the member's inputs (each change needs a
 * reason and is kept as a revision), review the calculated results, write findings and a three-action plan,
 * preview, then Publish Financial Snapshot. Plan fields autosave; publishing is idempotent and PDF/notification
 * delivery runs separately so a delivery failure never undoes a publication.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft, CheckCircle2, Eye, Loader2, Plus, RotateCw, Send, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { AccessDenied } from "@/components/auth/access-gate";
import { PageHeader } from "@/components/admin/page-header";
import { Panel } from "@/components/dashboard/panel";
import { Button, buttonVariants } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { CaseStatus } from "@/components/financial/booking";
import { DataSection, SECTION_LABEL, sectionsFor, type SectionId } from "@/components/financial/data-editor";
import { Indicator, NumField, RateField, Stat, money, monthsText, pctText } from "@/components/financial/format";
import { SnapshotReport, type ReportView } from "@/components/financial/snapshot-report";
import { AGENDA, ALL_MODULES, DISCLOSURES, MODULE_LABEL, assessmentInfo } from "@/features/financial/assessments";
import { CALCULATION_VERSION } from "@/features/financial/engine";
import { useFinancialCases, useFinancialSettings, usePublishedSnapshots } from "@/features/financial/hooks";
import { diffInputs } from "@/features/financial/revisions";
import { SCENARIO_LABEL, computeSnapshot, hasMilitary, missingFields, publishIssues } from "@/features/financial/snapshot";
import { useResources } from "@/features/resources/hooks";
import { useSession } from "@/hooks/use-session";
import { useStore } from "@/hooks/use-store";
import { formatDate, formatTime } from "@/lib/date";
import { hasPermission, isAdmin, isBackOffice } from "@/lib/permissions";
import { newId } from "@/lib/slug";
import { cn } from "@/lib/utils";
import { canOpenCase, financialService } from "@/services/financial-service";
import { userStore } from "@/services/user-service";
import type { ActionItem, AppUser, FinancialModule, Finding, ScenarioKind, SnapshotCase, SnapshotDraft, StaffTarget } from "@/types";

const errMsg = (e: unknown) => (e instanceof Error ? e.message : "Something went wrong.");
type PlanKey = "findings" | "actions" | "scenarios" | "targets" | "resources" | "memberNotes" | "internalNotes" | "agendaDone" | "assumptions";

export function CaseWorkspace({ id }: { id: string }) {
  const user = useSession();
  const cases = useFinancialCases();
  const c = cases.find((x) => x.id === id);
  if (!user) return null;
  if (!c) return <Panel title="Case not found"><p className="text-sm text-muted-foreground">This case doesn’t exist or was removed.</p><Link href="/admin/financial" className={cn(buttonVariants({ variant: "outline" }), "mt-4")}>Back to cases</Link></Panel>;
  if (!canOpenCase(user, c)) return <AccessDenied state="forbidden-permission" pathname={`/admin/financial/${id}`} />;
  return <Workspace key={c.id} c={c} user={user} />;
}

function Workspace({ c, user }: { c: SnapshotCase; user: AppUser }) {
  const users = useStore(userStore);
  const member = users.find((u) => u.id === c.memberId);
  const published = usePublishedSnapshots();
  const settings = useFinancialSettings();
  const can = (p: Parameters<typeof hasPermission>[1]) => isAdmin(user) || hasPermission(user, p);
  const history = published.filter((p) => p.memberId === c.memberId).sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
  const staffList = users.filter((u) => isBackOffice(u) && (u.role === "admin" || u.permissions.includes("financial.view")));
  const [minutes, setMinutes] = useState<number | null>(c.appointment.minutes ?? settings.appointmentMinutes);

  const act = (fn: () => unknown, ok: string) => { try { fn(); toast.success(ok); } catch (e) { toast.error(errMsg(e)); } };

  return (
    <>
      <Link href="/admin/financial" className="mb-3 inline-flex items-center gap-1 text-sm text-olive-800 hover:underline"><ArrowLeft className="size-4" /> All cases</Link>
      <PageHeader title={`${member?.name ?? c.memberId} — ${assessmentInfo(c.assessmentType).label}`} description={`${formatDate(c.appointment.date)} · ${formatTime(c.appointment.time)} · ${settings.appointmentMinutes}-minute appointment${c.concerns.length ? ` · Concerns: ${c.concerns.join(", ")}` : ""}`} />
      <div className="space-y-6">
        <Panel title="Case status">
          <div className="space-y-4">
            <CaseStatus c={c} />
            <div className="flex flex-wrap items-end gap-3">
              <div className="min-w-56 space-y-1.5">
                <Label htmlFor="cw-staff" className="text-sm font-medium">Assigned staff</Label>
                <NativeSelect id="cw-staff" value={c.assignedStaffId ?? ""} disabled={!isAdmin(user) && !can("financial.view_all")} onChange={(e) => act(() => financialService.assign(c.id, e.target.value || undefined, user), "Assignment updated.")}>
                  <option value="">Unassigned</option>{staffList.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                </NativeSelect>
              </div>
              {c.appointment.status === "requested" && <Button variant="outline" onClick={() => act(() => financialService.setAppointment(c.id, "confirmed", null, user), "Appointment confirmed.")}>Confirm appointment</Button>}
              {["requested", "confirmed"].includes(c.appointment.status) && (
                <>
                  <div className="w-36"><NumField id="cw-min" label="Meeting minutes" value={minutes} onChange={setMinutes} /></div>
                  <Button variant="outline" onClick={() => act(() => financialService.setAppointment(c.id, "completed", minutes, user), "Marked completed.")}><CheckCircle2 /> Mark completed</Button>
                  <Button variant="ghost" onClick={() => act(() => financialService.setAppointment(c.id, "no_show", null, user), "Marked no-show.")}>No-show</Button>
                </>
              )}
            </div>
            <details className="text-sm"><summary className="cursor-pointer text-muted-foreground">Activity ({c.appointment.history.length})</summary>
              <ol className="mt-2 space-y-1">{c.appointment.history.map((h, i) => <li key={i} className="text-xs text-muted-foreground">{formatDate(h.at)} — {h.text}</li>)}</ol>
            </details>
          </div>
        </Panel>

        {!c.draft ? (
          <Panel title="Draft">
            {c.questionnaire.status === "submitted" ? null : <p className="mb-3 text-sm text-muted-foreground">The member hasn’t submitted the questionnaire yet ({c.questionnaire.status.replace("_", " ")}). A draft is created automatically when they do.</p>}
            {can("financial.drafts") ? <Button onClick={() => act(() => financialService.startDraft(c.id, user), "Draft created.")}>Start draft from current answers</Button> : <p className="text-sm text-muted-foreground">You don’t have permission to create drafts.</p>}
          </Panel>
        ) : <DraftEditor c={c} draft={c.draft} user={user} can={can} />}

        <Panel title="Previous reports for this member">
          {history.length === 0 ? <p className="text-sm text-muted-foreground">None yet.</p> : (
            <ul className="space-y-2 text-sm">{history.map((h) => (
              <li key={h.id} className="flex flex-wrap items-center justify-between gap-2 border-b pb-2 last:border-0">
                <span>{formatDate(h.publishedAt)} · {assessmentInfo(h.assessmentType).label} · v{h.version} · <span className="capitalize">{h.status}</span>{h.revisionReason ? ` — “${h.revisionReason}”` : ""}</span>
                <span className="flex gap-2">
                  {can("financial.export") && <Link href={`/financial-report/${h.id}`} target="_blank" className={buttonVariants({ variant: "outline", size: "sm" })}>PDF</Link>}
                  {h.status === "published" && can("financial.publish") && <Button variant="ghost" size="sm" onClick={() => act(() => financialService.archive(h.id, user), "Report archived.")}>Archive</Button>}
                </span>
              </li>
            ))}</ul>
          )}
        </Panel>
      </div>
    </>
  );
}

function DraftEditor({ c, draft, user, can }: { c: SnapshotCase; draft: SnapshotDraft; user: AppUser; can: (p: Parameters<typeof hasPermission>[1]) => boolean }) {
  const settings = useFinancialSettings();
  const resources = useResources();
  const [plan, setPlan] = useState<Pick<SnapshotDraft, PlanKey>>(() => pick(draft));
  const dirty = useRef(new Set<PlanKey>());
  const [saveState, setSaveState] = useState<"saved" | "saving" | "error">("saved");
  const [inputs, setInputs] = useState(draft.inputs);
  const [reason, setReason] = useState("");
  const [section, setSection] = useState<SectionId>("income");
  const [preview, setPreview] = useState(false);
  const [revisionReason, setRevisionReason] = useState("");
  const [simulateFailure, setSimulateFailure] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const changes = useMemo(() => diffInputs(draft.inputs, inputs), [draft.inputs, inputs]);
  const results = useMemo(() => computeSnapshot(draft.inputs, plan.assumptions, settings.thresholds, c.modules), [draft.inputs, plan.assumptions, settings.thresholds, c.modules]);
  const missing = missingFields(draft.inputs, c.assessmentType);
  const issues = publishIssues({ ...draft, ...plan });
  const isPublished = c.report.status === "published";

  // Autosave plan fields ~0.8s after the last change. Only changed fields are sent, so permission checks apply per field.
  const update = <K extends PlanKey>(k: K, v: SnapshotDraft[K]) => { dirty.current.add(k); setPlan((p) => ({ ...p, [k]: v })); setSaveState("saving"); };
  useEffect(() => {
    if (dirty.current.size === 0) return;
    const t = setTimeout(() => {
      const patch = Object.fromEntries([...dirty.current].map((k) => [k, plan[k]])) as Partial<SnapshotDraft>;
      try { financialService.saveDraft(c.id, patch, user); dirty.current.clear(); setSaveState("saved"); } catch (e) { setSaveState("error"); toast.error(errMsg(e)); }
    }, 800);
    return () => clearTimeout(t);
  }, [plan, c.id, user]);

  const saveInputs = () => {
    if (!reason.trim()) return toast.error("Give a reason for these changes.");
    try { financialService.saveDraft(c.id, { inputs }, user, changes.map((x) => ({ ...x, reason }))); setReason(""); toast.success(`${changes.length} change${changes.length === 1 ? "" : "s"} saved with your reason.`); } catch (e) { toast.error(errMsg(e)); }
  };

  const view: ReportView = {
    assessmentType: c.assessmentType, appointmentDate: c.appointment.date, staffName: user.name, results, findings: plan.findings.filter((f) => f.text.trim()), actions: plan.actions.filter((a) => a.title.trim()),
    goals: draft.inputs.goals, resources: plan.resources, memberNotes: plan.memberNotes, targets: plan.targets, scenarios: plan.scenarios, disclosures: DISCLOSURES, assumptions: plan.assumptions,
    calculationVersion: CALCULATION_VERSION, assumptionVersion: draft.assumptionVersion,
  };

  const publish = async () => {
    setBusy("publish");
    try {
      const snap = await financialService.publish(c.id, user, { revisionReason });
      toast.success(snap.version > 1 ? `Revision ${snap.version} published.` : "Financial Snapshot published to the member.");
      setRevisionReason("");
      setPreview(false);
      // Delivery runs after publication and can fail independently.
      await financialService.deliver(c.id, ["pdf", "notification"], simulateFailure);
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setBusy(null);
    }
  };
  const retry = async () => {
    setBusy("retry");
    const failed = (["pdf", "notification"] as const).filter((k) => c.delivery[k] === "failed" || c.delivery[k] === "pending");
    try { await financialService.deliver(c.id, failed, simulateFailure); toast.success("Delivery retried."); } catch (e) { toast.error(errMsg(e)); } finally { setBusy(null); }
  };

  const sections = sectionsFor(c.assessmentType, hasMilitary(inputs) || assessmentInfo(c.assessmentType).military);

  return (
    <>
      <div className="sticky top-2 z-10 flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-white p-3 shadow-card">
        <p className="text-sm" role="status" aria-live="polite">
          {saveState === "saving" ? <span className="text-muted-foreground"><Loader2 className="mr-1 inline size-3.5 animate-spin" />Saving…</span> : saveState === "error" ? <span className="text-red-700">Not saved — check permissions</span> : <span className="text-muted-foreground">Draft saved {formatTime(draft.savedAt.slice(11, 16))} UTC</span>}
          {issues.length > 0 && <span className="ml-3 text-amber-800">{issues.length} item{issues.length === 1 ? "" : "s"} before publishing</span>}
        </p>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => setPreview(true)}><Eye /> Preview</Button>
        </div>
      </div>

      <Tabs defaultValue="inputs">
        <div className="-mx-1 overflow-x-auto px-1"><TabsList className="!h-auto w-max p-1">
          {[["inputs", "Verify inputs"], ["results", "Results"], ["plan", "Findings & plan"], ["notes", "Notes"], ["setup", "Modules & assumptions"], ["agenda", "40-min agenda"], ["revisions", `Revisions (${draft.revisions.length})`], ["publish", "Publish"]].map(([v, l]) => <TabsTrigger key={v} value={v} className="h-9 px-3">{l}</TabsTrigger>)}
        </TabsList></div>

        <TabsContent value="inputs">
          <Panel title="Verify the member's inputs" subtitle="Original answers stay on record. Every change you save needs a reason and is shown in Revisions.">
            <div className="space-y-4">
              {missing.length > 0 && <p className="rounded-md bg-amber-50 p-3 text-sm text-amber-900"><span className="font-semibold">Missing:</span> {missing.join(", ")}</p>}
              <div className="flex flex-wrap gap-1.5">{sections.map((s) => <button key={s} type="button" aria-pressed={section === s} onClick={() => setSection(s)} className={cn("min-h-9 rounded-full border px-3 text-sm", section === s ? "border-olive-700 bg-olive-700 text-white" : "bg-white hover:bg-sand-100")}>{SECTION_LABEL[s]}</button>)}</div>
              <fieldset disabled={!can("financial.drafts")}><DataSection section={section} value={inputs} onChange={setInputs} p="ws" type={c.assessmentType} /></fieldset>
              {changes.length > 0 && (
                <div className="space-y-3 rounded-lg border bg-sand-50 p-4">
                  <p className="text-sm font-semibold">{changes.length} unsaved change{changes.length === 1 ? "" : "s"}</p>
                  <ul className="max-h-48 space-y-1 overflow-y-auto text-xs">{changes.map((x) => <li key={x.path}><span className="font-medium">{x.label}:</span> {x.original} → {x.revised}</li>)}</ul>
                  <div className="space-y-1.5"><Label htmlFor="ws-reason" className="text-sm font-medium">Reason for change (required)</Label><Input id="ws-reason" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Confirmed with member from LES during appointment" /></div>
                  <div className="flex gap-2"><Button onClick={saveInputs}>Save changes</Button><Button variant="ghost" onClick={() => setInputs(draft.inputs)}>Discard</Button></div>
                </div>
              )}
            </div>
          </Panel>
        </TabsContent>

        <TabsContent value="results" className="space-y-4">
          <Panel title="Calculated results" subtitle={`Staff-only draft. Calculation ${CALCULATION_VERSION}, assumptions v${draft.assumptionVersion}. Uses saved inputs.`}>
            <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <Stat label="Take-home (N)" value={money(results.core.N)} />
              <Stat label="Gross (G)" value={money(results.core.G)} />
              <Stat label="Surplus" value={money(results.core.surplus)} hint={<Indicator level={results.indicators.cashFlow} />} />
              <Stat label="Cash-flow margin" value={pctText(results.core.cashFlowMargin)} />
              <Stat label="Emergency coverage" value={monthsText(results.indicators.emergencyMonths)} hint={<Indicator level={results.indicators.emergency} />} />
              <Stat label="DTI" value={pctText(results.core.dti)} hint={<Indicator level={results.indicators.dti} />} />
              <Stat label="Net worth" value={money(results.core.netWorth)} />
              <Stat label="Credit utilization" value={pctText(results.core.creditUtilization)} hint={results.core.utilizationPartial ? "Partial: some limits missing" : undefined} />
            </dl>
            {results.flags.length > 0 && <ul className="mt-4 list-disc space-y-1 pl-5 text-sm text-amber-900">{results.flags.map((f) => <li key={f}>{f}</li>)}</ul>}
          </Panel>
          <div className="rounded-lg border bg-card p-5 shadow-card"><SnapshotReport report={view} preview /></div>
        </TabsContent>

        <TabsContent value="plan" className="space-y-4">
          <Panel title="Scenarios">
            <div className="flex flex-wrap gap-3">{(Object.keys(SCENARIO_LABEL) as ScenarioKind[]).map((s) => <label key={s} className="flex items-center gap-2 text-sm"><Checkbox checked={plan.scenarios.includes(s)} onCheckedChange={(v) => update("scenarios", v ? [...plan.scenarios, s] : plan.scenarios.filter((x) => x !== s))} />{SCENARIO_LABEL[s]}</label>)}</div>
          </Panel>
          <Panel title="Staff findings" subtitle="Plain-language observations the member will see.">
            <ListEditor<Finding> items={plan.findings} onChange={(v) => update("findings", v)} make={() => ({ id: newId("fnd"), text: "", tone: "info" })} addLabel="Add finding"
              render={(f, set) => <div className="grid gap-2 sm:grid-cols-[1fr_10rem]"><Textarea aria-label="Finding" value={f.text} onChange={(e) => set({ text: e.target.value })} rows={2} /><NativeSelect aria-label="Tone" value={f.tone} onChange={(e) => set({ tone: e.target.value as Finding["tone"] })}><option value="priority">Priority</option><option value="attention">Needs attention</option><option value="positive">Strength</option><option value="info">Info</option></NativeSelect></div>} />
          </Panel>
          <Panel title="Action plan" subtitle={`Three actions for the next ${settings.actionPlanDays} days.${!can("financial.goals") ? " (read-only: needs “Manage goals & action plans”)" : ""}`}>
            <fieldset disabled={!can("financial.goals")}>
              <ListEditor<ActionItem> items={plan.actions} onChange={(v) => update("actions", v)} addLabel="Add action" max={3}
                make={() => ({ id: newId("act"), title: "", description: "", priority: "high", targetAmount: null, status: "not_started" })}
                render={(a, set) => (
                  <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                    <Input aria-label="Action" className="lg:col-span-2" value={a.title} onChange={(e) => set({ title: e.target.value })} placeholder="Action" />
                    <NativeSelect aria-label="Priority" value={a.priority} onChange={(e) => set({ priority: e.target.value as ActionItem["priority"] })}><option value="high">High</option><option value="medium">Medium</option><option value="low">Low</option></NativeSelect>
                    <Input aria-label="Target date" type="date" value={a.targetDate ?? ""} onChange={(e) => set({ targetDate: e.target.value || undefined })} />
                    <Textarea aria-label="Why and how" className="sm:col-span-2 lg:col-span-3" rows={2} value={a.description} onChange={(e) => set({ description: e.target.value })} placeholder="Why it matters and how to do it" />
                    <Input aria-label="Target amount" type="number" value={a.targetAmount ?? ""} onChange={(e) => set({ targetAmount: e.target.value === "" ? null : Number(e.target.value) })} placeholder="Amount (optional)" />
                  </div>
                )} />
            </fieldset>
          </Panel>
          <Panel title="Staff-proposed targets" subtitle={can("financial.assumptions") ? "Shown to the member as staff proposals." : "Read-only: needs “Change planning assumptions”."}>
            <fieldset disabled={!can("financial.assumptions")}>
              <ListEditor<StaffTarget> items={plan.targets} onChange={(v) => update("targets", v)} addLabel="Add target" make={() => ({ id: newId("tgt"), label: "", value: 0, note: "" })}
                render={(t, set) => <div className="grid gap-2 sm:grid-cols-3"><Input aria-label="Target" value={t.label} onChange={(e) => set({ label: e.target.value })} placeholder="e.g. Monthly emergency savings" /><Input aria-label="Amount" type="number" value={t.value} onChange={(e) => set({ value: Number(e.target.value) })} /><Input aria-label="Note" value={t.note} onChange={(e) => set({ note: e.target.value })} placeholder="Note" /></div>} />
            </fieldset>
          </Panel>
          <Panel title="Recommended resources">
            <div className="flex flex-wrap gap-2">
              {resources.filter((r) => r.kind === "financial-tool" || r.kind === "financial-education").map((r) => {
                const on = plan.resources.includes(r.title);
                return <button key={r.id} type="button" aria-pressed={on} onClick={() => update("resources", on ? plan.resources.filter((x) => x !== r.title) : [...plan.resources, r.title])} className={cn("min-h-9 rounded-full border px-3 text-sm", on ? "border-olive-700 bg-olive-700 text-white" : "bg-white hover:bg-sand-100")}>{r.title}</button>;
              })}
            </div>
          </Panel>
        </TabsContent>

        <TabsContent value="notes" className="space-y-4">
          <Panel title="Notes for the member" subtitle="Published with the snapshot."><Textarea aria-label="Notes for the member" rows={5} value={plan.memberNotes} onChange={(e) => update("memberNotes", e.target.value)} /></Panel>
          {can("financial.internal_notes") ? (
            <Panel title="Internal notes" subtitle="Confidential. Never published or shown to the member."><Textarea aria-label="Internal notes" rows={5} className="border-amber-300 bg-amber-50/40" value={plan.internalNotes} onChange={(e) => update("internalNotes", e.target.value)} /></Panel>
          ) : <p className="text-sm text-muted-foreground">Internal notes are hidden — you don’t have “View internal notes”.</p>}
        </TabsContent>

        <TabsContent value="setup" className="space-y-4">
          <Panel title="Modules" subtitle="Add or remove calculation modules for this case.">
            <fieldset disabled={!can("financial.drafts")} className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {ALL_MODULES.map((m: FinancialModule) => <label key={m} className="flex items-center gap-2 text-sm"><Checkbox checked={c.modules.includes(m)} onCheckedChange={(v) => { try { financialService.setModules(c.id, v ? [...c.modules, m] : c.modules.filter((x) => x !== m), user); } catch (e) { toast.error(errMsg(e)); } }} />{MODULE_LABEL[m]}</label>)}
            </fieldset>
          </Panel>
          <Panel title="Planning assumptions for this case" subtitle={can("financial.assumptions") ? `Started from settings v${draft.assumptionVersion}.` : "Read-only: needs “Change planning assumptions”."}>
            <fieldset disabled={!can("financial.assumptions")} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <RateField id="wa-buf" label="Budget buffer" value={plan.assumptions.bufferRate} onChange={(v) => update("assumptions", { ...plan.assumptions, bufferRate: v ?? 0 })} />
              <NumField id="wa-em" label="Emergency target (months)" value={plan.assumptions.emergencyMonths} onChange={(v) => update("assumptions", { ...plan.assumptions, emergencyMonths: v ?? 0 })} />
              <RateField id="wa-mr" label="Mortgage rate" value={plan.assumptions.mortgageRate} onChange={(v) => update("assumptions", { ...plan.assumptions, mortgageRate: v ?? 0 })} />
              <RateField id="wa-vr" label="Vehicle rate" value={plan.assumptions.vehicleRate} onChange={(v) => update("assumptions", { ...plan.assumptions, vehicleRate: v ?? 0 })} />
              <RateField id="wa-inf" label="Inflation" value={plan.assumptions.inflation} onChange={(v) => update("assumptions", { ...plan.assumptions, inflation: v ?? 0 })} />
              <RateField id="wa-wr" label="Withdrawal rate" value={plan.assumptions.withdrawalRate} onChange={(v) => update("assumptions", { ...plan.assumptions, withdrawalRate: v ?? 0 })} />
              <RateField id="wa-tax" label="Effective tax rate" value={plan.assumptions.effectiveTaxRate} onChange={(v) => update("assumptions", { ...plan.assumptions, effectiveTaxRate: v ?? 0 })} />
            </fieldset>
          </Panel>
        </TabsContent>

        <TabsContent value="agenda">
          <Panel title={`${settings.appointmentMinutes}-minute appointment agenda`}>
            <ol className="space-y-2">{AGENDA.map((a) => (
              <li key={a.id}><label className="flex items-center gap-3 rounded-md border bg-white p-3 text-sm"><Checkbox checked={plan.agendaDone.includes(a.id)} onCheckedChange={(v) => update("agendaDone", v ? [...plan.agendaDone, a.id] : plan.agendaDone.filter((x) => x !== a.id))} /><span className="w-16 shrink-0 tabular-nums text-muted-foreground">{a.minutes} min</span><span className={cn(plan.agendaDone.includes(a.id) && "line-through opacity-70")}>{a.label}</span></label></li>
            ))}</ol>
          </Panel>
        </TabsContent>

        <TabsContent value="revisions">
          <Panel title="Input revisions" subtitle="Original value, revised value, reason, staff member, time and assumption version.">
            {draft.revisions.length === 0 ? <p className="text-sm text-muted-foreground">No changes to the member’s answers yet.</p> : (
              <div className="overflow-x-auto"><table className="w-full min-w-[720px] text-sm">
                <thead><tr className="border-b text-left text-xs text-muted-foreground"><th className="py-2 pr-3 font-medium">Field</th><th className="py-2 pr-3 font-medium">Original</th><th className="py-2 pr-3 font-medium">Revised</th><th className="py-2 pr-3 font-medium">Reason</th><th className="py-2 font-medium">By</th></tr></thead>
                <tbody>{[...draft.revisions].reverse().map((r) => <tr key={r.id} className="border-b last:border-0"><td className="py-2 pr-3">{r.label}</td><td className="py-2 pr-3 tabular-nums">{r.original}</td><td className="py-2 pr-3 tabular-nums">{r.revised}</td><td className="py-2 pr-3">{r.reason}</td><td className="py-2 text-xs text-muted-foreground">{r.staffName}<br />{formatDate(r.at)} · v{r.assumptionVersion}</td></tr>)}</tbody>
              </table></div>
            )}
          </Panel>
        </TabsContent>

        <TabsContent value="publish">
          <Panel title="Publish Financial Snapshot" subtitle="Publishing creates an immutable, versioned report on the member's Financial Tools page.">
            <div className="space-y-4">
              {issues.length > 0 ? <ul className="list-disc space-y-1 pl-5 text-sm text-amber-900">{issues.map((i) => <li key={i}>{i}</li>)}</ul> : <p className="text-sm text-olive-800"><CheckCircle2 className="mr-1 inline size-4" />Ready to publish.</p>}
              {isPublished && <div className="space-y-1.5"><Label htmlFor="ws-rev" className="text-sm font-medium">Reason for revision (required — a new version replaces the current one)</Label><Input id="ws-rev" value={revisionReason} onChange={(e) => setRevisionReason(e.target.value)} /></div>}
              <label className="flex items-center gap-2 text-sm text-muted-foreground"><Checkbox checked={simulateFailure} onCheckedChange={(v) => setSimulateFailure(!!v)} />Demo: simulate a PDF / notification failure</label>
              <div className="flex flex-wrap gap-2">
                <Button variant="outline" onClick={() => setPreview(true)}><Eye /> Preview</Button>
                {can("financial.publish") ? <Button disabled={issues.length > 0 || saveState !== "saved" || !!busy || (isPublished && !revisionReason.trim())} onClick={publish}>{busy === "publish" ? <Loader2 className="animate-spin" /> : <Send />} {isPublished ? "Publish revision" : "Publish Financial Snapshot"}</Button> : <p className="text-sm text-muted-foreground">You don’t have permission to publish.</p>}
              </div>
              {c.report.publishedId && (
                <div className="rounded-lg border bg-sand-50 p-4 text-sm">
                  <p className="font-semibold">Delivery</p>
                  <p className="mt-1">PDF: <DeliveryText s={c.delivery.pdf} /> · Member notification: <DeliveryText s={c.delivery.notification} /> · Attempts: {c.delivery.attempts}</p>
                  <p className="mt-1 text-xs text-muted-foreground">The report stays published even if delivery fails.</p>
                  {(c.delivery.pdf === "failed" || c.delivery.notification === "failed" || c.delivery.pdf === "pending" || c.delivery.notification === "pending") && <Button className="mt-3" size="sm" variant="outline" disabled={!!busy} onClick={retry}>{busy === "retry" ? <Loader2 className="animate-spin" /> : <RotateCw />} Retry delivery</Button>}
                </div>
              )}
            </div>
          </Panel>
        </TabsContent>
      </Tabs>

      <Sheet open={preview} onOpenChange={setPreview}>
        <SheetContent side="right" className="w-full overflow-y-auto data-[side=right]:sm:max-w-3xl">
          <SheetHeader><SheetTitle>Member preview</SheetTitle><SheetDescription>Exactly what the member will see. Internal notes are not included.</SheetDescription></SheetHeader>
          <div className="px-4 pb-8"><SnapshotReport report={view} preview /></div>
        </SheetContent>
      </Sheet>
    </>
  );
}

function DeliveryText({ s }: { s: SnapshotCase["delivery"]["pdf"] }) {
  return <span className={cn("font-medium", s === "failed" ? "text-red-700" : s === "sent" ? "text-olive-800" : "text-muted-foreground")}>{s === "not_started" ? "Not started" : s[0].toUpperCase() + s.slice(1)}</span>;
}

function pick(d: SnapshotDraft): Pick<SnapshotDraft, PlanKey> {
  const { findings, actions, scenarios, targets, resources, memberNotes, internalNotes, agendaDone, assumptions } = d;
  return { findings, actions, scenarios, targets, resources, memberNotes, internalNotes, agendaDone, assumptions };
}

function ListEditor<T extends { id: string }>({ items, onChange, make, render, addLabel, max }: { items: T[]; onChange: (v: T[]) => void; make: () => T; render: (item: T, set: (patch: Partial<T>) => void) => React.ReactNode; addLabel: string; max?: number }) {
  return (
    <div className="space-y-3">
      {items.map((item, i) => (
        <div key={item.id} className="flex gap-2 rounded-lg border bg-white p-3">
          <span className="mt-2 w-5 shrink-0 text-sm tabular-nums text-muted-foreground">{i + 1}.</span>
          <div className="min-w-0 flex-1">{render(item, (patch) => onChange(items.map((x) => (x.id === item.id ? { ...x, ...patch } : x))))}</div>
          <Button type="button" variant="ghost" size="icon-sm" aria-label="Remove" onClick={() => onChange(items.filter((x) => x.id !== item.id))}><Trash2 /></Button>
        </div>
      ))}
      {(max === undefined || items.length < max) && <Button type="button" variant="outline" size="sm" onClick={() => onChange([...items, make()])}><Plus /> {addLabel}</Button>}
    </div>
  );
}
