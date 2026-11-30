import { createCollectionStore, delay } from "@/lib/demo-store";
import { US_STATES } from "@/data/us-states";
import { todayISO } from "@/lib/date";
import { regionalGroups as seedGroups, savedSearches as seedSearches } from "@/lib/mock-data/regions";
import { staffTeams as seedTeams } from "@/lib/mock-data/staff";
import { newId } from "@/lib/slug";
import { regionIssues, type RegionInput } from "@/features/regions/rules";
import { requirePermission, type Reviewer } from "@/services/actor";
import { auditService } from "@/services/audit-service";
import type { RegionalGroup, SavedSearch, SavedSearchScope, StaffTeam } from "@/types";

/** Regional groups, teams and saved searches (demo). Replace with `/api/regions`, `/api/teams`, `/api/saved-searches`. */
export const regionStore = createCollectionStore<RegionalGroup>("regional-groups", seedGroups);
export const teamStore = createCollectionStore<StaffTeam>("staff-teams", seedTeams);
export const savedSearchStore = createCollectionStore<SavedSearch>("saved-searches", seedSearches);

const CODES = US_STATES.map((s) => s.code);

function clean(input: RegionInput, exceptId?: string): RegionInput {
  const issues = regionIssues(input, regionStore.getSnapshot(), CODES, exceptId);
  const first = issues.name ?? issues.states;
  if (first) throw new Error(first);
  return { ...input, name: input.name.trim(), description: input.description.trim(), states: [...new Set(input.states)].sort() };
}

export const regionService = {
  async create(input: RegionInput, actor: Reviewer): Promise<RegionalGroup> {
    await delay(300);
    requirePermission(actor, "regions.manage", "create regional groups");
    const group: RegionalGroup = { ...clean(input), id: newId("reg"), createdByName: actor.name, createdAt: todayISO(), updatedAt: todayISO() };
    regionStore.set([...regionStore.getSnapshot(), group]);
    auditService.record(actor, "regions", "created regional group", { id: group.id, name: group.name }, `${group.states.length} state(s)`);
    return group;
  },

  async update(id: string, input: RegionInput, actor: Reviewer): Promise<void> {
    await delay(300);
    requirePermission(actor, "regions.manage", "edit regional groups");
    const current = regionStore.getSnapshot().find((g) => g.id === id);
    if (!current) throw new Error("Group not found.");
    const next: RegionalGroup = { ...current, ...clean(input, id), updatedAt: todayISO() };
    regionStore.set(regionStore.getSnapshot().map((g) => (g.id === id ? next : g)));
    auditService.record(actor, "regions", "edited regional group", { id, name: next.name }, `${next.states.length} state(s)`);
  },

  async remove(id: string, actor: Reviewer): Promise<void> {
    await delay(250);
    requirePermission(actor, "regions.manage", "delete regional groups");
    const current = regionStore.getSnapshot().find((g) => g.id === id);
    if (!current) throw new Error("Group not found.");
    regionStore.set(regionStore.getSnapshot().filter((g) => g.id !== id));
    auditService.record(actor, "regions", "deleted regional group", { id, name: current.name });
  },

  async saveTeam(input: { id?: string; name: string; memberIds: string[] }, actor: Reviewer): Promise<void> {
    await delay(250);
    requirePermission(actor, "regions.manage", "manage teams");
    const name = input.name.trim();
    const all = teamStore.getSnapshot();
    if (name.length < 2) throw new Error("Name the team (2+ characters).");
    if (all.some((t) => t.id !== input.id && t.name.toLowerCase() === name.toLowerCase())) throw new Error("A team with that name already exists.");
    const team: StaffTeam = { id: input.id ?? newId("team"), name, memberIds: input.memberIds };
    teamStore.set(input.id ? all.map((t) => (t.id === input.id ? team : t)) : [...all, team]);
    auditService.record(actor, "regions", input.id ? "edited team" : "created team", { id: team.id, name });
  },

  async removeTeam(id: string, actor: Reviewer): Promise<void> {
    await delay(250);
    requirePermission(actor, "regions.manage", "delete teams");
    const current = teamStore.getSnapshot().find((t) => t.id === id);
    if (!current) throw new Error("Team not found.");
    teamStore.set(teamStore.getSnapshot().filter((t) => t.id !== id));
    regionStore.set(regionStore.getSnapshot().map((g) => (g.teamIds.includes(id) ? { ...g, teamIds: g.teamIds.filter((t) => t !== id) } : g)));
    auditService.record(actor, "regions", "deleted team", { id, name: current.name });
  },

  reset() {
    regionStore.reset();
    teamStore.reset();
    savedSearchStore.reset();
  },
};

export const savedSearchService = {
  save(scope: SavedSearchScope, name: string, filters: SavedSearch["filters"], ownerId: string): SavedSearch {
    const trimmed = name.trim();
    if (trimmed.length < 2) throw new Error("Name this search (2+ characters).");
    if (Object.keys(filters).length === 0) throw new Error("Choose at least one filter before saving.");
    const all = savedSearchStore.getSnapshot();
    if (all.some((s) => s.ownerId === ownerId && s.scope === scope && s.name.toLowerCase() === trimmed.toLowerCase())) throw new Error("You already have a saved search with that name.");
    const search: SavedSearch = { id: newId("ss"), scope, name: trimmed, filters, ownerId, createdAt: todayISO() };
    savedSearchStore.set([...all, search]);
    return search;
  },
  remove(id: string, ownerId: string) {
    savedSearchStore.set(savedSearchStore.getSnapshot().filter((s) => !(s.id === id && s.ownerId === ownerId)));
  },
};
