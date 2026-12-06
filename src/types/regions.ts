/** Regional groupings, staff teams and saved admin searches. */

export interface RegionalGroup {
  id: string;
  name: string;
  description: string;
  /** USPS state codes. A single group can hold every state. */
  states: string[];
  /** Optional membership tier names ("Pro", "Growth"…) the group is limited to. Empty = every tier. */
  tiers: string[];
  /** Staff AppUser ids responsible for this region. */
  assigneeIds: string[];
  /** StaffTeam ids responsible for this region. */
  teamIds: string[];
  createdByName: string;
  createdAt: string; // ISO date
  updatedAt: string; // ISO date
}

export interface StaffTeam {
  id: string;
  name: string;
  memberIds: string[];
}

export type SavedSearchScope = "members" | "businesses" | "reports";

export interface SavedSearch {
  id: string;
  scope: SavedSearchScope;
  name: string;
  /** Serialized filter object for that scope. */
  filters: Record<string, string | string[]>;
  ownerId: string;
  createdAt: string; // ISO date
}
