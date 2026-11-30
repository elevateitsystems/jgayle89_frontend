import type { RegionalGroup, SavedSearch } from "../../types/index.ts";

/** DEMO DATA — regional groups and saved searches. "Region 1" holds 25 states to show large groupings. */
const group = (g: Omit<RegionalGroup, "createdByName" | "createdAt" | "updatedAt">): RegionalGroup => ({
  ...g, createdByName: "Demo Admin", createdAt: "2026-10-05", updatedAt: "2026-10-05",
});

export const regionalGroups: RegionalGroup[] = [
  group({ id: "reg_southeast_pro", name: "Southeast Pro Members", description: "Pro members across the Southeast and Texas.", states: ["FL", "GA", "AL", "SC", "TX"], tiers: ["Pro"], assigneeIds: [], teamIds: ["team_southeast"] }),
  group({
    id: "reg_one", name: "Region 1", description: "Southern, central and mountain states.",
    states: ["AL", "AZ", "AR", "CA", "CO", "FL", "GA", "ID", "IL", "KS", "KY", "LA", "MS", "MO", "MT", "NE", "NV", "NM", "NC", "OK", "SC", "TN", "TX", "UT", "VA"],
    tiers: [], assigneeIds: ["usr_002"], teamIds: [],
  }),
  group({ id: "reg_great_lakes", name: "Great Lakes", description: "Not yet assigned.", states: ["IL", "IN", "MI", "MN", "OH", "WI"], tiers: [], assigneeIds: [], teamIds: [] }),
];

const saved = (s: Omit<SavedSearch, "ownerId" | "createdAt">): SavedSearch => ({ ...s, ownerId: "usr_001", createdAt: "2026-11-02" });

export const savedSearches: SavedSearch[] = [
  saved({ id: "ss_fl_vet_pro", scope: "members", name: "Veteran Pro in Florida · Jan–Jun 2026", filters: { categories: ["veteran"], tiers: ["Pro"], states: ["FL"], joinedFrom: "2026-01-01", joinedTo: "2026-06-30" } }),
  saved({ id: "ss_birthdays", scope: "members", name: "Birthdays in 30 days (opted in)", filters: { upcoming: "30", optIn: "yes" } }),
  saved({ id: "ss_biz_region", scope: "businesses", name: "Region 1 paid businesses", filters: { regionId: "reg_one", tiers: ["Growth", "Pro", "Executive"] } }),
];
