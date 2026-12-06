import type { AppUser, Permission, UserRole } from "@/types";

/**
 * Role-based access rules for the FRONTEND. These only decide what the UI shows;
 * they are a convenience, not security. The backend must enforce the same rules
 * on every request. Pure module (no runtime imports) so it can be unit-tested.
 *
 * Roles: admin (everything) · staff (assigned permissions) · user (registered member).
 * Veteran / Civilian is a profile attribute (AppUser.userType), never a role here.
 */

export const PERMISSION_AREAS = ["Listings", "Members & regions", "Reviews", "Membership & revenue", "Financial readiness", "Content", "System"] as const;
export type PermissionArea = (typeof PERMISSION_AREAS)[number];

export interface PermissionInfo {
  id: Permission;
  area: PermissionArea;
  label: string;
  description: string;
  /** Unlocks an action or private data inside a section rather than a section of its own. */
  capability?: boolean;
}

/**
 * Every permission an admin can grant to a staff member. The staff UI, nav and route checks
 * all read this list, so adding one here (plus a section that requires it) is all a new area needs.
 */
export const STAFF_PERMISSIONS: PermissionInfo[] = [
  { id: "businesses.manage", area: "Listings", label: "Manage business listings", description: "Add, edit and delete business listings." },
  { id: "photos.upload", area: "Listings", label: "Upload business photos", description: "Add or replace cover and profile photos." },
  { id: "csv.import", area: "Listings", label: "Import businesses (CSV)", description: "Bulk-add listings from a CSV file." },
  { id: "categories.manage", area: "Listings", label: "Create & edit categories", description: "Create, rename, reorder, activate or deactivate primary business categories." },
  { id: "subcategories.manage", area: "Listings", label: "Create & edit subcategories", description: "Create, rename, move, activate or deactivate subcategories." },
  { id: "badges.manage", area: "Listings", label: "Manage badges", description: "Assign and revoke badges on business and member accounts." },
  { id: "badge_types.manage", area: "Listings", label: "Create & edit badge types", description: "Create, edit and remove badge types, their icons, visibility and availability." },
  { id: "badges.view_internal", area: "Listings", label: "See Staff Only badges", description: "See, search and filter by badges marked Staff Only." },
  { id: "badges.view_admin", area: "Listings", label: "See Admin Only badges", description: "See badges marked Admin Only. Grant sparingly." },
  { id: "users.manage", area: "Members & regions", label: "Manage members", description: "View, search and filter members and suspend or reactivate accounts." },
  { id: "members.view_dob", area: "Members & regions", label: "View dates of birth", description: "See private dates of birth and search by birthday.", capability: true },
  { id: "regions.manage", area: "Members & regions", label: "Manage regional groups", description: "Create, edit, delete and assign regional groups and teams. Without it, staff see only their own regions.", capability: true },
  { id: "regional_targets.manage", area: "Members & regions", label: "Set regional targets", description: "Create and edit regional and employee performance targets, and credit accounts to the employee who acquired them.", capability: true },
  { id: "edits.review", area: "Reviews", label: "Review business edit requests", description: "Approve, reject or request changes to owner edit requests." },
  { id: "verification.review", area: "Reviews", label: "Review business verification", description: "Review badge requests and supporting documents." },
  { id: "sponsorships.review", area: "Reviews", label: "Review sponsorships", description: "Approve, reject and schedule sponsorship campaigns." },
  { id: "advertising.review", area: "Reviews", label: "Review advertising", description: "Approve, reject and schedule advertising campaigns." },
  { id: "offers.manage", area: "Reviews", label: "Manage offers & freebies", description: "Create, edit, approve, deactivate and remove business offers and Freebies & Discounts listings." },
  { id: "appointments.manage", area: "Reviews", label: "Manage appointments", description: "Assign, confirm, complete or cancel member appointment requests." },
  { id: "plans.manage", area: "Membership & revenue", label: "Manage membership plans", description: "Create and edit plans, prices and plan features." },
  { id: "subscriptions.manage", area: "Membership & revenue", label: "Manage subscriptions & discounts", description: "Change plans, cancel subscriptions and apply discounts." },
  { id: "payments.view", area: "Membership & revenue", label: "View payments", description: "See membership and advertising transactions." },
  { id: "ad_products.manage", area: "Membership & revenue", label: "Manage sponsorship products", description: "Edit advertising products, sponsorship packages and promotional credits." },
  { id: "campaigns.view", area: "Membership & revenue", label: "View advertising campaigns", description: "See every advertising and sponsorship campaign." },
  { id: "sponsorships.manage", area: "Membership & revenue", label: "Assign sponsorships", description: "Assign sponsorship packages and promotions to businesses." },
  { id: "services.manage", area: "Membership & revenue", label: "Manage services & orders", description: "Edit marketplace services and update the status of purchased services." },
  { id: "services.discounts", area: "Membership & revenue", label: "Apply service discounts", description: "Create promotions directly. Without it, staff can only request a discount for admin approval." },
  { id: "financial.view", area: "Financial readiness", label: "View assigned financial profiles", description: "Open Financial Snapshot Management and the cases assigned to them." },
  { id: "financial.view_all", area: "Financial readiness", label: "View every financial case", description: "See all members' cases, not only those assigned to them.", capability: true },
  { id: "financial.drafts", area: "Financial readiness", label: "Create & edit snapshot drafts", description: "Verify inputs, add modules, findings and resources in drafts.", capability: true },
  { id: "financial.assumptions", area: "Financial readiness", label: "Change planning assumptions", description: "Adjust a case's planning assumptions and proposed targets.", capability: true },
  { id: "financial.goals", area: "Financial readiness", label: "Manage goals & action plans", description: "Edit member goals and the three-action plan in drafts.", capability: true },
  { id: "financial.internal_notes", area: "Financial readiness", label: "View internal notes", description: "Read and write confidential staff notes. Never shown to members.", capability: true },
  { id: "financial.publish", area: "Financial readiness", label: "Publish & revise snapshots", description: "Publish Financial Snapshots to members and issue revisions.", capability: true },
  { id: "financial.export", area: "Financial readiness", label: "Download & export", description: "Download snapshot PDFs and export case lists.", capability: true },
  { id: "financial.settings", area: "Financial readiness", label: "Manage financial settings", description: "Pricing, discounts, included appointments, availability, modules, assumptions and reference data." },
  { id: "financial.analytics", area: "Financial readiness", label: "View financial analytics", description: "Aggregate booking, completion and publication figures. No personal financial records." },
  { id: "events.manage", area: "Content", label: "Manage events", description: "Add, edit, publish and delete events." },
  { id: "benefits.manage", area: "Content", label: "Manage benefits", description: "Edit entries in the veteran benefits directory." },
  { id: "resources.manage", area: "Content", label: "Manage resources", description: "Edit resources, their images and videos, and the Resources page banner." },
  { id: "reports.view", area: "System", label: "View reports", description: "Open Reports & Analytics." },
  { id: "business_analytics.view", area: "System", label: "View business analytics", description: "See analytics for any business." },
  { id: "activity.view", area: "System", label: "View the activity log", description: "See who changed what in the back office." },
  { id: "settings.manage", area: "System", label: "Manage settings", description: "Change site-wide settings." },
];

