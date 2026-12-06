import { createCollectionStore, delay } from "@/lib/demo-store";
import { todayISO } from "@/lib/date";
import {
  actionProgress as seedProgress, financialSettings as seedSettings, liveProfiles as seedProfiles, milestones as seedMilestones, publishedSnapshots as seedPublished,
  referenceRules as seedRules, snapshotCases as seedCases,
} from "@/lib/mock-data/financial";
import { newId } from "@/lib/slug";
import { hasPermission, isAdmin } from "@/lib/permissions";
import { DISCLOSURES, assessmentInfo, bookingPrice } from "@/features/financial/assessments";
import { CALCULATION_VERSION } from "@/features/financial/engine";
import { computeSnapshot, publishIssues } from "@/features/financial/snapshot";
import { requirePermission, type Reviewer } from "@/services/actor";
import { auditService } from "@/services/audit-service";
import type {
  ActionProgress, ActionStatus, AppointmentState, AssessmentType, FinancialData, FinancialModule, FinancialSettings, InputRevision, LiveFinancialProfile,
  PublishedSnapshot, ReferenceRule, SnapshotCase, SnapshotDraft, TimelineMilestone,
} from "@/types";

/**
 * Financial Readiness Center (demo). Every method mirrors an API call the backend must provide — see
 * docs/membership-and-business-frontend.md. Audit entries never contain financial figures.
 */
export const caseStore = createCollectionStore<SnapshotCase>("financial-cases", seedCases);
export const publishedStore = createCollectionStore<PublishedSnapshot>("financial-snapshots", seedPublished);
export const liveProfileStore = createCollectionStore<LiveFinancialProfile>("financial-profiles", seedProfiles);
export const actionProgressStore = createCollectionStore<ActionProgress>("financial-action-progress", seedProgress);
export const milestoneStore = createCollectionStore<TimelineMilestone>("financial-milestones", seedMilestones);
/** Every settings version is kept; the highest version is current. Published reports keep the version they used. */
export const financialSettingsStore = createCollectionStore<FinancialSettings>("financial-settings", seedSettings);
export const referenceRuleStore = createCollectionStore<ReferenceRule>("financial-reference-rules", seedRules);

export const currentSettings = (all = financialSettingsStore.getSnapshot()) => all.reduce((a, b) => (b.version > a.version ? b : a), all[0]);

const now = () => new Date().toISOString();
const getCase = (id: string) => {
  const c = caseStore.getSnapshot().find((x) => x.id === id);
  if (!c) throw new Error("Case not found.");
  return c;
};
const putCase = (next: SnapshotCase) => caseStore.set(caseStore.getSnapshot().map((c) => (c.id === next.id ? next : c)));
const log = (c: SnapshotCase, text: string): SnapshotCase => ({ ...c, appointment: { ...c.appointment, history: [...c.appointment.history, { at: now(), text }] } });

/** Staff may open a case when it is assigned to them or they may view every case. */
export function canOpenCase(actor: Reviewer | null | undefined, c: Pick<SnapshotCase, "assignedStaffId">) {
  if (!actor) return false;
  if (isAdmin(actor) || hasPermission(actor, "financial.view_all")) return true;
  return hasPermission(actor, "financial.view") && c.assignedStaffId === actor.id;
}
function requireCase(actor: Reviewer, c: SnapshotCase, action: string) {
  if (!canOpenCase(actor, c)) throw new Error(`You don't have permission to ${action} for this member.`);
}

function ensureMember(c: SnapshotCase, memberId: string) {
  if (c.memberId !== memberId) throw new Error("This booking belongs to another member.");
}

