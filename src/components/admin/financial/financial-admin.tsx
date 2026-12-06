"use client";

/**
 * Admin → Financial Snapshots. Case list with the spec's filters (Step 15), aggregate analytics (Step 16) and
 * settings. Staff only see cases assigned to them unless they hold `financial.view_all`.
 */
import { useMemo, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Download, Search } from "lucide-react";
import { PageHeader } from "@/components/admin/page-header";
import { Panel } from "@/components/dashboard/panel";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { STATUS_TEXT } from "@/components/financial/booking";
import { money, pctText } from "@/components/financial/format";
import { ASSESSMENTS, assessmentInfo } from "@/features/financial/assessments";
import { appointmentAnalytics, coreOutputs } from "@/features/financial/engine";
import { useActionProgress, useFinancialCases, usePublishedSnapshots } from "@/features/financial/hooks";
import { actionCompletion } from "@/features/financial/snapshot";
import { resolvePlan } from "@/features/membership/access";
import { useRegions } from "@/features/members/hooks";
import { useSession } from "@/hooks/use-session";
import { useStore } from "@/hooks/use-store";
import { formatDate, formatTime } from "@/lib/date";
import { downloadCsv } from "@/lib/download";
import { hasPermission, isAdmin, isBackOffice } from "@/lib/permissions";
import { canOpenCase } from "@/services/financial-service";
import { planStore, subscriptionStore } from "@/services/membership-service";
import { userStore } from "@/services/user-service";
import { FinancialSettingsAdmin } from "./financial-settings";
import type { AppUser, SnapshotCase } from "@/types";

type Row = SnapshotCase & { member?: AppUser; tier: string; state: string; region: string; staff?: AppUser };

function useRows(): Row[] {
  const cases = useFinancialCases();
  const users = useStore(userStore);
  const plans = useStore(planStore);
  const subs = useStore(subscriptionStore);
  const regions = useRegions();
  return useMemo(() => cases.map((c) => {
    const member = users.find((u) => u.id === c.memberId);
    const audience = member?.userType === "civilian" ? "civilian" : "veteran";
    const state = c.questionnaire.data.identity.state || member?.location?.state || "";
    return {
      ...c, member, state,
      tier: resolvePlan(plans, subs, audience, c.memberId)?.name ?? "Free",
      region: regions.filter((g) => g.states.includes(state)).map((g) => g.name).join(", "),
      staff: users.find((u) => u.id === c.assignedStaffId),
    };
  }).sort((a, b) => `${b.appointment.date}${b.appointment.time}`.localeCompare(`${a.appointment.date}${a.appointment.time}`)), [cases, users, plans, subs, regions]);
}

export function FinancialAdmin() {
  const user = useSession();
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  if (!user) return null;
  const tabs = [
    ...(isAdmin(user) || hasPermission(user, "financial.view") ? [["cases", "Cases"]] : []),
    ...(isAdmin(user) || hasPermission(user, "financial.analytics") ? [["analytics", "Analytics"]] : []),
    ...(isAdmin(user) || hasPermission(user, "financial.settings") ? [["settings", "Settings"]] : []),
  ] as [string, string][];
  const tab = tabs.some(([t]) => t === params.get("tab")) ? params.get("tab")! : tabs[0]?.[0];
  return (
    <>
      <PageHeader title="Financial Snapshots" description="Assessment bookings, staff drafts, publishing and Financial Readiness settings." />
      <Tabs value={tab} onValueChange={(v) => router.replace(`${pathname}?tab=${v}`, { scroll: false })}>
        <TabsList className="mb-4 !h-auto p-1">{tabs.map(([id, label]) => <TabsTrigger key={id} value={id} className="h-9 px-3">{label}</TabsTrigger>)}</TabsList>
        <TabsContent value="cases"><CaseList user={user} /></TabsContent>
        <TabsContent value="analytics"><FinancialAnalytics /></TabsContent>
        <TabsContent value="settings"><FinancialSettingsAdmin /></TabsContent>
      </Tabs>
    </>
  );
}

const ALL = "";

