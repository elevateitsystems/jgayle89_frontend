/**
 * Regional performance analytics (Region analytics brief §1–7). Pure: callers flatten their data into "facts",
 * and every number on the dashboard comes from the functions below, so the same rules can run on the API later and
 * any figure used for bonuses can be reproduced exactly.
 *
 * Company-wide totals are always computed over the full fact list, never by adding regions together, so groups with
 * overlapping states cannot count a member or a payment twice.
 */
import type { EngagementEvent, EngagementKind, PerformanceTarget, RegionalGroup, ReportGranularity, TargetMetric, TargetPeriod } from "../../types/index.ts";

export interface DateRange { from: string; to: string }

/* ───────────────────────── facts ───────────────────────── */

export type MemberStream = "veteran" | "civilian" | "business";
export type RevenueStream = MemberStream | "sponsorship" | "services";

export interface MemberFact { id: string; name: string; category: "veteran" | "civilian" | "business_owner"; state: string; states: string[]; tiers: string[]; joined: string; acquiredBy?: string; maintainedBy?: string }
export interface BusinessFact { id: string; name: string; state: string; tier: string; added: string; createdBy?: string; updatedBy?: string; verifiedOn?: string; verifiedBy?: string }
/** A paid plan for one member or business. `end` is the cancellation/expiry date. */
export interface SubscriptionFact { id: string; subjectId: string; subjectName: string; stream: MemberStream; state: string; tier: string; start: string; end?: string; listMonthly: number; monthly: number; acquiredBy?: string }
export interface PaymentFact { id: string; subjectId: string; date: string; amount: number; status: "paid" | "refunded" | "failed" | "pending"; stream: RevenueStream; state: string; tier: string; subjectName: string; discount: number; soldBy?: string }
export interface AppointmentFact { id: string; memberId: string; date: string; status: string; staffId?: string; state: string; tier: string; memberName: string }

export interface Facts {
  members: MemberFact[];
  businesses: BusinessFact[];
  subscriptions: SubscriptionFact[];
  payments: PaymentFact[];
  appointments: AppointmentFact[];
  engagement: (EngagementEvent & { state: string; tier: string })[];
}

/** Which records belong to a scope: a region (states + optional tiers), a single state, or everyone. */
export type Scope = { kind: "all" } | { kind: "region"; group: Pick<RegionalGroup, "states" | "tiers"> } | { kind: "state"; state: string };

export function inScope(scope: Scope, states: string[], tiers: string[]): boolean {
  if (scope.kind === "all") return true;
  if (scope.kind === "state") return states.includes(scope.state);
  return states.some((s) => scope.group.states.includes(s)) && (scope.group.tiers.length === 0 || scope.group.tiers.some((t) => tiers.includes(t)));
}

export function scopeFacts(f: Facts, scope: Scope): Facts {
  if (scope.kind === "all") return f;
  return {
    members: f.members.filter((m) => inScope(scope, m.states, m.tiers)),
    businesses: f.businesses.filter((b) => inScope(scope, [b.state], [b.tier])),
    subscriptions: f.subscriptions.filter((s) => inScope(scope, [s.state], [s.tier])),
    payments: f.payments.filter((p) => inScope(scope, [p.state], [p.tier])),
    appointments: f.appointments.filter((a) => inScope(scope, [a.state], [a.tier])),
    engagement: f.engagement.filter((e) => inScope(scope, [e.state], [e.tier])),
  };
}

/* ───────────────────────── periods ───────────────────────── */

const parse = (iso: string) => new Date(`${iso.slice(0, 10)}T00:00:00Z`);
const iso = (d: Date) => d.toISOString().slice(0, 10);
const shift = (isoDate: string, days: number) => {
  const d = parse(isoDate);
  d.setUTCDate(d.getUTCDate() + days);
  return iso(d);
};
export const daysIn = (r: DateRange) => Math.round((parse(r.to).getTime() - parse(r.from).getTime()) / 86_400_000) + 1;
export const within = (date: string | undefined, r: DateRange) => !!date && date.slice(0, 10) >= r.from && date.slice(0, 10) <= r.to;

