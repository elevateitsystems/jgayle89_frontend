import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  ADMIN_SECTIONS,
  ALL_PERMISSION_IDS,
  STAFF_PERMISSIONS,
  setSectionAccess,
  adminAccessState,
  hasPermission,
  homePathFor,
  safeNextPath,
  sanitizePermissions,
  sectionForPath,
  visibleAdminSections,
} from "./permissions.ts";
import type { Permission } from "../types/index.ts";

const admin = { role: "admin", permissions: [] as Permission[] } as const;
const staff = (permissions: Permission[]) => ({ role: "staff", permissions }) as const;
const member = { role: "user", permissions: [] as Permission[] } as const;

const ids = (u: Parameters<typeof visibleAdminSections>[0]) => visibleAdminSections(u).map((s) => s.id);

describe("hasPermission", () => {
  it("admin has every permission without needing them assigned", () => {
    for (const p of ALL_PERMISSION_IDS) assert.equal(hasPermission(admin, p), true);
  });
  it("staff only have what they were assigned", () => {
    const s = staff(["photos.upload"]);
    assert.equal(hasPermission(s, "photos.upload"), true);
    assert.equal(hasPermission(s, "businesses.manage"), false);
    assert.equal(hasPermission(s, "events.manage"), false);
    assert.equal(hasPermission(s, "csv.import"), false);
  });
  it("registered users and guests never have staff permissions, even if the field is tampered with", () => {
    assert.equal(hasPermission({ role: "user", permissions: ["businesses.manage"] }, "businesses.manage"), false);
    assert.equal(hasPermission(null, "businesses.manage"), false);
    assert.equal(hasPermission(undefined, "events.manage"), false);
  });
});

describe("navigation per access group", () => {
  it("admin sees every section", () => {
    assert.deepEqual(ids(admin), ADMIN_SECTIONS.map((s) => s.id));
  });
  it("staff with every permission see all management sections but never administrator-only ones", () => {
    const all = staff([...ALL_PERMISSION_IDS]);
    assert.deepEqual(
      [...ids(all)].sort(),
      [
        "activity", "ad-products", "advertising-reviews", "appointments", "badges", "benefits", "business-analytics", "business-offers", "businesses", "campaigns",
        "categories", "dashboard", "edit-requests", "events", "financial", "freebies", "import", "payments", "photos", "plans", "regions", "reports", "resources", "service-orders",
        "services", "settings", "sponsorship-approvals", "sponsorship-operations", "sponsorship-packages", "subscriptions", "users", "verification",
      ],
    );
    // Staff Management and Feature Visibility can never be delegated.
    for (const adminOnly of ["staff", "features"]) {
      assert.ok(!ids(all).includes(adminOnly as never), adminOnly);
    }
  });
  it("reviewer-style staff only get the review queues they were granted", () => {
    assert.deepEqual([...ids(staff(["edits.review", "verification.review", "badges.manage"]))].sort(), ["badges", "dashboard", "edit-requests", "regions", "verification"]);
  });
  it("limited staff see only the dashboard plus what they were granted", () => {
    assert.deepEqual(ids(staff(["photos.upload"])), ["dashboard", "regions", "photos"]);
    assert.deepEqual(ids(staff(["events.manage"])), ["dashboard", "regions", "events"]);
    assert.deepEqual(ids(staff([])), ["dashboard", "regions"]);
  });
  it("registered users and guests see no admin sections", () => {
    assert.deepEqual(ids(member), []);
    assert.deepEqual(ids(null), []);
  });
});

describe("route protection", () => {
  it("maps nested paths to their section (longest prefix)", () => {
    assert.equal(sectionForPath("/admin")?.id, "dashboard");
    assert.equal(sectionForPath("/admin/")?.id, "dashboard");
    assert.equal(sectionForPath("/admin/businesses/new")?.id, "businesses");
    assert.equal(sectionForPath("/admin/businesses/biz_001/edit")?.id, "businesses");
    assert.equal(sectionForPath("/admin/staff")?.id, "staff");
    assert.equal(sectionForPath("/admin/businessesX"), undefined);
  });

  it("guests are told to sign in, members are denied by role", () => {
    assert.equal(adminAccessState(null, "/admin"), "signed-out");
    assert.equal(adminAccessState(member, "/admin"), "forbidden-role");
    assert.equal(adminAccessState(member, "/admin/staff"), "forbidden-role");
  });

  it("staff are denied sections outside their permissions, including admin-only ones", () => {
    const s = staff(["events.manage"]);
    assert.equal(adminAccessState(s, "/admin"), "allowed");
    assert.equal(adminAccessState(s, "/admin/events"), "allowed");
    assert.equal(adminAccessState(s, "/admin/businesses"), "forbidden-permission");
    assert.equal(adminAccessState(s, "/admin/businesses/new"), "forbidden-permission");
    assert.equal(adminAccessState(s, "/admin/import"), "forbidden-permission");
    for (const p of ["/admin/users", "/admin/staff", "/admin/categories", "/admin/settings"]) {
      assert.equal(adminAccessState(s, p), "forbidden-permission", p);
    }
  });

  it("admin can open everything", () => {
    for (const s of ADMIN_SECTIONS) assert.equal(adminAccessState(admin, s.href), "allowed", s.href);
  });

  it("unknown /admin paths fall back to the dashboard rule", () => {
    assert.equal(adminAccessState(staff([]), "/admin/does-not-exist"), "allowed");
    assert.equal(adminAccessState(member, "/admin/does-not-exist"), "forbidden-role");
  });
});