export const ALL_PERMISSION_IDS = STAFF_PERMISSIONS.map((p) => p.id);

type Actor = (Pick<AppUser, "role" | "permissions"> & Pick<Partial<AppUser>, "blockedSections">) | null | undefined;

export const isBackOffice = (u: Actor): boolean => !!u && (u.role === "admin" || u.role === "staff");
export const isAdmin = (u: Actor): boolean => !!u && u.role === "admin";

/** Admin always passes; staff need the permission assigned; users and guests never do. */
export function hasPermission(u: Actor, permission: Permission): boolean {
  if (!u) return false;
  if (u.role === "admin") return true;
  return u.role === "staff" && u.permissions.includes(permission);
}

/** Keep only valid permission ids (drops unknown ones). */
export function sanitizePermissions(input: readonly string[]): Permission[] {
  return ALL_PERMISSION_IDS.filter((id) => input.includes(id));
}

export type AdminSectionId =
  | "dashboard"
  | "businesses"
  | "edit-requests"
  | "verification"
  | "badges"
  | "photos"
  | "events"
  | "import"
  | "categories"
  | "benefits"
  | "users"
  | "staff"
  | "plans"
  | "subscriptions"
  | "ad-products"
  | "campaigns"
  | "sponsorship-approvals"
  | "sponsorship-packages"
  | "sponsorship-operations"
  | "advertising-reviews"
  | "payments"
  | "reports"
  | "settings"
  | "freebies"
  | "business-offers"
  | "services"
  | "service-orders"
  | "appointments"
  | "business-analytics"
  | "activity"
  | "regions"
  | "resources"
  | "features"
  | "financial";

type Requirement =
  | { kind: "backoffice" }
  | { kind: "permission"; permission: Permission }
  | { kind: "any"; permissions: Permission[] }
  | { kind: "admin" };

export interface AdminSection {
  id: AdminSectionId;
  label: string;
  /** Label shown to staff when it differs from the administrator wording. */
  staffLabel?: string;
  href: string;
  exact?: boolean;
  requires: Requirement;
}

/** Sidebar groups, in display order. */
export const ADMIN_GROUPS = ["Overview", "Listings & people", "Reviews", "Membership & revenue", "Content", "System"] as const;
export type AdminGroup = (typeof ADMIN_GROUPS)[number];

