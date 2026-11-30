/**
 * Pure badge helpers. One badge system covers business and member accounts.
 * Badges are earned through staff review. The one exception (client update §5): badge types marked
 * `autoForPaidPlans` — by default only "Verified Business" — are *derived* for businesses on an active paid plan.
 *
 * Visibility: `public` badges are for everyone; `staff` and `admin` badges are internal and need a permission.
 * These checks keep internal badges out of what the frontend renders and searches. The API must additionally leave
 * them out of every response sent to people who may not see them.
 */
import { hasPermission, isBackOffice } from "../../lib/permissions.ts";
import type { AppUser, BadgeAssignment, BadgeRequest, BusinessBadge } from "../../types/index.ts";

type Viewer = Pick<AppUser, "role" | "permissions"> | null | undefined;

export function canViewBadge(badge: Pick<BusinessBadge, "visibility">, viewer: Viewer): boolean {
  const v = badge.visibility ?? "public";
  if (v === "public") return true;
  return isBackOffice(viewer) && hasPermission(viewer, v === "staff" ? "badges.view_internal" : "badges.view_admin");
}

export const visibleBadges = (badges: BusinessBadge[], viewer: Viewer) => badges.filter((b) => canViewBadge(b, viewer));
export const isInternalBadge = (b: Pick<BusinessBadge, "visibility">) => (b.visibility ?? "public") !== "public";
export const appliesToBusiness = (b: Pick<BusinessBadge, "appliesTo">) => b.appliesTo !== "member";
export const appliesToMember = (b: Pick<BusinessBadge, "appliesTo">) => b.appliesTo !== "business";

/** Ids of the badges a business or member currently holds (revoked or switched-off assignments don't count). */
export function activeBadgeIds(assignments: BadgeAssignment[], subjectId: string): string[] {
  return assignments.filter((a) => (a.businessId === subjectId || a.memberId === subjectId) && a.status === "active" && !a.hidden).map((a) => a.badgeId);
}

/** Badge types a business gets automatically because it's on an active paid plan. */
export function autoBadgeIds(badges: BusinessBadge[], onPaidPlan: boolean): string[] {
  return onPaidPlan ? badges.filter((b) => b.autoForPaidPlans && appliesToBusiness(b)).map((b) => b.id) : [];
}

/**
 * Badges a business or member holds, in the admin-defined display order. Inactive badge types are hidden, and
 * internal badges are only returned when `viewer` may see them (no viewer = the public).
 */
export function badgesFor(
  badges: BusinessBadge[],
  assignments: BadgeAssignment[],
  subjectId: string,
  opts: { includeInactive?: boolean; onPaidPlan?: boolean; viewer?: Viewer } = {},
): BusinessBadge[] {
  const held = new Set([...activeBadgeIds(assignments, subjectId), ...autoBadgeIds(badges, !!opts.onPaidPlan)]);
  return visibleBadges(badges, opts.viewer)
    .filter((b) => held.has(b.id) && (opts.includeInactive || b.active))
    .sort((a, b) => a.sortOrder - b.sortOrder);
}

/** Does a business hold every selected badge? (AND semantics: each added filter narrows results.) */
export function hasAllBadges(heldIds: string[], selected: string[]): boolean {
  return selected.every((id) => heldIds.includes(id));
}

export type BadgeState = "active" | "pending" | "rejected" | "revoked" | "none";

/** Where a business stands for one badge type, for the owner's "request a badge" screen. */
export function badgeState(badgeId: string, businessId: string, assignments: BadgeAssignment[], requests: BadgeRequest[]): BadgeState {
  if (assignments.some((a) => a.businessId === businessId && a.badgeId === badgeId && a.status === "active")) return "active";
  const mine = requests.filter((r) => r.businessId === businessId && r.badgeId === badgeId).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  if (mine[0]?.status === "pending") return "pending";
  if (assignments.some((a) => a.businessId === businessId && a.badgeId === badgeId && a.status === "revoked")) return "revoked";
  if (mine[0]?.status === "rejected") return "rejected";
  return "none";
}
