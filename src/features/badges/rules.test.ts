import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { businesses } from "../../data/businesses.ts";
import { badgeAssignments, badgeRequests, badges, memberBadgeAssignments } from "../../lib/mock-data/badges.ts";
import { users } from "../../data/users.ts";
import { filterBusinesses, defaultFilters } from "../../lib/business-filters.ts";
import { activeBadgeIds, badgeState, badgesFor, canViewBadge, hasAllBadges } from "./rules.ts";

describe("badges", () => {
  it("defines the five original public badge types first", () => {
    assert.deepEqual(badges.slice(0, 5).map((b) => b.name), ["Verified Business", "Vet Owned", "Vet Friendly", "First Responder Owned", "Vet / First Responder Discount"]);
    for (const b of badges.slice(0, 5)) assert.equal(b.visibility, "public", b.name);
  });
  it("ignores revoked assignments", () => {
    assert.ok(!activeBadgeIds(badgeAssignments, "biz_017").includes("badge_vet_owned"));
    assert.ok(activeBadgeIds(badgeAssignments, "biz_001").includes("badge_verified"));
  });
  it("hides inactive badge types from public display", () => {
    const off = badges.map((b) => (b.id === "badge_verified" ? { ...b, active: false } : b));
    assert.ok(!badgesFor(off, badgeAssignments, "biz_001").some((b) => b.id === "badge_verified"));
    assert.ok(badgesFor(off, badgeAssignments, "biz_001", { includeInactive: true }).some((b) => b.id === "badge_verified"));
  });
  it("derives the owner's per-badge state", () => {
    assert.equal(badgeState("badge_verified", "biz_001", badgeAssignments, badgeRequests), "active");
    assert.equal(badgeState("badge_vet_owned", "biz_003", badgeAssignments, badgeRequests), "pending");
    assert.equal(badgeState("badge_fr_owned", "biz_012", badgeAssignments, badgeRequests), "rejected");
    assert.equal(badgeState("badge_vet_owned", "biz_017", badgeAssignments, badgeRequests), "revoked");
    assert.equal(badgeState("badge_vet_friendly", "biz_001", badgeAssignments, badgeRequests), "none");
  });
  it("requires ALL selected badges (AND filter)", () => {
    assert.equal(hasAllBadges(["a", "b"], ["a"]), true);
    assert.equal(hasAllBadges(["a"], ["a", "b"]), false);
    assert.equal(hasAllBadges([], []), true);
  });
  it("seed data never gives a badge to a business that doesn't exist, or a request to a non-owner", () => {
    for (const a of badgeAssignments) assert.ok(businesses.some((b) => b.id === a.businessId), a.id);
    for (const a of memberBadgeAssignments) assert.ok(users.some((u) => u.id === a.memberId && u.role === "user"), a.id);
    const ids = [...badgeAssignments, ...memberBadgeAssignments].map((a) => a.id);
    assert.equal(new Set(ids).size, ids.length, "assignment ids are unique");
    for (const r of badgeRequests) assert.equal(businesses.find((b) => b.id === r.businessId)?.ownerId, r.requesterId, r.id);
  });
});

describe("directory filters: badges and hiring", () => {
  const idsFor = (id: string) => activeBadgeIds(badgeAssignments, id);
  const active = businesses.filter((b) => b.status === "active");
  it("filters by hiring status", () => {
    const out = filterBusinesses(active, { ...defaultFilters, hiring: true });
    assert.ok(out.length > 0 && out.every((b) => b.hiring));
  });
  it("filters by one badge, and narrows when more are added", () => {
    const vet = filterBusinesses(active, { ...defaultFilters, badges: ["badge_vet_owned"] }, () => "", idsFor);
    const both = filterBusinesses(active, { ...defaultFilters, badges: ["badge_vet_owned", "badge_discount"] }, () => "", idsFor);
    assert.ok(vet.length > both.length && both.length > 0);
    assert.ok(both.every((b) => idsFor(b.id).includes("badge_discount") && idsFor(b.id).includes("badge_vet_owned")));
  });
  it("combines badge and hiring filters", () => {
    const out = filterBusinesses(active, { ...defaultFilters, hiring: true, badges: ["badge_vet_owned"] }, () => "", idsFor);
    assert.ok(out.every((b) => b.hiring && idsFor(b.id).includes("badge_vet_owned")));
  });
});

describe("auto-awarded badges (client update §5)", () => {
  it("gives 'Verified Business' to paid plans only, and nothing else", async () => {
    const { autoBadgeIds, badgesFor } = await import("./rules.ts");
    const { badges } = await import("../../lib/mock-data/badges.ts");
    assert.deepEqual(autoBadgeIds(badges, true), ["badge_verified"]);
    assert.deepEqual(autoBadgeIds(badges, false), []);
    const held = badgesFor(badges, [], "biz_x", { onPaidPlan: true }).map((b) => b.id);
    assert.deepEqual(held, ["badge_verified"], "verification badges like Vet Owned still need review");
  });
  it("switched-off assignments are hidden without being revoked", async () => {
    const { activeBadgeIds } = await import("./rules.ts");
    const a = { id: "a", businessId: "b", badgeId: "badge_vet_owned", status: "active" as const, verifiedOn: "2026-01-01", verifiedBy: "Sam" };
    assert.deepEqual(activeBadgeIds([a], "b"), ["badge_vet_owned"]);
    assert.deepEqual(activeBadgeIds([{ ...a, hidden: true }], "b"), []);
  });
});

describe("badge visibility (Phase 2 review §2B)", () => {
  const all = [...badgeAssignments, ...memberBadgeAssignments];
  const names = (viewer?: Parameters<typeof canViewBadge>[1], id = "biz_001") => badgesFor(badges, all, id, { viewer }).map((b) => b.name);
  const staff = (permissions: string[]) => ({ role: "staff" as const, permissions: permissions as never[] });

  it("shows the public only public badges", () => {
    assert.ok(names(null).includes("Vet Owned"));
    assert.ok(!names(null).includes("Beta Tester"));
    assert.ok(!names({ role: "user", permissions: ["badges.view_internal"] }).includes("Beta Tester"), "members never see internal badges");
  });
  it("shows Staff Only badges to staff who were given the permission", () => {
    assert.ok(!names(staff(["badges.manage"])).includes("Beta Tester"));
    assert.ok(names(staff(["badges.view_internal"])).includes("Beta Tester"));
    assert.ok(names({ role: "admin", permissions: [] }).includes("Beta Tester"));
  });
  it("keeps Admin Only badges from staff unless explicitly granted", () => {
    assert.ok(!names(staff(["badges.view_internal"]), "biz_010").includes("Priority Follow-up"));
    assert.ok(names(staff(["badges.view_admin"]), "biz_010").includes("Priority Follow-up"));
    assert.ok(names({ role: "admin", permissions: [] }, "biz_010").includes("Priority Follow-up"));
  });
  it("works for member accounts with the same badge types", () => {
    assert.deepEqual(names(null, "usr_005"), ["Community Volunteer"]);
    assert.deepEqual(names({ role: "admin", permissions: [] }, "usr_005"), ["Community Volunteer", "Beta Tester"]);
  });
});
