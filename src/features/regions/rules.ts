/** Regional group rules. Pure. */
import type { RegionalGroup, StaffTeam } from "../../types/index.ts";

export type RegionInput = Pick<RegionalGroup, "name" | "description" | "states" | "tiers" | "assigneeIds" | "teamIds">;

/** Field problems for a regional group; an empty object means it can be saved. */
export function regionIssues(input: RegionInput, existing: RegionalGroup[], stateCodes: readonly string[], exceptId?: string): { name?: string; states?: string } {
  const issues: { name?: string; states?: string } = {};
  const name = input.name.trim();
  if (name.length < 2) issues.name = "Name the group (2+ characters)";
  else if (name.length > 60) issues.name = "Keep the name under 60 characters";
  else if (existing.some((g) => g.id !== exceptId && g.name.trim().toLowerCase() === name.toLowerCase())) issues.name = "A group with that name already exists";
  if (input.states.length === 0) issues.states = "Select at least one state";
  else if (input.states.some((s) => !stateCodes.includes(s))) issues.states = "That list contains an unknown state";
  return issues;
}

/** Groups a staff member is responsible for, directly or through a team. */
export function groupsAssignedTo(userId: string, groups: RegionalGroup[], teams: StaffTeam[]): RegionalGroup[] {
  const mine = new Set(teams.filter((t) => t.memberIds.includes(userId)).map((t) => t.id));
  return groups.filter((g) => g.assigneeIds.includes(userId) || g.teamIds.some((id) => mine.has(id)));
}
