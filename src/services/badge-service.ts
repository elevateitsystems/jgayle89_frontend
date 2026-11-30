import { badgeAssignments as seedAssignments, badgeRequests as seedRequests, badges as seedBadges, memberBadgeAssignments } from "@/lib/mock-data/badges";
import { appliesToBusiness, appliesToMember, canViewBadge, isInternalBadge } from "@/features/badges/rules";
import { userStore } from "@/services/user-service";
import { createCollectionStore, delay } from "@/lib/demo-store";
import { daysFromToday } from "@/lib/date";
import { newId } from "@/lib/slug";
import { businessStore } from "@/services/business-service";
import { requirePermission, type Requester, type Reviewer } from "@/services/actor";
import { auditService } from "@/services/audit-service";
import type { AuditEntry, BadgeAssignment, BadgeDocument, BadgeRequest, BusinessBadge } from "@/types";

/**
 * Badge & verification data layer (demo implementation).
 * Only staff (verification.review / badges.manage) or admins can create an assignment. Membership,
 * billing and the owner dashboard have no path to one. (Paid plans *derive* the auto-award badge — see features/badges/rules.)
 */
export const badgeStore = createCollectionStore<BusinessBadge>("badges", seedBadges);
export const assignmentStore = createCollectionStore<BadgeAssignment>("badge-assignments", [...seedAssignments, ...memberBadgeAssignments]);
export const badgeRequestStore = createCollectionStore<BadgeRequest>("badge-requests", seedRequests);

export type BadgeInput = Omit<BusinessBadge, "id" | "sortOrder">;
export interface BadgeSubject {
  businessId?: string;
  memberId?: string;
}

const badges = () => badgeStore.getSnapshot();
const assignments = () => assignmentStore.getSnapshot();
const requests = () => badgeRequestStore.getSnapshot();
const today = () => daysFromToday(0);

function activeBadge(id: string) {
  const b = badges().find((x) => x.id === id);
  if (!b) throw new Error("Badge not found.");
  return b;
}

/** A badge the actor may not see doesn't exist as far as they're concerned. */
function visibleBadge(id: string, actor: Reviewer) {
  const b = activeBadge(id);
  if (!canViewBadge(b, actor)) throw new Error("Badge not found.");
  return b;
}

const restrictedTo = (b: BusinessBadge): AuditEntry["restricted"] => (b.visibility === "public" ? undefined : b.visibility);

const subjectName = (s: BadgeSubject) =>
  (s.businessId ? businessStore.getSnapshot().find((b) => b.id === s.businessId)?.name : userStore.getSnapshot().find((u) => u.id === s.memberId)?.name) ?? s.businessId ?? s.memberId ?? "";

const sameSubject = (a: BadgeAssignment, s: BadgeSubject) => (s.businessId ? a.businessId === s.businessId : a.memberId === s.memberId);

/** Create (or reactivate) the assignment. Shared by request approval and manual assignment. */
function grant(subject: BadgeSubject, badgeId: string, verifiedBy: string, verifiedOn: string): BadgeAssignment {
  const existing = assignments().find((a) => sameSubject(a, subject) && a.badgeId === badgeId);
  if (existing?.status === "active") return existing;
  const next: BadgeAssignment = {
    id: existing?.id ?? newId("ba"), ...subject, badgeId, status: "active", verifiedOn, verifiedBy,
  };
  assignmentStore.set(existing ? assignments().map((a) => (a.id === existing.id ? next : a)) : [...assignments(), next]);
  return next;
}

/** Internal and member-only badges can't be earned automatically. */
const normalize = <T extends Partial<BadgeInput>>(input: T, merged: BadgeInput | BusinessBadge): T =>
  isInternalBadge(merged) || !appliesToBusiness(merged) ? { ...input, autoForPaidPlans: false } : input;