/** The calendar period of a granularity that contains `anchor` (weeks start Monday). */
export function periodRange(g: Exclude<ReportGranularity, "custom">, anchor: string): DateRange {
  const d = parse(anchor);
  const y = d.getUTCFullYear();
  const m = d.getUTCMonth();
  switch (g) {
    case "day": return { from: anchor, to: anchor };
    case "week": {
      const start = shift(anchor, -((d.getUTCDay() + 6) % 7));
      return { from: start, to: shift(start, 6) };
    }
    case "month": return { from: iso(new Date(Date.UTC(y, m, 1))), to: iso(new Date(Date.UTC(y, m + 1, 0))) };
    case "quarter": {
      const q = Math.floor(m / 3) * 3;
      return { from: iso(new Date(Date.UTC(y, q, 1))), to: iso(new Date(Date.UTC(y, q + 3, 0))) };
    }
    case "year": return { from: `${y}-01-01`, to: `${y}-12-31` };
  }
}

/** The period immediately before: the previous calendar period, or a same-length window for custom ranges. */
export function previousRange(g: ReportGranularity, r: DateRange): DateRange {
  if (g === "custom") return { from: shift(r.from, -daysIn(r)), to: shift(r.from, -1) };
  return periodRange(g, shift(r.from, -1));
}

export function periodLabel(g: ReportGranularity, r: DateRange): string {
  const d = parse(r.from);
  const mon = d.toLocaleString("en-US", { month: "short", timeZone: "UTC" });
  switch (g) {
    case "day": return `${mon} ${d.getUTCDate()}`;
    case "week": return `Wk of ${mon} ${d.getUTCDate()}`;
    case "month": return `${mon} ${d.getUTCFullYear()}`;
    case "quarter": return `Q${Math.floor(d.getUTCMonth() / 3) + 1} ${d.getUTCFullYear()}`;
    case "year": return String(d.getUTCFullYear());
    case "custom": return `${r.from} – ${r.to}`;
  }
}

const TREND_LENGTH: Record<Exclude<ReportGranularity, "custom">, number> = { day: 14, week: 12, month: 12, quarter: 8, year: 4 };

/** Buckets for trend charts, ending with the selected period. Custom ranges pick a bucket size from their length. */
export function trendBuckets(g: ReportGranularity, r: DateRange): { label: string; range: DateRange }[] {
  if (g === "custom") {
    const len = daysIn(r);
    const size: Exclude<ReportGranularity, "custom"> = len <= 31 ? "day" : len <= 182 ? "week" : len <= 1100 ? "month" : "year";
    const out: { label: string; range: DateRange }[] = [];
    let cursor = periodRange(size, r.from);
    while (cursor.from <= r.to && out.length < 60) {
      out.push({ label: periodLabel(size, cursor), range: { from: cursor.from < r.from ? r.from : cursor.from, to: cursor.to > r.to ? r.to : cursor.to } });
      cursor = periodRange(size, shift(cursor.to, 1));
    }
    return out;
  }
  const out: { label: string; range: DateRange }[] = [];
  let cursor = r;
  for (let i = 0; i < TREND_LENGTH[g]; i++) {
    out.unshift({ label: periodLabel(g, cursor), range: cursor });
    cursor = previousRange(g, cursor);
  }
  return out;
}

/* ───────────────────────── metrics ───────────────────────── */

const activeOn = (s: SubscriptionFact, date: string) => s.start <= date && (!s.end || s.end > date);
const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);

export interface RegionMetrics {
  totalMembers: number;
  newMembers: number;
  activePaid: number;
  totalBusinesses: number;
  newBusinesses: number;
  mrr: number;
  revenue: number;
  sponsorshipRevenue: number;
  conversions: number;
  conversionRate: number | null;
  cancellations: number;
  churnRate: number | null;
  appointmentsCompleted: number;
  verifiedListings: number;
}

