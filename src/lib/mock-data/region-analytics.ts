/**
 * DEMO DATA — regional analytics: who acquired / maintains accounts, regional and employee targets, report access,
 * and a deterministic stream of engagement events (searches, profile views, resource and benefit views).
 * Replace with the analytics API. Dates are relative to today so the dashboard always has a current period.
 */
import { daysFromToday } from "../date.ts";
import { businesses } from "../../data/businesses.ts";
import { users } from "../../data/users.ts";
import { campaigns } from "./advertising.ts";
import type { AccountAttribution, EngagementEvent, EngagementKind, PerformanceTarget, ReportAccess } from "../../types/index.ts";

const SOUTHEAST = ["FL", "GA", "AL", "SC", "NC", "TN"];
const WEST = ["TX", "OK", "LA", "AZ", "CO", "CA", "NV", "NM"];

/** Staff who acquired each member: the Southeast team splits its states; Sam covers the West; partnerships covers the rest. */
function acquirerFor(state: string | undefined, i: number): string | undefined {
  if (!state) return undefined;
  if (SOUTHEAST.includes(state)) return i % 2 === 0 ? "usr_002" : "usr_018";
  if (WEST.includes(state)) return "usr_002";
  return i % 3 === 0 ? undefined : "usr_019"; // some members signed themselves up
}

export const attributions: AccountAttribution[] = [
  ...users
    .filter((u) => u.role === "user")
    .map((u, i) => ({ u, i, by: acquirerFor(u.location?.state, i) }))
    .filter((x) => x.by)
    .map(({ u, i, by }) => ({
      id: `member:${u.id}`, kind: "member" as const, subjectId: u.id, acquiredBy: by, acquiredAt: u.createdAt,
      // Accounts later handed to another employee keep their original acquirer.
      ...(i % 4 === 1 ? { maintainedBy: "usr_018", maintainedAt: daysFromToday(-10) } : {}),
    })),
  ...businesses.map((b, i) => ({
    id: `business:${b.id}`, kind: "business" as const, subjectId: b.id,
    acquiredBy: ["usr_002", "usr_001", "usr_002", "usr_018"][i % 4], acquiredAt: b.createdAt,
    ...(i % 3 === 0 ? { maintainedBy: "usr_002", maintainedAt: daysFromToday(-5) } : {}),
  })),
  ...campaigns.map((c, i) => ({ id: `campaign:${c.id}`, kind: "campaign" as const, subjectId: c.id, acquiredBy: i % 3 === 0 ? "usr_002" : "usr_019", acquiredAt: c.createdAt.slice(0, 10) })),
];

const today = daysFromToday(0);
const month = today.slice(0, 7);
const quarter = `${today.slice(0, 4)}-Q${Math.floor((Number(today.slice(5, 7)) - 1) / 3) + 1}`;
const year = today.slice(0, 4);

const t = (id: string, p: Omit<PerformanceTarget, "id" | "updatedByName" | "updatedAt">): PerformanceTarget => ({ id, ...p, updatedByName: "Demo Admin", updatedAt: `${daysFromToday(-20)}T15:00:00Z` });

export const performanceTargets: PerformanceTarget[] = [
  t("tgt_r1_m_members", { subject: "region", subjectId: "reg_one", metric: "new_members", period: "monthly", periodKey: month, target: 4 }),
  t("tgt_r1_q_conv", { subject: "region", subjectId: "reg_one", metric: "paid_conversions", period: "quarterly", periodKey: quarter, target: 6 }),
  t("tgt_r1_y_rev", { subject: "region", subjectId: "reg_one", metric: "revenue", period: "annual", periodKey: year, target: 9000 }),
  t("tgt_se_q_members", { subject: "region", subjectId: "reg_southeast_pro", metric: "new_members", period: "quarterly", periodKey: quarter, target: 3 }),
  t("tgt_se_y_rev", { subject: "region", subjectId: "reg_southeast_pro", metric: "revenue", period: "annual", periodKey: year, target: 2500 }),
  t("tgt_gl_q_members", { subject: "region", subjectId: "reg_great_lakes", metric: "new_members", period: "quarterly", periodKey: quarter, target: 4 }),
  t("tgt_gl_y_biz", { subject: "region", subjectId: "reg_great_lakes", metric: "new_businesses", period: "annual", periodKey: year, target: 3 }),
  t("tgt_sam_q_members", { subject: "employee", subjectId: "usr_002", metric: "new_members", period: "quarterly", periodKey: quarter, target: 5 }),
  t("tgt_sam_y_biz", { subject: "employee", subjectId: "usr_002", metric: "new_businesses", period: "annual", periodKey: year, target: 10 }),
  t("tgt_priya_q_appts", { subject: "employee", subjectId: "usr_018", metric: "appointments_completed", period: "quarterly", periodKey: quarter, target: 6 }),
  t("tgt_dorian_y_spons", { subject: "employee", subjectId: "usr_019", metric: "sponsorship_revenue", period: "annual", periodKey: year, target: 4000 }),
];

export const reportAccess: ReportAccess[] = [
  { id: "usr_002", regions: "assigned", reports: ["overview", "trends", "employees", "engagement", "targets"], updatedByName: "Demo Admin", updatedAt: "2026-11-20T15:00:00Z" },
  { id: "usr_019", regions: "all", reports: ["overview", "trends", "revenue"], updatedByName: "Demo Admin", updatedAt: "2026-11-20T15:00:00Z" },
];

function hash(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

const KINDS: [EngagementKind, number][] = [["directory_search", 5], ["profile_view", 4], ["resource_view", 2], ["benefit_view", 2]];

/**
 * Sample engagement for every member from the day they joined: a few searches, profile views and resource/benefit
 * views per month, varying by member. Deterministic, so the dashboard is stable between reloads.
 */
export function sampleEngagement(): EngagementEvent[] {
  const out: EngagementEvent[] = [];
  for (const u of users.filter((x) => x.role === "user")) {
    const seed = hash(u.id);
    const activity = 0.3 + (seed % 100) / 100; // 0.3–1.3 events multiplier
    for (let day = -400; day <= 0; day += 3) {
      const date = daysFromToday(day);
      if (date < u.createdAt) continue;
      KINDS.forEach(([kind, perMonth], k) => {
        const roll = hash(`${u.id}:${day}:${k}`) % 1000;
        if (roll < (perMonth * activity * 1000) / 10) out.push({ id: `ev_${u.id}_${day}_${k}`, kind, date, userId: u.id, state: u.location?.state });
      });
    }
  }
  return out;
}