export const badgeService = {
  // ---- Admin: badge types
  async create(input: BadgeInput, admin: Reviewer): Promise<BusinessBadge> {
    await delay(400);
    requirePermission(admin, "badge_types.manage", "create badge types");
    if (!canViewBadge(input, admin)) throw new Error("You can't create a badge you wouldn't be able to see.");
    if (badges().some((b) => b.name.toLowerCase() === input.name.trim().toLowerCase())) throw new Error("A badge with that name already exists.");
    const badge: BusinessBadge = { ...normalize(input, input), name: input.name.trim(), id: newId("badge"), sortOrder: Math.max(0, ...badges().map((b) => b.sortOrder)) + 1 };
    badgeStore.set([...badges(), badge]);
    auditService.record(admin, "badges", "created badge type", { id: badge.id, name: badge.name }, undefined, restrictedTo(badge));
    return badge;
  },

  async update(id: string, input: Partial<BadgeInput>, admin: Reviewer): Promise<BusinessBadge> {
    await delay(400);
    requirePermission(admin, "badge_types.manage", "edit badge types");
    const current = visibleBadge(id, admin);
    if (input.name && badges().some((b) => b.id !== id && b.name.toLowerCase() === input.name!.trim().toLowerCase())) throw new Error("A badge with that name already exists.");
    const merged = { ...current, ...input };
    if (!canViewBadge(merged, admin)) throw new Error("You can't hide a badge from yourself.");
    if (!appliesToBusiness(merged) && assignments().some((a) => a.badgeId === id && a.businessId && a.status === "active")) throw new Error("Businesses still hold this badge. Remove those assignments first.");
    if (!appliesToMember(merged) && assignments().some((a) => a.badgeId === id && a.memberId && a.status === "active")) throw new Error("Members still hold this badge. Remove those assignments first.");
    const next = { ...current, ...normalize(input, merged), ...(input.name ? { name: input.name.trim() } : {}) };
    badgeStore.set(badges().map((b) => (b.id === id ? next : b)));
    const action = input.active !== undefined && input.active !== current.active ? (input.active ? "activated badge type" : "deactivated badge type") : current.name !== next.name ? "renamed badge type" : "edited badge type";
    // If either the old or new visibility is internal, keep the history entry internal too.
    auditService.record(admin, "badges", action, { id, name: next.name }, current.name !== next.name ? `“${current.name}” → “${next.name}”` : undefined, restrictedTo(next) ?? restrictedTo(current));
    return next;
  },

  /** Delete a badge type together with its assignments and requests. */
  async remove(id: string, admin: Reviewer): Promise<void> {
    await delay(350);
    requirePermission(admin, "badge_types.manage", "delete badge types");
    const current = visibleBadge(id, admin);
    badgeStore.set(badges().filter((b) => b.id !== id));
    assignmentStore.set(assignments().filter((a) => a.badgeId !== id));
    badgeRequestStore.set(requests().filter((r) => r.badgeId !== id));
    auditService.record(admin, "badges", "deleted badge type", { id, name: current.name }, undefined, restrictedTo(current));
  },

  // ---- Owner: request a badge
  async request(input: { businessId: string; badgeId: string; note: string; documents: BadgeDocument[] }, requester: Requester): Promise<BadgeRequest> {
    await delay(600);
    const business = businessStore.getSnapshot().find((b) => b.id === input.businessId);
    if (!business) throw new Error("Business not found.");
    if (business.ownerId !== requester.id) throw new Error("You can only request badges for businesses you own.");
    const badge = activeBadge(input.badgeId);
    if (!badge.active || isInternalBadge(badge) || !appliesToBusiness(badge)) throw new Error("This badge isn't currently available.");
    if (assignments().some((a) => a.businessId === business.id && a.badgeId === badge.id && a.status === "active")) throw new Error("This business already has that badge.");
    if (requests().some((r) => r.businessId === business.id && r.badgeId === badge.id && r.status === "pending")) throw new Error("A request for this badge is already pending.");
    if (badge.requiresDocuments && input.documents.length === 0) throw new Error("Attach at least one supporting document.");
    const req: BadgeRequest = {
      id: newId("bq"), businessId: business.id, businessName: business.name, badgeId: badge.id,
      requesterId: requester.id, requesterName: requester.name, status: "pending",
      note: input.note.trim(), documents: input.documents, createdAt: new Date().toISOString(),
    };
    badgeRequestStore.set([req, ...requests()]);
    return req;
  },

  // ---- Staff: review a request
  async review(id: string, decision: "approve" | "reject", input: { verifiedOn: string; note: string }, reviewer: Reviewer): Promise<BadgeRequest> {
    await delay(600);
    requirePermission(reviewer, "verification.review", "review verification requests");
    const req = requests().find((r) => r.id === id);
    if (!req) throw new Error("Request not found.");
    visibleBadge(req.badgeId, reviewer);
    if (req.status !== "pending") throw new Error("This request has already been reviewed.");
    if (decision === "reject" && input.note.trim().length < 5) throw new Error("Add a short note explaining why it was rejected.");
    if (decision === "approve") {
      if (!input.verifiedOn) throw new Error("Record the verification date.");
      if (input.verifiedOn > today()) throw new Error("The verification date can't be in the future.");
      grant({ businessId: req.businessId }, req.badgeId, reviewer.name, input.verifiedOn);
    }
    const next: BadgeRequest = {
      ...req, status: decision === "approve" ? "approved" : "rejected", reviewerName: reviewer.name,
      reviewNote: input.note.trim() || undefined, reviewedOn: today(), verifiedOn: decision === "approve" ? input.verifiedOn : undefined,
    };
    badgeRequestStore.set(requests().map((r) => (r.id === id ? next : r)));
    return next;
  },

  // ---- Staff: manual assign / revoke
  async assign(subject: BadgeSubject, badgeId: string, verifiedOn: string, staff: Reviewer): Promise<BadgeAssignment> {
    await delay(400);
    requirePermission(staff, "badges.manage", "assign badges");
    const badge = visibleBadge(badgeId, staff);
    if (subject.businessId) {
      if (!businessStore.getSnapshot().some((b) => b.id === subject.businessId)) throw new Error("Business not found.");
      if (!appliesToBusiness(badge)) throw new Error("That badge is for member accounts only.");
    } else {
      if (!userStore.getSnapshot().some((u) => u.id === subject.memberId && u.role === "user")) throw new Error("Member not found.");
      if (!appliesToMember(badge)) throw new Error("That badge is for business accounts only.");
    }
    if (!badge.active) throw new Error("Inactive badges can't be assigned.");
    if (verifiedOn > today()) throw new Error("The verification date can't be in the future.");
    if (assignments().some((a) => sameSubject(a, subject) && a.badgeId === badgeId && a.status === "active")) throw new Error("This account already has that badge.");
    const a = grant(subject, badgeId, staff.name, verifiedOn);
    auditService.record(staff, "badges", "assigned badge", { id: a.id, name: `${badge.name} · ${subjectName(subject)}` }, undefined, restrictedTo(badge));
    return a;
  },

  /** Turn an assignment off (hidden) or back on, without revoking it. */
  async setAssignmentVisible(assignmentId: string, visible: boolean, staff: Reviewer): Promise<void> {
    await delay(250);
    requirePermission(staff, "badges.manage", "turn badges on or off");
    const current = assignments().find((a) => a.id === assignmentId);
    if (!current || current.status !== "active") throw new Error("That badge isn't currently assigned.");
    const badge = visibleBadge(current.badgeId, staff);
    assignmentStore.set(assignments().map((a) => (a.id === assignmentId ? { ...a, hidden: !visible } : a)));
    auditService.record(staff, "badges", visible ? "turned badge on" : "turned badge off", { id: assignmentId, name: `${badge.name} · ${subjectName(current)}` }, undefined, restrictedTo(badge));
  },

  async revoke(assignmentId: string, reason: string, staff: Reviewer): Promise<BadgeAssignment> {
    await delay(400);
    requirePermission(staff, "badges.manage", "revoke badges");
    const current = assignments().find((a) => a.id === assignmentId);
    if (!current || current.status !== "active") throw new Error("That badge isn't currently assigned.");
    const badge = visibleBadge(current.badgeId, staff);
    if (reason.trim().length < 5) throw new Error("Add a short reason for revoking this badge.");
    const next: BadgeAssignment = { ...current, status: "revoked", revokedOn: today(), revokedBy: staff.name, revokedReason: reason.trim() };
    assignmentStore.set(assignments().map((a) => (a.id === assignmentId ? next : a)));
    auditService.record(staff, "badges", "removed badge", { id: assignmentId, name: `${badge.name} · ${subjectName(current)}` }, reason.trim(), restrictedTo(badge));
    return next;
  },

  reset() {
    badgeStore.reset();
    assignmentStore.reset();
    badgeRequestStore.reset();
  },
};