/** Every regional KPI for one scope and period. Definitions are documented in METRIC_INFO. */
export function regionMetrics(f: Facts, r: DateRange): RegionMetrics {
  const conversions = f.subscriptions.filter((s) => within(s.start, r));
  const paidBefore = new Set(f.subscriptions.filter((s) => s.start < r.from).map((s) => s.subjectId));
  // Eligible to convert: individual members who existed by the end of the period and had no paid plan before it began.
  const eligible = f.members.filter((m) => m.category !== "business_owner" && m.joined <= r.to && !paidBefore.has(m.id)).length;
  const activeAtStart = f.subscriptions.filter((s) => activeOn(s, shift(r.from, -1))).length;
  const cancellations = f.subscriptions.filter((s) => within(s.end, r)).length;
  const paid = f.payments.filter((p) => within(p.date, r));
  return {
    totalMembers: f.members.filter((m) => m.joined <= r.to).length,
    newMembers: f.members.filter((m) => within(m.joined, r)).length,
    activePaid: f.subscriptions.filter((s) => activeOn(s, r.to)).length,
    totalBusinesses: f.businesses.filter((b) => b.added <= r.to).length,
    newBusinesses: f.businesses.filter((b) => within(b.added, r)).length,
    mrr: sum(f.subscriptions.filter((s) => activeOn(s, r.to)).map((s) => s.monthly)),
    revenue: netReceived(paid),
    sponsorshipRevenue: netReceived(paid.filter((p) => p.stream === "sponsorship")),
    conversions: conversions.filter((s) => s.stream !== "business").length,
    conversionRate: eligible > 0 ? (100 * conversions.filter((s) => s.stream !== "business").length) / eligible : null,
    cancellations,
    churnRate: activeAtStart > 0 ? (100 * cancellations) / activeAtStart : null,
    appointmentsCompleted: f.appointments.filter((a) => a.status === "completed" && within(a.date, r)).length,
    verifiedListings: f.businesses.filter((b) => within(b.verifiedOn, r)).length,
  };
}

/** Payments received minus refunds. Failed and pending payments are not revenue. */
export const netReceived = (payments: PaymentFact[]) => sum(payments.filter((p) => p.status === "paid").map((p) => p.amount)) - sum(payments.filter((p) => p.status === "refunded").map((p) => p.amount));

export interface Delta { value: number | null; previous: number | null; change: number | null; percent: number | null }
export function delta(value: number | null, previous: number | null): Delta {
  if (value === null || previous === null) return { value, previous, change: null, percent: null };
  return { value, previous, change: value - previous, percent: previous !== 0 ? (100 * (value - previous)) / Math.abs(previous) : null };
}

export type MetricKey = keyof RegionMetrics;
export const METRIC_INFO: Record<MetricKey, { label: string; money?: boolean; percent?: boolean; lowerIsBetter?: boolean; definition: string }> = {
  totalMembers: { label: "Total members", definition: "Individual and business-owner accounts registered by the end of the period, in the region's states (and tiers, when the group names tiers)." },
  newMembers: { label: "New members", definition: "Accounts that registered during the period." },
  activePaid: { label: "Active paid memberships", definition: "Paid member and business plans active on the last day of the period." },
  totalBusinesses: { label: "Business accounts", definition: "Business listings that existed by the end of the period." },
  newBusinesses: { label: "New businesses", definition: "Business listings added during the period." },
  mrr: { label: "Recurring revenue (MRR)", money: true, definition: "Estimated monthly recurring revenue: each active paid plan's monthly price after any current discount (annual plans ÷ 12). An estimate, not money received." },
  revenue: { label: "Revenue received", money: true, definition: "Actual payments received during the period, minus refunds. Failed and pending payments are excluded." },
  sponsorshipRevenue: { label: "Sponsorship revenue", money: true, definition: "Sponsorship and advertising payments received during the period, minus refunds." },
  conversions: { label: "Paid conversions", definition: "Individual members whose paid plan started during the period." },
  conversionRate: { label: "Free-to-paid conversion", percent: true, definition: "Paid conversions ÷ individual members who existed by the end of the period and had no paid plan when it began." },
  cancellations: { label: "Cancellations", lowerIsBetter: true, definition: "Paid plans that were cancelled or ended during the period." },
  churnRate: { label: "Churn", percent: true, lowerIsBetter: true, definition: "Cancellations ÷ paid plans active the day before the period began." },
  appointmentsCompleted: { label: "Appointments completed", definition: "Member appointments marked completed with a date in the period." },
  verifiedListings: { label: "Verified listings", definition: "Business listings that received the Verified badge during the period." },
};

