import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { catalogueItem, directoryItems, filterResources, type ResourceQuery } from "./directory.ts";
import { businesses } from "../../data/businesses.ts";
import { badgeAssignments, badges } from "../../lib/mock-data/badges.ts";
import { activeBadgeIds } from "../badges/rules.ts";
import { resources } from "../../lib/mock-data/resources.ts";
import { resourcePageDefaults } from "../../lib/mock-data/resource-page.ts";
import { zipCentroids } from "../../lib/mock-data/organizations.ts";

const publicIds = (id: string) => activeBadgeIds(badgeAssignments, id).filter((b) => badges.find((x) => x.id === b)?.visibility === "public");
const dir = directoryItems(businesses, resourcePageDefaults, publicIds);
const items = [...resources.filter((r) => !r.requiresFeature).map(catalogueItem), ...dir];
const query = (patch: Partial<ResourceQuery> = {}): ResourceQuery => ({ tab: "all", q: "", topic: "", state: "", veteranOnly: false, near: null, ...patch });
const names = (q: ResourceQuery) => filterResources(items, q).map((i) => i.title);

describe("resources and directory connection (Phase 2 review §5–6)", () => {
  it("lists a directory listing under Nonprofits or Food Banks by category or badge", () => {
    assert.ok(names(query({ tab: "food-banks" })).includes("Harbor Table Food Bank (sample)"));
    assert.ok(names(query({ tab: "nonprofits" })).includes("Palm Coast Veterans Alliance (sample)"));
    const byBadge = directoryItems(businesses, { ...resourcePageDefaults, nonprofitCategoryIds: [] }, (id) => (id === "biz_001" ? ["badge_nonprofit"] : []));
    assert.ok(byBadge.some((i) => i.id === "biz_001" && i.nonprofit));
  });
  it("reads listing details straight from the directory", () => {
    const edited = businesses.map((b) => (b.id === "biz_024" ? { ...b, address: "1 New Street", tagline: "Updated" } : b));
    const item = directoryItems(edited, resourcePageDefaults, publicIds).find((i) => i.id === "biz_024")!;
    assert.deepEqual([item.summary, item.place?.address], ["Updated", "1 New Street"]);
  });
  it("leaves unpublished listings out", () => {
    const draft = businesses.map((b) => (b.id === "biz_024" ? { ...b, status: "draft" as const } : b));
    assert.ok(!directoryItems(draft, resourcePageDefaults, publicIds).some((i) => i.id === "biz_024"));
  });
  it("separates state and federal resources", () => {
    const florida = filterResources(items, query({ tab: "state", state: "FL" }));
    assert.ok(florida.length > 0 && florida.every((i) => i.states.includes("FL")));
    assert.ok(filterResources(items, query({ tab: "federal" })).every((i) => i.scope === "federal" && i.source === "catalogue"));
  });
  it("finds food banks within 10 miles", () => {
    const near = { ...zipCentroids["33401"], radius: 10 };
    const found = filterResources(items, query({ tab: "food-banks", near }));
    assert.deepEqual(found.map((i) => i.title), ["Harbor Table Food Bank (sample)", "Lake Worth Community Pantry (sample)"]);
  });
  it("finds veteran-focused nonprofits within 25 miles of 33401", () => {
    const found = filterResources(items, query({ tab: "nonprofits", veteranOnly: true, near: { ...zipCentroids["33401"], radius: 25 } }));
    assert.deepEqual(found.map((i) => i.title), ["Palm Coast Veterans Alliance (sample)"]);
  });
  it("combines keyword and topic filters", () => {
    assert.ok(filterResources(items, query({ topic: "food", q: "pantry" })).every((i) => i.tags.includes("food")));
  });
});