const perm = (permission: Permission): Requirement => ({ kind: "permission", permission });
const anyOf = (...permissions: Permission[]): Requirement => ({ kind: "any", permissions });

/** Single source of truth for admin/staff navigation AND route protection. */
export const ADMIN_SECTIONS: (AdminSection & { group: AdminGroup })[] = [
  { id: "dashboard", group: "Overview", label: "Overview", href: "/admin", exact: true, requires: { kind: "backoffice" } },
  { id: "businesses", group: "Listings & people", label: "Business Management", staffLabel: "Business Listings", href: "/admin/businesses", requires: perm("businesses.manage") },
  { id: "categories", group: "Listings & people", label: "Business Categories", href: "/admin/categories", requires: anyOf("categories.manage", "subcategories.manage") },
  { id: "badges", group: "Listings & people", label: "Badges", staffLabel: "Badge Management", href: "/admin/badges", requires: anyOf("badges.manage", "badge_types.manage", "badges.view_internal", "badges.view_admin") },
  { id: "users", group: "Listings & people", label: "User Management", href: "/admin/users", requires: perm("users.manage") },
  { id: "regions", group: "Listings & people", label: "Regional Groups", staffLabel: "My Regions", href: "/admin/regions", requires: { kind: "backoffice" } },
  { id: "financial", group: "Listings & people", label: "Financial Snapshots", href: "/admin/financial", requires: anyOf("financial.view", "financial.analytics", "financial.settings") },
  { id: "staff", group: "Listings & people", label: "Staff Management", href: "/admin/staff", requires: { kind: "admin" } },
  { id: "edit-requests", group: "Reviews", label: "Business Edit Requests", href: "/admin/edit-requests", requires: perm("edits.review") },
  { id: "verification", group: "Reviews", label: "Business Verification", href: "/admin/verification", requires: perm("verification.review") },
  { id: "sponsorship-approvals", group: "Reviews", label: "Sponsorship Approvals", href: "/admin/sponsorship-approvals", requires: perm("sponsorships.review") },
  { id: "sponsorship-operations", group: "Reviews", label: "Sponsorship Operations", staffLabel: "Sponsorship Requests", href: "/admin/sponsorship-operations", requires: anyOf("sponsorships.review", "sponsorships.manage") },
  { id: "advertising-reviews", group: "Reviews", label: "Advertising Reviews", href: "/admin/advertising-reviews", requires: perm("advertising.review") },
  { id: "business-offers", group: "Reviews", label: "Business Offers", href: "/admin/business-offers", requires: perm("offers.manage") },
  { id: "appointments", group: "Reviews", label: "Appointments", href: "/admin/appointments", requires: perm("appointments.manage") },
  { id: "plans", group: "Membership & revenue", label: "Membership Plans", href: "/admin/plans", requires: perm("plans.manage") },
  { id: "subscriptions", group: "Membership & revenue", label: "Subscriptions", href: "/admin/subscriptions", requires: perm("subscriptions.manage") },
  { id: "ad-products", group: "Membership & revenue", label: "Sponsorship Products", href: "/admin/ad-products", requires: perm("ad_products.manage") },
  { id: "sponsorship-packages", group: "Membership & revenue", label: "Sponsorship Packages", href: "/admin/sponsorship-packages", requires: perm("ad_products.manage") },
  { id: "campaigns", group: "Membership & revenue", label: "Advertising Campaigns", href: "/admin/campaigns", requires: perm("campaigns.view") },
  { id: "payments", group: "Membership & revenue", label: "Payments & Transactions", href: "/admin/payments", requires: perm("payments.view") },
  { id: "services", group: "Membership & revenue", label: "Services Marketplace", href: "/admin/services", requires: anyOf("services.manage", "services.discounts") },
  { id: "service-orders", group: "Membership & revenue", label: "Service Orders", href: "/admin/service-orders", requires: perm("services.manage") },
  { id: "events", group: "Content", label: "Events Management", staffLabel: "Events", href: "/admin/events", requires: perm("events.manage") },
  { id: "benefits", group: "Content", label: "Benefits Management", staffLabel: "Benefits", href: "/admin/benefits", requires: perm("benefits.manage") },
  { id: "freebies", group: "Content", label: "Freebies & Discounts", href: "/admin/freebies", requires: perm("offers.manage") },
  { id: "resources", group: "Content", label: "Resources", href: "/admin/resources", requires: perm("resources.manage") },
  { id: "photos", group: "Content", label: "Photos", href: "/admin/photos", requires: perm("photos.upload") },
  { id: "import", group: "Content", label: "CSV Import", href: "/admin/import", requires: perm("csv.import") },
  { id: "reports", group: "System", label: "Reports & Analytics", href: "/admin/reports", requires: perm("reports.view") },
  { id: "business-analytics", group: "System", label: "Business Analytics", href: "/admin/business-analytics", requires: perm("business_analytics.view") },
  { id: "activity", group: "System", label: "Activity Log", href: "/admin/activity", requires: perm("activity.view") },
  { id: "features", group: "System", label: "Feature Visibility", href: "/admin/features", requires: { kind: "admin" } },
  { id: "settings", group: "System", label: "Settings", href: "/admin/settings", requires: perm("settings.manage") },
];