export function compareMetrics(f: Facts, r: DateRange, prev: DateRange) {
  const now = regionMetrics(f, r);
  const before = regionMetrics(f, prev);
  return Object.fromEntries((Object.keys(now) as MetricKey[]).map((k) => [k, delta(now[k], before[k])])) as Record<MetricKey, Delta>;
}

/** One value per trend bucket. */
export function trendSeries(f: Facts, buckets: { range: DateRange }[], metric: MetricKey): number[] {
  return buckets.map((b) => regionMetrics(f, b.range)[metric] ?? 0);
}

/* ───────────────────────── revenue & engagement ───────────────────────── */

export const STREAM_LABEL: Record<RevenueStream, string> = { veteran: "Veteran memberships", civilian: "Civilian memberships", business: "Business memberships", sponsorship: "Sponsorships & advertising", services: "Additional services" };
export const STREAMS: RevenueStream[] = ["veteran", "civilian", "business", "sponsorship", "services"];

export function revenueBreakdown(f: Facts, r: DateRange) {
  const inPeriod = f.payments.filter((p) => within(p.date, r));
  return STREAMS.map((stream) => {
    const p = inPeriod.filter((x) => x.stream === stream);
    const active = f.subscriptions.filter((s) => s.stream === stream && activeOn(s, r.to));
    return {
      stream,
      label: STREAM_LABEL[stream],
      received: sum(p.filter((x) => x.status === "paid").map((x) => x.amount)),
      refunds: sum(p.filter((x) => x.status === "refunded").map((x) => x.amount)),
      net: netReceived(p),
      discounts: sum(p.map((x) => x.discount)) + sum(active.map((s) => s.listMonthly - s.monthly)),
      failed: sum(p.filter((x) => x.status === "failed").map((x) => x.amount)),
      recurring: stream === "sponsorship" || stream === "services" ? null : sum(active.map((s) => s.monthly)),
    };
  });
}

export const ENGAGEMENT_LABEL: Record<EngagementKind | "appointments", string> = {
  directory_search: "Directory searches", profile_view: "Business profile views", resource_view: "Resource views", benefit_view: "Benefit views", service_purchase: "Service purchases", appointments: "Appointments booked",
};

export function engagementSummary(f: Facts, r: DateRange) {
  const events = f.engagement.filter((e) => within(e.date, r));
  const kinds: EngagementKind[] = ["directory_search", "profile_view", "resource_view", "benefit_view", "service_purchase"];
  const counts = kinds.map((k) => ({ key: k as EngagementKind | "appointments", label: ENGAGEMENT_LABEL[k], value: events.filter((e) => e.kind === k).length }));
  counts.push({ key: "appointments", label: ENGAGEMENT_LABEL.appointments, value: f.appointments.filter((a) => within(a.date, r)).length });
  const activeMembers = new Set(events.map((e) => e.userId).filter(Boolean)).size;
  const membersAtEnd = f.members.filter((m) => m.joined <= r.to).length;
  return { counts, activeMembers, activeShare: membersAtEnd > 0 ? (100 * activeMembers) / membersAtEnd : null };
}

/* ───────────────────────── employees ───────────────────────── */

export interface EmployeePerformance {
  staffId: string;
  states: string[];
  newMembers: number;
  conversions: number;
  businessesAdded: number;
  verifiedListings: number;
  appointmentsCompleted: number;
  sponsorshipSales: number;
  sponsorshipCount: number;
}

/**
 * Credit goes to the employee who ORIGINALLY acquired or created the record (`acquiredBy` / `createdBy`), never to
 * whoever last edited it. Region scope limits what is counted to the region's states.
 */