export const financialService = {
  /* ───────── member: booking ───────── */

  async book(input: { memberId: string; memberName: string; type: AssessmentType; concerns: string[]; date: string; time: string; tier: string }): Promise<SnapshotCase> {
    await delay(350);
    const settings = currentSettings();
    const year = todayISO().slice(0, 4);
    const used = caseStore.getSnapshot().filter((c) => c.memberId === input.memberId && c.payment.status === "included" && c.createdAt.startsWith(year)).length;
    const price = bookingPrice(settings, input.type, input.tier, used);
    if (!price.available) throw new Error("That assessment isn't available right now.");
    if (caseStore.getSnapshot().some((c) => c.appointment.date === input.date && c.appointment.time === input.time && ["requested", "confirmed"].includes(c.appointment.status)))
      throw new Error("That time was just taken. Please pick another.");
    const previous = liveProfileStore.getSnapshot().find((p) => p.memberId === input.memberId);
    const c: SnapshotCase = {
      id: newId("case"), memberId: input.memberId, assessmentType: input.type, concerns: input.concerns, modules: assessmentInfo(input.type).modules.filter((m) => settings.modules[m]),
      createdAt: now(),
      appointment: { date: input.date, time: input.time, status: "requested", minutes: null, history: [{ at: now(), text: "Booked" }] },
      payment: price.included ? { status: "included", amount: 0 } : price.total === 0 ? { status: "not_required", amount: 0 } : { status: "pending", amount: price.total },
      // Existing live-profile data pre-fills the questionnaire so members never re-enter what they already gave.
      questionnaire: { status: "not_started", data: previous ? { ...previous.data, concerns: input.concerns } : { ...emptyData(), concerns: input.concerns } },
      report: { status: "none" },
      delivery: { pdf: "not_started", notification: "not_started", attempts: 0 },
    };
    caseStore.set([...caseStore.getSnapshot(), c]);
    auditService.record({ id: input.memberId, name: input.memberName }, "financial", "booked financial assessment", { id: c.id, name: assessmentInfo(input.type).label });
    return c;
  },

  /** DEMO payment: with Stripe connected this is Checkout + a webhook. No card data is collected here. */
  async pay(caseId: string, memberId: string) {
    await delay(500);
    const c = getCase(caseId);
    ensureMember(c, memberId);
    if (c.payment.status !== "pending") return;
    putCase(log({ ...c, payment: { ...c.payment, status: "paid", reference: `pi_demo_${c.id}` } }, "Payment received (demo)"));
  },

  async reschedule(caseId: string, memberId: string, date: string, time: string) {
    await delay(300);
    const c = getCase(caseId);
    ensureMember(c, memberId);
    if (!["requested", "confirmed"].includes(c.appointment.status)) throw new Error("Only upcoming appointments can be rescheduled.");
    if (caseStore.getSnapshot().some((x) => x.id !== caseId && x.appointment.date === date && x.appointment.time === time && ["requested", "confirmed"].includes(x.appointment.status)))
      throw new Error("That time was just taken. Please pick another.");
    putCase(log({ ...c, appointment: { ...c.appointment, date, time, status: "requested" } }, `Rescheduled to ${date} ${time}`));
  },

  async cancel(caseId: string, memberId: string) {
    await delay(300);
    const c = getCase(caseId);
    ensureMember(c, memberId);
    if (!["requested", "confirmed"].includes(c.appointment.status)) throw new Error("This appointment can no longer be cancelled.");
    putCase(log({ ...c, appointment: { ...c.appointment, status: "cancelled" }, payment: c.payment.status === "paid" ? { ...c.payment, status: "refunded" } : c.payment }, "Cancelled by member"));
  },

  /* ───────── member: questionnaire & live profile ───────── */

  async saveQuestionnaire(caseId: string, memberId: string, data: FinancialData, opts: { submit: boolean; consent: boolean; alsoSaveProfile: boolean }) {
    await delay(300);
    const c = getCase(caseId);
    ensureMember(c, memberId);
    if (c.questionnaire.status === "submitted") throw new Error("This questionnaire was already submitted. Ask your staff member to update it.");
    if (!opts.consent) throw new Error("Please agree to Mission: SITREP saving your answers before continuing.");
    let next: SnapshotCase = { ...c, questionnaire: { ...c.questionnaire, data, status: opts.submit ? "submitted" : "in_progress", consentAt: c.questionnaire.consentAt ?? now(), ...(opts.submit ? { submittedAt: now() } : {}) } };
    if (opts.submit) {
      // Generate the staff-only draft straight from the submitted answers.
      const s = currentSettings();
      next = { ...next, report: { status: "draft" }, draft: newDraft(data, s) };
    }
    putCase(next);
    if (opts.alsoSaveProfile) financialService.saveLiveProfile(memberId, data, { save: true, sharing: false });
  },

  saveLiveProfile(memberId: string, data: FinancialData, consent: { save: boolean; sharing: boolean }) {
    if (!consent.save) throw new Error("Saving your financial profile needs your consent.");
    const all = liveProfileStore.getSnapshot();
    const current = all.find((p) => p.memberId === memberId);
    const next: LiveFinancialProfile = { id: current?.id ?? `lfp_${memberId}`, memberId, data, consent: { ...consent, at: current?.consent.at ?? now() }, updatedAt: now() };
    liveProfileStore.set(current ? all.map((p) => (p.memberId === memberId ? next : p)) : [...all, next]);
  },

  /** Retention/deletion: members can delete their live profile at any time. Published reports follow the retention policy. */
  deleteLiveProfile(memberId: string) {
    liveProfileStore.set(liveProfileStore.getSnapshot().filter((p) => p.memberId !== memberId));
  },

  setActionStatus(memberId: string, snapshotId: string, actionId: string, status: ActionStatus) {
    const snap = publishedStore.getSnapshot().find((s) => s.id === snapshotId);
    if (!snap || snap.memberId !== memberId) throw new Error("Report not found.");
    const id = `${snapshotId}:${actionId}`;
    const all = actionProgressStore.getSnapshot();
    const next: ActionProgress = { id, memberId, status, updatedAt: now() };
    actionProgressStore.set(all.some((a) => a.id === id) ? all.map((a) => (a.id === id ? next : a)) : [...all, next]);
  },

  saveMilestone(m: Omit<TimelineMilestone, "id"> & { id?: string }) {
    if (!m.title.trim()) throw new Error("Name the milestone.");
    if (!m.date) throw new Error("Choose a date.");
    const all = milestoneStore.getSnapshot();
    const next: TimelineMilestone = { ...m, title: m.title.trim(), id: m.id ?? newId("ms") };
    milestoneStore.set(m.id ? all.map((x) => (x.id === m.id && x.memberId === m.memberId ? next : x)) : [...all, next]);
  },
  removeMilestone(id: string, memberId: string) {
    milestoneStore.set(milestoneStore.getSnapshot().filter((x) => !(x.id === id && x.memberId === memberId)));
  },

  /* ───────── staff workflow ───────── */

  assign(caseId: string, staffId: string | undefined, actor: Reviewer) {
    const c = getCase(caseId);
    if (!isAdmin(actor) && !hasPermission(actor, "financial.view_all") && !(staffId === actor.id && hasPermission(actor, "financial.view") && !c.assignedStaffId))
      throw new Error("You don't have permission to assign this case.");
    putCase(log({ ...c, assignedStaffId: staffId }, staffId ? `Assigned to staff` : "Unassigned"));
    auditService.record(actor, "financial", "assigned financial case", { id: c.id, name: c.memberId });
  },

  setAppointment(caseId: string, status: AppointmentState, minutes: number | null, actor: Reviewer) {
    const c = getCase(caseId);
    requireCase(actor, c, "update the appointment");
    putCase(log({ ...c, appointment: { ...c.appointment, status, minutes: status === "completed" ? minutes : c.appointment.minutes } }, `Appointment ${status.replace("_", " ")} by ${actor.name}`));
    auditService.record(actor, "financial", `marked appointment ${status.replace("_", " ")}`, { id: c.id, name: c.memberId });
  },

  /** Start a draft for a case whose questionnaire is in but has no draft yet. */
  startDraft(caseId: string, actor: Reviewer) {
    const c = getCase(caseId);
    requireCase(actor, c, "create a draft");
    requirePermission(actor, "financial.drafts", "create drafts");
    if (c.draft) return;
    putCase({ ...c, draft: newDraft(c.questionnaire.data, currentSettings()), report: { ...c.report, status: "draft" } });
  },

  /** Autosave. Checks which parts of the draft the actor may change. */
  saveDraft(caseId: string, patch: Partial<SnapshotDraft>, actor: Reviewer, revisions: Omit<InputRevision, "id" | "staffId" | "staffName" | "at" | "assumptionVersion">[] = []) {
    const c = getCase(caseId);
    requireCase(actor, c, "edit the draft");
    requirePermission(actor, "financial.drafts", "edit drafts");
    if (!c.draft) throw new Error("There is no draft yet.");
    if ((patch.assumptions || patch.targets) && !hasPermission(actor, "financial.assumptions")) throw new Error("You don't have permission to change assumptions or targets.");
    const goalsChanged = patch.inputs !== undefined && JSON.stringify(patch.inputs.goals) !== JSON.stringify(c.draft.inputs.goals);
    if ((patch.actions !== undefined || goalsChanged) && !hasPermission(actor, "financial.goals")) throw new Error("You don't have permission to change goals or the action plan.");
    if (patch.internalNotes !== undefined && !hasPermission(actor, "financial.internal_notes")) throw new Error("You don't have permission to edit internal notes.");
    for (const r of revisions) if (!r.reason.trim()) throw new Error(`Give a reason for changing “${r.label}”.`);
    const stamped = revisions.map((r) => ({ ...r, id: newId("rev"), staffId: actor.id, staffName: actor.name, at: now(), assumptionVersion: (patch.assumptionVersion ?? c.draft!.assumptionVersion) }));
    const draft: SnapshotDraft = { ...c.draft, ...patch, revisions: [...c.draft.revisions, ...stamped], savedAt: now() };
    const status = c.report.status === "published" || c.report.status === "superseded" ? c.report.status : publishIssues(draft).length === 0 ? "ready" : "in_progress";
    putCase({ ...c, draft, report: { ...c.report, status } });
    if (stamped.length) auditService.record(actor, "financial", "revised member inputs", { id: c.id, name: c.memberId }, stamped.map((r) => r.label).join(", "));
  },

  setModules(caseId: string, modules: FinancialModule[], actor: Reviewer) {
    const c = getCase(caseId);
    requireCase(actor, c, "change modules");
    requirePermission(actor, "financial.drafts", "add modules");
    putCase({ ...c, modules });
  },

  /**
   * Publish Financial Snapshot. Idempotent: publishing the same draft save twice returns the existing report.
   * A changed draft after publication creates a new immutable version (a revision reason is required) and marks
   * the earlier one superseded — nothing is overwritten.
   */
  async publish(caseId: string, actor: Reviewer, opts: { revisionReason?: string } = {}): Promise<PublishedSnapshot> {
    await delay(500);
    const c = getCase(caseId);
    requireCase(actor, c, "publish");
    requirePermission(actor, "financial.publish", "publish Financial Snapshots");
    if (!c.draft) throw new Error("There is no draft to publish.");
    const issues = publishIssues(c.draft);
    if (issues.length) throw new Error(issues[0]);
    const all = publishedStore.getSnapshot();
    const same = all.find((p) => p.caseId === caseId && p.sourceKey === c.draft!.savedAt);
    if (same) return same;
    const prior = all.filter((p) => p.caseId === caseId && p.status === "published").sort((a, b) => b.version - a.version)[0];
    if (prior && !opts.revisionReason?.trim()) throw new Error("This snapshot was already published. Give a reason for the revision.");
    const settings = currentSettings();
    const d = c.draft;
    const snap: PublishedSnapshot = {
      id: newId("fs"), caseId, memberId: c.memberId, version: (prior?.version ?? 0) + 1, assessmentType: c.assessmentType, appointmentDate: c.appointment.date, publishedAt: now(),
      staffId: actor.id, staffName: actor.name, approvedInputs: d.inputs, results: computeSnapshot(d.inputs, d.assumptions, settings.thresholds, c.modules), targets: d.targets,
      assumptions: d.assumptions, assumptionVersion: d.assumptionVersion, calculationVersion: CALCULATION_VERSION, scenarios: d.scenarios,
      findings: d.findings.filter((f) => f.text.trim()), goals: d.inputs.goals, actions: d.actions.filter((a) => a.title.trim()), resources: d.resources, memberNotes: d.memberNotes,
      disclosures: DISCLOSURES, status: "published", sourceKey: d.savedAt,
      ...(prior ? { revisionOf: prior.id, revisionReason: opts.revisionReason!.trim() } : {}),
    };
    publishedStore.set([...all.map((p) => (prior && p.id === prior.id ? { ...p, status: "superseded" as const } : p)), snap]);
    putCase(log({ ...c, report: { status: "published", publishedId: snap.id, firstPublishedAt: c.report.firstPublishedAt ?? snap.publishedAt }, delivery: { pdf: "pending", notification: "pending", attempts: c.delivery.attempts } }, prior ? `Revision ${snap.version} published` : "Financial Snapshot published"));
    auditService.record(actor, "financial", prior ? "published snapshot revision" : "published Financial Snapshot", { id: snap.id, name: c.memberId }, `version ${snap.version}`);
    return snap;
  },

  /**
   * PDF generation and the member notification run AFTER publication and never undo it. In the demo they "succeed"
   * unless the staff member ticks the failure simulation, so the retry flow can be shown.
   */
  async deliver(caseId: string, which: ("pdf" | "notification")[], simulateFailure = false) {
    await delay(600);
    const c = getCase(caseId);
    const delivery = { ...c.delivery, attempts: c.delivery.attempts + 1 };
    for (const w of which) delivery[w] = simulateFailure ? "failed" : "sent";
    putCase({ ...c, delivery });
  },

  archive(snapshotId: string, actor: Reviewer) {
    requirePermission(actor, "financial.publish", "archive reports");
    const snap = publishedStore.getSnapshot().find((s) => s.id === snapshotId);
    if (!snap) throw new Error("Report not found.");
    publishedStore.set(publishedStore.getSnapshot().map((s) => (s.id === snapshotId ? { ...s, status: "archived" as const } : s)));
    const c = caseStore.getSnapshot().find((x) => x.id === snap.caseId);
    if (c && c.report.publishedId === snapshotId) putCase({ ...c, report: { ...c.report, status: "archived" } });
    auditService.record(actor, "financial", "archived Financial Snapshot", { id: snapshotId, name: snap.memberId });
  },

  /* ───────── settings ───────── */

  saveSettings(next: Omit<FinancialSettings, "id" | "version" | "updatedAt" | "updatedByName">, actor: Reviewer) {
    requirePermission(actor, "financial.settings", "change financial settings");
    const cur = currentSettings();
    const t = next.assumptions;
    if ([t.bufferRate, t.inflation, t.withdrawalRate, t.transportationRatio].some((v) => !(v >= 0 && v < 1))) throw new Error("Rates must be between 0% and 100%.");
    if (next.appointmentMinutes < 10 || next.appointmentMinutes > 120) throw new Error("Appointment length must be 10–120 minutes.");
    const version: FinancialSettings = { ...next, id: `fin_settings_v${cur.version + 1}`, version: cur.version + 1, updatedAt: now(), updatedByName: actor.name };
    financialSettingsStore.set([...financialSettingsStore.getSnapshot(), version]);
    auditService.record(actor, "financial", "updated financial settings", { id: version.id, name: `Version ${version.version}` });
  },

  saveReferenceRule(rule: ReferenceRule, actor: Reviewer) {
    requirePermission(actor, "financial.settings", "update reference data");
    if (!rule.name.trim() || !rule.source.trim()) throw new Error("Name and official source are required.");
    const all = referenceRuleStore.getSnapshot();
    const cur = all.find((r) => r.id === rule.id);
    const next: ReferenceRule = { ...rule, version: (cur?.version ?? 0) + 1, lastReviewed: todayISO(), verifiedBy: actor.name, status: "current" };
    referenceRuleStore.set(cur ? all.map((r) => (r.id === rule.id ? next : r)) : [...all, { ...next, id: newId("ref") }]);
    auditService.record(actor, "financial", "reviewed reference rule", { id: next.id, name: next.name }, `version ${next.version}`);
  },

  reset() {
    caseStore.reset();
    publishedStore.reset();
    liveProfileStore.reset();
    actionProgressStore.reset();
    milestoneStore.reset();
    financialSettingsStore.reset();
    referenceRuleStore.reset();
  },
};

function emptyData(): FinancialData {
  return {
    scope: "individual",
    identity: { age: null, state: "", zip: "", employment: "", dependents: null, housing: "", maritalStatus: "" },
    incomes: [], expenses: [], debts: [], assets: [], goals: [],
    contributions: { payrollRetirement: null, employerMatch: null, cashSavings: null, takeHomeInvesting: null, extraDebt: null, creditScoreRange: "" },
    retirement: { desiredAge: null, desiredMonthlyIncome: null, basis: "before_tax", dollars: "today" },
    planning: {}, concerns: [],
  };
}

function newDraft(data: FinancialData, s: FinancialSettings): SnapshotDraft {
  return {
    inputs: data, assumptions: s.assumptions, assumptionVersion: s.version, revisions: [], scenarios: ["current"], findings: [], actions: [], resources: [], targets: [],
    memberNotes: "", internalNotes: "", agendaDone: [], savedAt: now(),
  };
}