/** The label a given user should see for a section (staff sometimes get shorter wording). */
export function sectionLabel(u: Actor, s: AdminSection): string {
  return u?.role === "staff" && s.staffLabel ? s.staffLabel : s.label;
}

export function canAccessSection(u: Actor, section: Pick<AdminSection, "requires"> & { id?: AdminSectionId }): boolean {
  // An administrator can switch a single section off for one employee, even if a shared permission would open it.
  if (u?.role === "staff" && section.id && u.blockedSections?.includes(section.id)) return false;
  const r = section.requires;
  if (r.kind === "backoffice") return isBackOffice(u);
  if (r.kind === "admin") return isAdmin(u);
  if (r.kind === "any") return r.permissions.some((p) => hasPermission(u, p));
  return hasPermission(u, r.permission);
}

export function visibleAdminSections(u: Actor) {
  return ADMIN_SECTIONS.filter((s) => canAccessSection(u, s));
}

/** Longest-prefix match so /admin/businesses/new belongs to "businesses". */
export function sectionForPath(pathname: string): AdminSection | undefined {
  const path = pathname.replace(/\/+$/, "") || "/";
  return [...ADMIN_SECTIONS]
    .sort((a, b) => b.href.length - a.href.length)
    .find((s) => (s.exact ? path === s.href : path === s.href || path.startsWith(`${s.href}/`)));
}

export type AccessState = "allowed" | "signed-out" | "forbidden-role" | "forbidden-permission";

/** Decide what to render for an /admin path. Unknown admin paths fall back to the dashboard rule. */
export function adminAccessState(u: (Actor & { role: UserRole }) | null | undefined, pathname: string): AccessState {
  if (!u) return "signed-out";
  if (!isBackOffice(u)) return "forbidden-role";
  const section = sectionForPath(pathname) ?? ADMIN_SECTIONS[0];
  return canAccessSection(u, section) ? "allowed" : "forbidden-permission";
}

/** Where to send someone right after signing in. */
export function homePathFor(u: Actor): string {
  return isBackOffice(u) ? "/admin" : "/dashboard";
}

/** Only allow same-site relative redirects (blocks open-redirects like //evil.com). */
export function safeNextPath(next: string | null | undefined): string | null {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.includes("\\")) return null;
  return next;
}

/** Permissions that open a section (any one of them is enough). Empty for backoffice-wide and admin-only sections. */
export function permissionsForSection(section: Pick<AdminSection, "requires">): Permission[] {
  const r = section.requires;
  return r.kind === "permission" ? [r.permission] : r.kind === "any" ? r.permissions : [];
}

/** Sections an administrator may switch on or off per employee. */
export const GRANTABLE_SECTIONS = ADMIN_SECTIONS.filter((s) => permissionsForSection(s).length > 0);

type AccessGrant = { permissions: Permission[]; blockedSections: string[] };

/** Give or remove one employee's access to one section, without disturbing their other sections. */
export function setSectionAccess(current: AccessGrant, sectionId: AdminSectionId, allowed: boolean): AccessGrant {
  const section = GRANTABLE_SECTIONS.find((s) => s.id === sectionId);
  if (!section) return current;
  const needed = permissionsForSection(section);
  const blocked = current.blockedSections.filter((id) => id !== sectionId);
  if (allowed) {
    const has = needed.some((p) => current.permissions.includes(p));
    return { permissions: has ? current.permissions : [...current.permissions, needed[0]], blockedSections: blocked };
  }
  // Permissions used only by this section are removed; shared ones stay and the section is blocked instead.
  const usedElsewhere = (p: Permission) => GRANTABLE_SECTIONS.some((s) => s.id !== sectionId && permissionsForSection(s).includes(p));
  const permissions = current.permissions.filter((p) => !needed.includes(p) || usedElsewhere(p));
  const stillOpen = needed.some((p) => permissions.includes(p));
  return { permissions, blockedSections: stillOpen ? [...blocked, sectionId] : blocked };
}

export const ROLE_LABEL: Record<UserRole, string> = { admin: "Administrator", staff: "Staff", user: "Member" };
export const USER_TYPE_LABEL = { veteran: "Veteran / Military", civilian: "Civilian", business_owner: "Business Owner" } as const;