function CaseList({ user }: { user: AppUser }) {
  const rows = useRows();
  const users = useStore(userStore);
  const visible = rows.filter((r) => canOpenCase(user, r));
  const [q, setQ] = useState("");
  const [f, setF] = useState({ tier: ALL, state: ALL, region: ALL, military: ALL, branch: ALL, type: ALL, staff: ALL, appt: ALL, report: ALL });
  const staffList = users.filter((u) => isBackOffice(u) && (u.role === "admin" || u.permissions.includes("financial.view")));
  const options = (key: (r: Row) => string) => [...new Set(visible.map(key).filter(Boolean))].sort();
  const filtered = visible.filter((r) => {
    const text = `${r.member?.name ?? ""} ${r.member?.email ?? ""} ${r.memberId} ${r.id}`.toLowerCase();
    if (q && !text.includes(q.toLowerCase())) return false;
    if (f.tier && r.tier !== f.tier) return false;
    if (f.state && r.state !== f.state) return false;
    if (f.region && !r.region.split(", ").includes(f.region)) return false;
    if (f.military && (r.questionnaire.data.military?.component ?? "none") !== f.military) return false;
    if (f.branch && (r.questionnaire.data.military?.branch || r.member?.branch || "") !== f.branch) return false;
    if (f.type && r.assessmentType !== f.type) return false;
    if (f.staff && (r.assignedStaffId ?? "unassigned") !== f.staff) return false;
    if (f.appt && r.appointment.status !== f.appt) return false;
    if (f.report && r.report.status !== f.report) return false;
    return true;
  });
  const sel = (key: keyof typeof f, label: string, opts: [string, string][]) => (
    <div className="space-y-1.5">
      <Label htmlFor={`ff-${key}`} className="text-xs font-medium">{label}</Label>
      <NativeSelect id={`ff-${key}`} value={f[key]} onChange={(e) => setF({ ...f, [key]: e.target.value })}><option value="">All</option>{opts.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</NativeSelect>
    </div>
  );
  const exportCsv = () => downloadCsv("financial-cases.csv", [
    ["Case", "Member", "Email", "Membership", "State", "Region", "Assessment", "Appointment", "Appointment status", "Payment", "Questionnaire", "Report", "Staff"],
    ...filtered.map((r) => [r.id, r.member?.name ?? r.memberId, r.member?.email ?? "", r.tier, r.state, r.region, assessmentInfo(r.assessmentType).label, `${r.appointment.date} ${r.appointment.time}`, STATUS_TEXT.APPT[r.appointment.status], STATUS_TEXT.PAY[r.payment.status], STATUS_TEXT.QUEST[r.questionnaire.status], r.report.status, r.staff?.name ?? "Unassigned"]),
  ]);
  const canExport = isAdmin(user) || hasPermission(user, "financial.export");
  return (
    <div className="space-y-4">
      {!isAdmin(user) && !hasPermission(user, "financial.view_all") && <p className="rounded-md bg-sand-50 p-3 text-sm text-muted-foreground">You see only the cases assigned to you. Ask an administrator for “View every financial case” to see all of them.</p>}
      <Panel title="Filter cases">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="ff-q" className="text-xs font-medium">Member name, email or ID</Label>
            <div className="relative"><Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden /><Input id="ff-q" value={q} onChange={(e) => setQ(e.target.value)} className="pl-9" placeholder="Search…" /></div>
          </div>
          {sel("tier", "Membership", options((r) => r.tier).map((t) => [t, t]))}
          {sel("state", "State", options((r) => r.state).map((t) => [t, t]))}
          {sel("region", "Region", options((r) => r.region).flatMap((t) => t.split(", ")).filter((v, i, a) => a.indexOf(v) === i).map((t) => [t, t]))}
          {sel("military", "Military status", [["active", "Active duty"], ["guard", "Guard"], ["reserve", "Reserve"], ["veteran", "Veteran"], ["retired", "Retired"], ["none", "Not military"]])}
          {sel("branch", "Branch", options((r) => r.questionnaire.data.military?.branch || r.member?.branch || "").map((t) => [t, t]))}
          {sel("type", "Assessment", ASSESSMENTS.map((a) => [a.type, a.label]))}
          {sel("staff", "Staff", [["unassigned", "Unassigned"], ...staffList.map((s) => [s.id, s.name] as [string, string])])}
          {sel("appt", "Appointment", Object.entries(STATUS_TEXT.APPT))}
          {sel("report", "Report", [["none", "Not started"], ["draft", "Draft"], ["in_progress", "In progress"], ["ready", "Ready to publish"], ["published", "Published"], ["archived", "Archived"]])}
        </div>
      </Panel>
      <Panel title={`${filtered.length} case${filtered.length === 1 ? "" : "s"}`} action={canExport ? <Button variant="outline" size="sm" onClick={exportCsv}><Download /> Export CSV</Button> : undefined}>
        {filtered.length === 0 ? <p className="text-sm text-muted-foreground">No cases match these filters.</p> : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px] text-sm">
              <thead><tr className="border-b text-left text-xs text-muted-foreground">
                <th className="py-2 pr-3 font-medium">Member</th><th className="py-2 pr-3 font-medium">Assessment</th><th className="py-2 pr-3 font-medium">Appointment</th>
                <th className="py-2 pr-3 font-medium">Payment</th><th className="py-2 pr-3 font-medium">Questionnaire</th><th className="py-2 pr-3 font-medium">Report</th><th className="py-2 font-medium">Staff</th>
              </tr></thead>
              <tbody>
                {filtered.map((r) => (
                  <tr key={r.id} className="border-b last:border-0 hover:bg-sand-50">
                    <td className="py-2.5 pr-3"><Link href={`/admin/financial/${r.id}`} className="font-medium text-olive-900 underline-offset-2 hover:underline">{r.member?.name ?? r.memberId}</Link><div className="text-xs text-muted-foreground">{r.tier}{r.state ? ` · ${r.state}` : ""}</div></td>
                    <td className="py-2.5 pr-3">{assessmentInfo(r.assessmentType).label}</td>
                    <td className="py-2.5 pr-3 tabular-nums">{formatDate(r.appointment.date)} {formatTime(r.appointment.time)}<div className="text-xs text-muted-foreground">{STATUS_TEXT.APPT[r.appointment.status]}</div></td>
                    <td className="py-2.5 pr-3">{STATUS_TEXT.PAY[r.payment.status]}</td>
                    <td className="py-2.5 pr-3">{STATUS_TEXT.QUEST[r.questionnaire.status]}</td>
                    <td className="py-2.5 pr-3">{r.report.status === "ready" ? "Ready to publish" : r.report.status === "none" ? "Not started" : r.report.status.replace("_", " ")}</td>
                    <td className="py-2.5">{r.staff?.name ?? <span className="text-muted-foreground">Unassigned</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
    </div>
  );
}

/** Aggregates only — no personal financial records are shown here (spec Step 16 / permissions). */
function FinancialAnalytics() {
  const cases = useFinancialCases();
  const reports = usePublishedSnapshots();
  const progress = useActionProgress();
  const m = useMemo(() => {
    const completed = cases.filter((c) => c.appointment.status === "completed");
    const withReport = completed.filter((c) => c.report.firstPublishedAt);
    const paid = cases.filter((c) => c.payment.status === "paid");
    const pubHours = withReport.map((c) => (Date.parse(c.report.firstPublishedAt!) - Date.parse(`${c.appointment.date}T${c.appointment.time}:00Z`)) / 3_600_000).filter((h) => h >= 0);
    const a = appointmentAnalytics({
      completed: completed.length, noShows: cases.filter((c) => c.appointment.status === "no_show").length, completedWithReport: withReport.length,
      meetingMinutes: completed.map((c) => c.appointment.minutes).filter((x): x is number => typeof x === "number"), publicationHours: pubHours,
      paidRevenue: paid.reduce((n, c) => n + c.payment.amount, 0), paidAppointments: paid.length,
    });
    const current = reports.filter((r) => r.status === "published");
    const statuses = current.flatMap((r) => r.actions.map((x) => progress.find((p) => p.id === `${r.id}:${x.id}`)?.status ?? x.status));
    const byType = ASSESSMENTS.map((t) => ({ label: t.label, count: cases.filter((c) => c.assessmentType === t.type).length })).filter((x) => x.count > 0);
    const avg = (v: (number | null)[]) => { const k = v.filter((x): x is number => x !== null); return k.length ? k.reduce((s, x) => s + x, 0) / k.length : null; };
    return {
      a, bookings: cases.length, published: current.length, cancelled: cases.filter((c) => c.appointment.status === "cancelled").length, revenue: paid.reduce((n, c) => n + c.payment.amount, 0),
      refunds: cases.filter((c) => c.payment.status === "refunded").reduce((n, c) => n + c.payment.amount, 0), byType,
      actionCompletion: actionCompletion(statuses),
      avgSurplusMargin: avg(current.map((r) => coreOutputs(r.approvedInputs).cashFlowMargin)),
      avgEmergency: avg(current.map((r) => r.results.indicators.emergencyMonths)),
      avgDti: avg(current.map((r) => r.results.core.dti)),
    };
  }, [cases, reports, progress]);
  const tiles: [string, string][] = [
    ["Bookings", String(m.bookings)], ["Completion rate", pctText(m.a.completionRate, 0)], ["No-show rate", pctText(m.a.noShowRate, 0)], ["Cancelled", String(m.cancelled)],
    ["Reports published", String(m.published)], ["Published after completion", pctText(m.a.publicationRate, 0)], ["Avg. hours to publish", m.a.averagePublicationHours === null ? "N/A" : m.a.averagePublicationHours.toFixed(1)], ["Avg. meeting length", m.a.averageMinutes === null ? "N/A" : `${m.a.averageMinutes.toFixed(0)} min`],
    ["Paid revenue (demo)", money(m.revenue)], ["Refunded", money(m.refunds)], ["Avg. paid booking", money(m.a.averagePaidRevenue)], ["Action plan completion", pctText(m.actionCompletion, 0)],
    ["Avg. cash-flow margin", pctText(m.avgSurplusMargin)], ["Avg. emergency coverage", m.avgEmergency === null ? "N/A" : `${m.avgEmergency.toFixed(1)} months`], ["Avg. debt-to-income", pctText(m.avgDti)],
  ];
  return (
    <div className="space-y-6">
      <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {tiles.map(([label, value]) => <div key={label} className="rounded-lg border bg-card p-4 shadow-card"><dt className="text-xs font-medium text-muted-foreground">{label}</dt><dd className="mt-1 font-heading text-2xl font-semibold tabular-nums text-olive-950">{value}</dd></div>)}
      </dl>
      <Panel title="Bookings by assessment type">
        <table className="w-full text-sm"><tbody>{m.byType.map((t) => <tr key={t.label} className="border-b last:border-0"><td className="py-2">{t.label}</td><td className="py-2 text-right tabular-nums">{t.count}</td></tr>)}</tbody></table>
      </Panel>
      <p className="text-xs text-muted-foreground">Averages use current published snapshots only. Rates exclude cancellations; completion = completed ÷ (completed + no-shows). Revenue reflects demo payments; production figures come from the payment processor.</p>
    </div>
  );
}
