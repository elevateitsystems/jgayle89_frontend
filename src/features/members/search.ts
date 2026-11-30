/**
 * Admin search over members and businesses (Phase 2 review §1). Pure: the caller flattens its data into
 * records, so the same rules can later be mirrored by API query parameters.
 * Different fields combine with AND; several values inside one field combine with OR (badges: all must be held).
 */
import { birthMonth, daysUntilBirthday } from "./birthday.ts";
import type { RegionalGroup } from "../../types/index.ts";

export type MemberCategory = "veteran" | "civilian" | "business_owner";
export const MEMBER_CATEGORY_LABEL: Record<MemberCategory, string> = { veteran: "Veteran / Military", civilian: "Civilian", business_owner: "Business" };
export const MEMBERSHIP_TIERS = ["Free", "Plus", "Pro", "Growth", "Executive"] as const;

export interface MemberRecord {
  id: string;
  name: string;
  email: string;
  category: MemberCategory;
  /** Tier names held (a business owner can hold several, one per business). */
  tiers: string[];
  /** State of residence and/or business locations. */
  states: string[];
  joined: string;
  status: string;
  dob?: string;
  birthdayOptIn: boolean;
  badgeIds: string[];
}

export interface MemberFilters {
  q: string;
  categories: string[];
  tiers: string[];
  states: string[];
  regionId: string;
  dob: string;
  birthMonth: string; // "1"–"12"
  upcoming: string; // days ahead
  optIn: string; // "" | "yes" | "no"
  joinedFrom: string;
  joinedTo: string;
  status: string;
  badges: string[];
}

export const EMPTY_MEMBER_FILTERS: MemberFilters = {
  q: "", categories: [], tiers: [], states: [], regionId: "", dob: "", birthMonth: "", upcoming: "", optIn: "", joinedFrom: "", joinedTo: "", status: "", badges: [],
};

/** Filters that expose or depend on private dates of birth. */
export const DOB_FILTER_KEYS = ["dob", "birthMonth", "upcoming", "optIn"] as const;

export interface BusinessRecord {
  id: string;
  name: string;
  email: string;
  city: string;
  state: string;
  tier: string;
  categoryIds: string[];
  added: string;
  status: string;
  badgeIds: string[];
}

export interface BusinessSearchFilters {
  q: string;
  status: string;
  category: string;
  states: string[];
  regionId: string;
  tiers: string[];
  addedFrom: string;
  addedTo: string;
  badges: string[];
}

export const EMPTY_BUSINESS_FILTERS: BusinessSearchFilters = { q: "", status: "", category: "", states: [], regionId: "", tiers: [], addedFrom: "", addedTo: "", badges: [] };

const anyOf = (selected: string[], held: string[]) => selected.length === 0 || selected.some((s) => held.includes(s));
const allOf = (selected: string[], held: string[]) => selected.every((s) => held.includes(s));
const inRange = (date: string, from: string, to: string) => (!from || date >= from) && (!to || date <= to);
const textMatch = (q: string, hay: string) => {
  const h = hay.toLowerCase();
  return q.toLowerCase().split(/\s+/).filter(Boolean).every((t) => h.includes(t));
};

/** A regional group limits results to its states and, when it names tiers, to those tiers. */
export function inGroup(group: Pick<RegionalGroup, "states" | "tiers">, states: string[], tiers: string[]) {
  return states.some((s) => group.states.includes(s)) && anyOf(group.tiers, tiers);
}

export function filterMembers(
  records: MemberRecord[],
  f: MemberFilters,
  ctx: { today: string; groups: RegionalGroup[]; canViewDob: boolean },
): MemberRecord[] {
  const group = f.regionId ? ctx.groups.find((g) => g.id === f.regionId) : undefined;
  return records.filter((r) => {
    if (f.q && !textMatch(f.q, `${r.name} ${r.email}`)) return false;
    if (f.categories.length && !f.categories.includes(r.category)) return false;
    if (!anyOf(f.tiers, r.tiers) || !anyOf(f.states, r.states)) return false;
    // A deleted group matches nothing rather than silently widening the search.
    if (f.regionId && (!group || !inGroup(group, r.states, r.tiers))) return false;
    if (!inRange(r.joined, f.joinedFrom, f.joinedTo)) return false;
    if (f.status && r.status !== f.status) return false;
    if (!allOf(f.badges, r.badgeIds)) return false;
    if (!ctx.canViewDob) return true; // birthday filters are ignored without permission
    if (f.dob && r.dob !== f.dob) return false;
    if (f.birthMonth && (!r.dob || birthMonth(r.dob) !== Number(f.birthMonth))) return false;
    if (f.upcoming) {
      const days = r.dob ? daysUntilBirthday(r.dob, ctx.today) : null;
      if (days === null || days > Number(f.upcoming)) return false;
    }
    if (f.optIn && r.birthdayOptIn !== (f.optIn === "yes")) return false;
    return true;
  });
}

export function filterBusinessRecords(records: BusinessRecord[], f: BusinessSearchFilters, ctx: { groups: RegionalGroup[] }): BusinessRecord[] {
  const group = f.regionId ? ctx.groups.find((g) => g.id === f.regionId) : undefined;
  return records.filter((r) => {
    if (f.q && !textMatch(f.q, `${r.name} ${r.city} ${r.state} ${r.email}`)) return false;
    if (f.status && r.status !== f.status) return false;
    if (f.category && !r.categoryIds.includes(f.category)) return false;
    if (!anyOf(f.states, [r.state]) || !anyOf(f.tiers, [r.tier])) return false;
    if (f.regionId && (!group || !inGroup(group, [r.state], [r.tier]))) return false;
    if (!inRange(r.added, f.addedFrom, f.addedTo)) return false;
    return allOf(f.badges, r.badgeIds);
  });
}

type Serialized = Record<string, string | string[]>;

/** Only the filters that are set — what a saved search stores. */
export function serializeFilters<T extends object>(filters: T): Serialized {
  return Object.fromEntries(Object.entries(filters).filter(([, v]) => (Array.isArray(v) ? v.length > 0 : !!v))) as Serialized;
}

/** Restore saved filters on top of the empty set, ignoring unknown keys and wrong shapes. */
export function restoreFilters<T extends object>(empty: T, saved: Serialized): T {
  const out = { ...empty } as Record<string, unknown>;
  for (const [key, blank] of Object.entries(empty)) {
    const v = saved[key];
    if (v !== undefined && Array.isArray(v) === Array.isArray(blank)) out[key] = Array.isArray(v) ? [...v] : v;
  }
  return out as T;
}
