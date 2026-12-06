import { createCollectionStore } from "@/lib/demo-store";
import { todayISO } from "@/lib/date";
import { attributions as seedAttributions, performanceTargets as seedTargets, reportAccess as seedAccess } from "@/lib/mock-data/region-analytics";
import { newId } from "@/lib/slug";
import { requireAdmin, requirePermission, type Reviewer } from "@/services/actor";
import { auditService } from "@/services/audit-service";
import type { AccountAttribution, EngagementEvent, EngagementKind, PerformanceTarget, ReportAccess } from "@/types";

/**
 * Regional analytics data (demo). Replace with `/api/analytics/targets`, `/api/analytics/attribution`,
 * `/api/analytics/events` and `/api/analytics/report-access`. Event ingestion in particular must move server-side.
 */
export const targetStore = createCollectionStore<PerformanceTarget>("performance-targets", seedTargets);
export const attributionStore = createCollectionStore<AccountAttribution>("account-attribution", seedAttributions);
export const reportAccessStore = createCollectionStore<ReportAccess>("report-access", seedAccess);
/** Events recorded in THIS browser. Sample history is generated separately (see mock-data/region-analytics). */
export const engagementStore = createCollectionStore<EngagementEvent>("engagement-events", []);

const MAX_LOCAL_EVENTS = 2000;
let lastKey = "";
let lastAt = 0;
/** The same event within this window counts once (re-renders, double effects, rapid refreshes). */
const DEDUPE_MS = 10_000;

export const analyticsService = {
  saveTarget(input: Omit<PerformanceTarget, "id" | "updatedByName" | "updatedAt"> & { id?: string }, actor: Reviewer): PerformanceTarget {
    requirePermission(actor, "regional_targets.manage", "set performance targets");
    if (!(input.target > 0)) throw new Error("Enter a target greater than zero.");
    const all = targetStore.getSnapshot();
    const clash = all.find((t) => t.id !== input.id && t.subject === input.subject && t.subjectId === input.subjectId && t.metric === input.metric && t.periodKey === input.periodKey);
    if (clash) throw new Error("A target for that metric and period already exists. Edit it instead.");
    const next: PerformanceTarget = { ...input, id: input.id ?? newId("tgt"), updatedByName: actor.name, updatedAt: new Date().toISOString() };
    targetStore.set(input.id ? all.map((t) => (t.id === input.id ? next : t)) : [...all, next]);
    auditService.record(actor, "analytics", input.id ? "edited performance target" : "created performance target", { id: next.id, name: `${next.subject} ${next.subjectId}` }, `${next.metric} · ${next.periodKey} · ${next.target}`);
    return next;
  },

  removeTarget(id: string, actor: Reviewer) {
    requirePermission(actor, "regional_targets.manage", "delete performance targets");
    const t = targetStore.getSnapshot().find((x) => x.id === id);
    if (!t) return;
    targetStore.set(targetStore.getSnapshot().filter((x) => x.id !== id));
    auditService.record(actor, "analytics", "deleted performance target", { id, name: `${t.subject} ${t.subjectId}` }, `${t.metric} · ${t.periodKey}`);
  },

  /** Record who originally acquired an account. The acquirer is kept when someone else later maintains it. */
  setAcquiredBy(kind: AccountAttribution["kind"], subjectId: string, staffId: string | undefined, actor: Reviewer) {
    requirePermission(actor, "regional_targets.manage", "change account attribution");
    const id = `${kind}:${subjectId}`;
    const all = attributionStore.getSnapshot();
    const current = all.find((a) => a.id === id);
    const next: AccountAttribution = { ...(current ?? { id, kind, subjectId, acquiredAt: todayISO() }), acquiredBy: staffId };
    attributionStore.set(current ? all.map((a) => (a.id === id ? next : a)) : [...all, next]);
    auditService.record(actor, "analytics", "changed account attribution", { id: subjectId, name: id }, staffId ? `acquired by ${staffId}` : "cleared");
  },

  /** Called after a staff member edits an account: updates "maintained by" without touching the acquirer. */
  noteMaintained(kind: AccountAttribution["kind"], subjectId: string, staffId: string) {
    const id = `${kind}:${subjectId}`;
    const all = attributionStore.getSnapshot();
    const current = all.find((a) => a.id === id);
    const next: AccountAttribution = { ...(current ?? { id, kind, subjectId, acquiredAt: todayISO() }), maintainedBy: staffId, maintainedAt: todayISO() };
    attributionStore.set(current ? all.map((a) => (a.id === id ? next : a)) : [...all, next]);
  },

  saveReportAccess(input: Pick<ReportAccess, "id" | "regions" | "reports">, actor: Reviewer) {
    requireAdmin(actor, "control report access");
    const all = reportAccessStore.getSnapshot();
    const next: ReportAccess = { ...input, updatedByName: actor.name, updatedAt: new Date().toISOString() };
    reportAccessStore.set(all.some((a) => a.id === input.id) ? all.map((a) => (a.id === input.id ? next : a)) : [...all, next]);
    auditService.record(actor, "analytics", "changed report access", { id: input.id, name: input.id }, `${Array.isArray(input.regions) ? `${input.regions.length} region(s)` : input.regions} · ${input.reports.join(", ")}`);
  },

  /**
   * Record a platform interaction. Stores no search terms, page content or financial data — only the kind, date,
   * member id and state. The same event repeated within a few seconds counts once.
   */
  track(kind: EngagementKind, ctx: { userId?: string; state?: string; subjectId?: string }) {
    if (typeof window === "undefined") return;
    const key = `${kind}:${ctx.userId ?? ""}:${ctx.subjectId ?? ""}`;
    const now = Date.now();
    if (key === lastKey && now - lastAt < DEDUPE_MS) return;
    lastKey = key;
    lastAt = now;
    const event: EngagementEvent = { id: newId("ev"), kind, date: todayISO(), ...ctx };
    engagementStore.set([...engagementStore.getSnapshot(), event].slice(-MAX_LOCAL_EVENTS));
  },

  reset() {
    targetStore.reset();
    attributionStore.reset();
    reportAccessStore.reset();
    engagementStore.reset();
  },
};
