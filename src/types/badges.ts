/**
 * Business badges and the verification workflow. Badges are granted by staff review — except badge types an
 * admin marks `autoForPaidPlans` (by default only "Verified Business", per the client's 2026-11 update).
 */

export type BadgeIconKey = "shield-check" | "medal" | "handshake" | "siren" | "percent" | "star" | "flag" | "award" | "heart" | "utensils" | "flask";
export type BadgeTone = "olive" | "brass" | "sand" | "slate" | "red";

/** Who may know a badge exists. `staff` and `admin` badges are internal. */
export type BadgeVisibility = "public" | "staff" | "admin";
/** Which kind of account a badge can be assigned to. */
export type BadgeAppliesTo = "business" | "member" | "both";

/** A badge type. One system covers business and individual member accounts. */
export interface BusinessBadge {
  id: string;
  name: string;
  description: string;
  /** What staff look for before approving. */
  criteria: string;
  icon: BadgeIconKey;
  tone: BadgeTone;
  active: boolean;
  requiresDocuments: boolean;
  sortOrder: number;
  /** Held automatically by every business on an active paid business plan (no review). */
  autoForPaidPlans?: boolean;
  visibility: BadgeVisibility;
  appliesTo: BadgeAppliesTo;
  /** Uploaded icon (data URL in the demo); replaces the built-in `icon` when set. */
  iconImage?: string;
}

export type BadgeAssignmentStatus = "active" | "revoked";

/** A badge a business or member currently holds (or held). Only staff/admin create these. Exactly one subject id is set. */
export interface BadgeAssignment {
  id: string;
  businessId?: string;
  /** AppUser.id when the badge belongs to an individual member account. */
  memberId?: string;
  badgeId: string;
  status: BadgeAssignmentStatus;
  verifiedOn: string; // ISO date
  verifiedBy: string;
  revokedOn?: string;
  revokedBy?: string;
  revokedReason?: string;
  /** Staff switched the badge off without revoking it (hidden publicly, easy to turn back on). */
  hidden?: boolean;
}

export type BadgeRequestStatus = "pending" | "approved" | "rejected";

export interface BadgeDocument {
  id: string;
  name: string;
  size: number;
  type: string;
  /** Data URL in the demo; an uploaded file URL once the API exists. */
  url: string;
}

export interface BadgeRequest {
  id: string;
  businessId: string;
  businessName: string;
  badgeId: string;
  requesterId: string;
  requesterName: string;
  status: BadgeRequestStatus;
  note: string;
  documents: BadgeDocument[];
  createdAt: string; // ISO datetime
  reviewerName?: string;
  reviewNote?: string;
  reviewedOn?: string; // ISO date
  /** Date staff recorded the verification (may differ from the review date). */
  verifiedOn?: string;
}