describe("structure permissions (client section 11-D)", () => {
  it("only admins can manage categories and badge types by default", () => {
    const standard = staff(["businesses.manage", "badges.manage"]);
    assert.equal(adminAccessState(standard, "/admin/categories"), "forbidden-permission");
    assert.equal(hasPermission(standard, "badge_types.manage"), false);
    assert.equal(hasPermission(admin, "categories.manage"), true);
  });
  it("can be granted one at a time (subcategories without badges)", () => {
    const s = staff(["subcategories.manage"]);
    assert.equal(adminAccessState(s, "/admin/categories"), "allowed");
    assert.equal(hasPermission(s, "categories.manage"), false);
    assert.equal(hasPermission(s, "badge_types.manage"), false);
    assert.equal(adminAccessState(s, "/admin/badges"), "forbidden-permission");
  });
});

describe("permissions registry", () => {
  it("offers every grantable permission and drops unknown ones", () => {
    assert.deepEqual([...ALL_PERMISSION_IDS].sort(), [
      "activity.view", "ad_products.manage", "advertising.review", "appointments.manage", "badge_types.manage", "badges.manage", "badges.view_admin",
      "badges.view_internal", "benefits.manage", "business_analytics.view", "businesses.manage", "campaigns.view", "categories.manage", "csv.import",
      "edits.review", "events.manage", "financial.analytics", "financial.assumptions", "financial.drafts", "financial.export", "financial.goals",
      "financial.internal_notes", "financial.publish", "financial.settings", "financial.view", "financial.view_all", "members.view_dob", "offers.manage", "payments.view", "photos.upload", "plans.manage", "regional_targets.manage", "regions.manage", "reports.view",
      "resources.manage", "services.discounts", "services.manage", "settings.manage", "sponsorships.manage", "sponsorships.review", "subcategories.manage",
      "subscriptions.manage", "users.manage", "verification.review",
    ]);
    assert.deepEqual(sanitizePermissions(["events.manage", "orders.manage", "staff.manage", "nope"]), ["events.manage"]);
  });
  it("every permission unlocks at least one section, so none is a dead switch", () => {
    const unlocks = (s: (typeof ADMIN_SECTIONS)[number], p: string) =>
      (s.requires.kind === "permission" && s.requires.permission === p) || (s.requires.kind === "any" && (s.requires.permissions as string[]).includes(p));
    // "Capability" permissions unlock private data or actions inside a section instead of a section of their own.
    for (const p of STAFF_PERMISSIONS.filter((x) => !x.capability)) assert.ok(ADMIN_SECTIONS.some((s) => unlocks(s, p.id)), p.id);
  });
});

describe("per-employee section access (Phase 2 review §4)", () => {
  it("grants a section by adding its permission", () => {
    const next = setSectionAccess({ permissions: [], blockedSections: [] }, "subscriptions", true);
    assert.deepEqual(next, { permissions: ["subscriptions.manage"], blockedSections: [] });
    assert.equal(adminAccessState({ role: "staff", ...next }, "/admin/subscriptions"), "allowed");
  });
  it("removes an exclusive permission with its section", () => {
    const next = setSectionAccess({ permissions: ["events.manage"], blockedSections: [] }, "events", false);
    assert.deepEqual(next, { permissions: [], blockedSections: [] });
  });
  it("switches off one of two sections that share a permission", () => {
    const start = { permissions: ["offers.manage"] as Permission[], blockedSections: [] as string[] };
    const next = setSectionAccess(start, "freebies", false);
    const user = { role: "staff" as const, ...next };
    assert.equal(adminAccessState(user, "/admin/freebies"), "forbidden-permission");
    assert.equal(adminAccessState(user, "/admin/business-offers"), "allowed");
    assert.equal(adminAccessState({ role: "staff" as const, ...setSectionAccess(next, "freebies", true) }, "/admin/freebies"), "allowed");
  });
  it("never lets staff into Staff Management or Feature Visibility", () => {
    const all = staff([...ALL_PERMISSION_IDS]);
    assert.equal(adminAccessState(all, "/admin/staff"), "forbidden-permission");
    assert.equal(adminAccessState(all, "/admin/features"), "forbidden-permission");
    assert.deepEqual(setSectionAccess({ permissions: [], blockedSections: [] }, "staff", true), { permissions: [], blockedSections: [] });
  });
});

describe("post-login routing", () => {
  it("sends back-office users to the admin dashboard and members to their own dashboard", () => {
    assert.equal(homePathFor(admin), "/admin");
    assert.equal(homePathFor(staff([])), "/admin");
    assert.equal(homePathFor(member), "/dashboard");
  });
  it("only follows same-site relative `next` paths", () => {
    assert.equal(safeNextPath("/admin/events"), "/admin/events");
    assert.equal(safeNextPath("//evil.example"), null);
    assert.equal(safeNextPath("https://evil.example"), null);
    assert.equal(safeNextPath("/\\evil.example"), null);
    assert.equal(safeNextPath(""), null);
    assert.equal(safeNextPath(null), null);
  });
});