export function employeePerformance(f: Facts, staffId: string, states: string[], r: DateRange): EmployeePerformance {
  const acquired = new Set(f.members.filter((m) => m.acquiredBy === staffId).map((m) => m.id));
  const sales = f.payments.filter((p) => p.stream === "sponsorship" && p.soldBy === staffId && within(p.date, r));
  return {
    staffId, states,
    newMembers: f.members.filter((m) => m.acquiredBy === staffId && within(m.joined, r)).length,
    conversions: f.subscriptions.filter((s) => (s.acquiredBy === staffId || acquired.has(s.subjectId)) && within(s.start, r)).length,
    businessesAdded: f.businesses.filter((b) => b.createdBy === staffId && within(b.added, r)).length,
    verifiedListings: f.businesses.filter((b) => b.verifiedBy === staffId && within(b.verifiedOn, r)).length,
    appointmentsCompleted: f.appointments.filter((a) => a.staffId === staffId && a.status === "completed" && within(a.date, r)).length,
    sponsorshipSales: netReceived(sales),
    sponsorshipCount: sales.filter((s) => s.status === "paid").length,
  };
}

/* ───────────────────────── targets & scoreboard ───────────────────────── */

export const TARGET_METRIC_LABEL: Record<TargetMetric, string> = {
  new_members: "New members", new_businesses: "New businesses", paid_conversions: "Paid conversions", revenue: "Revenue received ($)",
  sponsorship_revenue: "Sponsorship revenue ($)", appointments_completed: "Appointments completed", verified_listings: "Verified listings",
};
export const TARGET_TO_METRIC: Record<TargetMetric, MetricKey> = {
  new_members: "newMembers", new_businesses: "newBusinesses", paid_conversions: "conversions", revenue: "revenue",
  sponsorship_revenue: "sponsorshipRevenue", appointments_completed: "appointmentsCompleted", verified_listings: "verifiedListings",
};
export const EMPLOYEE_TARGET_FIELD: Record<TargetMetric, keyof EmployeePerformance> = {
  new_members: "newMembers", new_businesses: "businessesAdded", paid_conversions: "conversions", revenue: "sponsorshipSales",
  sponsorship_revenue: "sponsorshipSales", appointments_completed: "appointmentsCompleted", verified_listings: "verifiedListings",
};

export function periodKeyFor(period: TargetPeriod, date: string): string {
  const y = date.slice(0, 4);
  const m = Number(date.slice(5, 7));
  if (period === "annual") return y;
  if (period === "quarterly") return `${y}-Q${Math.floor((m - 1) / 3) + 1}`;
  return date.slice(0, 7);
}

export function rangeForKey(key: string): DateRange {
  if (/^\d{4}$/.test(key)) return periodRange("year", `${key}-01-01`);
  const q = /^(\d{4})-Q([1-4])$/.exec(key);
  if (q) return periodRange("quarter", `${q[1]}-${String((Number(q[2]) - 1) * 3 + 1).padStart(2, "0")}-01`);
  return periodRange("month", `${key}-01`);
}

export type TargetStatus = "ahead" | "on_track" | "behind" | "met" | "missed" | "upcoming";
export const TARGET_STATUS_LABEL: Record<TargetStatus, string> = { ahead: "Ahead", on_track: "On track", behind: "Behind", met: "Met", missed: "Missed", upcoming: "Not started" };

/**
 * Transparent pacing rule (published on the page so results can be reproduced):
 *   expected = target × (days elapsed ÷ days in period)
 *   pace = actual ÷ expected → Ahead ≥ 110%, On track ≥ 90%, otherwise Behind.
 * After the period ends: Met when actual ≥ target, otherwise Missed.
 */
export function targetProgress(target: number, actual: number, period: DateRange, today: string) {
  const total = daysIn(period);
  const elapsedDays = today < period.from ? 0 : today > period.to ? total : daysIn({ from: period.from, to: today });
  const elapsed = elapsedDays / total;
  const expected = target * elapsed;
  const progress = target > 0 ? (100 * actual) / target : null;
  let status: TargetStatus;
  if (elapsedDays === 0) status = "upcoming";
  else if (today > period.to) status = actual >= target ? "met" : "missed";
  else {
    const pace = expected > 0 ? actual / expected : 1;
    status = pace >= 1.1 ? "ahead" : pace >= 0.9 ? "on_track" : "behind";
  }
  return { actual, target, expected, elapsed, progress, status };
}

export function scoreTarget(t: PerformanceTarget, actualFor: (t: PerformanceTarget, r: DateRange) => number, today: string) {
  const range = rangeForKey(t.periodKey);
  // `target` is the record itself here; its number stays available as `target.target`.
  return { ...targetProgress(t.target, actualFor(t, range), range, today), target: t, range };
}

/* ───────────────────────── overlap & drill-down ───────────────────────── */

/** Members counted in more than one regional group (shown so overlapping groups are understood, never double counted in totals). */
export function overlapCount(f: Facts, groups: Pick<RegionalGroup, "states" | "tiers">[]): number {
  return f.members.filter((m) => groups.filter((g) => inScope({ kind: "region", group: g }, m.states, m.tiers)).length > 1).length;
}

/** `subjectId` is the member (usr_) or business (biz_) the row is about, for linking. */
export type DrillRow = { id: string; subjectId: string; name: string; detail: string; date: string; amount?: number };

/** The underlying records behind a metric, so every number can be clicked and checked. */
export function drillDown(f: Facts, metric: MetricKey, r: DateRange): DrillRow[] {
  const member = (m: MemberFact): DrillRow => ({ id: m.id, name: m.name, detail: `${m.category === "business_owner" ? "Business owner" : m.category === "veteran" ? "Veteran / Military" : "Civilian"} · ${m.state || "—"} · ${m.tiers.join(", ")}`, date: m.joined, subjectId: m.id });
  const biz = (b: BusinessFact): DrillRow => ({ id: b.id, name: b.name, detail: `${b.state} · ${b.tier}`, date: b.verifiedOn && metric === "verifiedListings" ? b.verifiedOn : b.added, subjectId: b.id });
  const sub = (s: SubscriptionFact, date: string): DrillRow => ({ id: s.id, subjectId: s.subjectId, name: s.subjectName, detail: `${STREAM_LABEL[s.stream]} · ${s.tier} · ${s.state}`, date, amount: s.monthly });
  const pay = (p: PaymentFact): DrillRow => ({ id: p.id, subjectId: p.subjectId, name: p.subjectName, detail: `${STREAM_LABEL[p.stream]} · ${p.status} · ${p.state}`, date: p.date, amount: p.status === "refunded" ? -p.amount : p.amount });
  switch (metric) {
    case "totalMembers": return f.members.filter((m) => m.joined <= r.to).map(member);
    case "newMembers": return f.members.filter((m) => within(m.joined, r)).map(member);
    case "totalBusinesses": return f.businesses.filter((b) => b.added <= r.to).map(biz);
    case "newBusinesses": return f.businesses.filter((b) => within(b.added, r)).map(biz);
    case "verifiedListings": return f.businesses.filter((b) => within(b.verifiedOn, r)).map(biz);
    case "activePaid":
    case "mrr": return f.subscriptions.filter((s) => activeOn(s, r.to)).map((s) => sub(s, s.start));
    case "conversions":
    case "conversionRate": return f.subscriptions.filter((s) => s.stream !== "business" && within(s.start, r)).map((s) => sub(s, s.start));
    case "cancellations":
    case "churnRate": return f.subscriptions.filter((s) => within(s.end, r)).map((s) => sub(s, s.end!));
    case "revenue": return f.payments.filter((p) => within(p.date, r) && (p.status === "paid" || p.status === "refunded")).map(pay);
    case "sponsorshipRevenue": return f.payments.filter((p) => p.stream === "sponsorship" && within(p.date, r) && (p.status === "paid" || p.status === "refunded")).map(pay);
    case "appointmentsCompleted": return f.appointments.filter((a) => a.status === "completed" && within(a.date, r)).map((a) => ({ id: a.id, subjectId: a.memberId, name: a.memberName, detail: `${a.state || "—"} · completed`, date: a.date }));
  }
}
