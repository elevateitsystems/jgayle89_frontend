"use client";

import { SavedSearches } from "./saved-searches";
import { FilterField, MultiSelect } from "@/components/shared/multi-select";
import { StatePickerButton } from "@/components/shared/state-picker";
import { ActiveFilters, type FilterChip } from "@/components/shared/active-filters";
import { CollapsibleFilters } from "@/components/shared/collapsible-filters";
import { SearchInput } from "@/components/shared/search-input";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { stateName } from "@/data/us-states";
import {
  DOB_FILTER_KEYS, EMPTY_MEMBER_FILTERS, MEMBERSHIP_TIERS, MEMBER_CATEGORY_LABEL, restoreFilters, serializeFilters, type MemberFilters as Filters,
} from "@/features/members/search";
import { formatDate } from "@/lib/date";
import { toast } from "sonner";
import type { BusinessBadge, RegionalGroup } from "@/types";

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const UPCOMING: [string, string][] = [["0", "Today"], ["7", "Next 7 days"], ["30", "Next 30 days"], ["90", "Next 90 days"]];

export function memberFilterChips(f: Filters, set: (patch: Partial<Filters>) => void, ctx: { groups: RegionalGroup[]; badges: BusinessBadge[]; canViewDob: boolean }): FilterChip[] {
  const chips: FilterChip[] = [];
  const add = (key: string, label: string, clear: Partial<Filters>) => chips.push({ key, label, clear: () => set(clear) });
  if (f.q) add("q", `Search: ${f.q}`, { q: "" });
  for (const c of f.categories) add(`cat-${c}`, MEMBER_CATEGORY_LABEL[c as keyof typeof MEMBER_CATEGORY_LABEL] ?? c, { categories: f.categories.filter((x) => x !== c) });
  for (const t of f.tiers) add(`tier-${t}`, `${t} tier`, { tiers: f.tiers.filter((x) => x !== t) });
  if (f.states.length > 4) add("states", `${f.states.length} states`, { states: [] });
  else for (const s of f.states) add(`state-${s}`, stateName(s), { states: f.states.filter((x) => x !== s) });
  if (f.regionId) add("region", `Region: ${ctx.groups.find((g) => g.id === f.regionId)?.name ?? "deleted group"}`, { regionId: "" });
  if (f.joinedFrom) add("from", `Registered from ${formatDate(f.joinedFrom)}`, { joinedFrom: "" });
  if (f.joinedTo) add("to", `Registered to ${formatDate(f.joinedTo)}`, { joinedTo: "" });
  if (f.status) add("status", f.status === "active" ? "Active accounts" : "Suspended accounts", { status: "" });
  for (const id of f.badges) add(`badge-${id}`, `Badge: ${ctx.badges.find((b) => b.id === id)?.name ?? id}`, { badges: f.badges.filter((x) => x !== id) });
  if (ctx.canViewDob) {
    if (f.dob) add("dob", `Born ${formatDate(f.dob)}`, { dob: "" });
    if (f.birthMonth) add("month", `Birthday in ${MONTHS[Number(f.birthMonth) - 1]}`, { birthMonth: "" });
    if (f.upcoming) add("upcoming", `Birthday: ${(UPCOMING.find(([v]) => v === f.upcoming)?.[1] ?? `next ${f.upcoming} days`).toLowerCase()}`, { upcoming: "" });
    if (f.optIn) add("optin", f.optIn === "yes" ? "Opted in to birthday messages" : "Not opted in", { optIn: "" });
  }
  return chips;
}

export function MemberFilterPanel({
  filters: f, onChange, onReplace, groups, badges, canViewDob,
}: {
  filters: Filters;
  onChange: (patch: Partial<Filters>) => void;
  onReplace: (next: Filters) => void;
  groups: RegionalGroup[];
  badges: BusinessBadge[];
  canViewDob: boolean;
}) {
  const chips = memberFilterChips(f, onChange, { groups, badges, canViewDob });
  return (
    <section aria-label="Search and filter members" className="mb-4 space-y-3 rounded-lg border bg-card p-4 shadow-card">
      <CollapsibleFilters count={chips.length} lead={<SearchInput value={f.q} onChange={(q) => onChange({ q })} label="Search members" placeholder="Search by name or email" />}>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <FilterField label="Membership category">
            <MultiSelect label="Membership category" anyLabel="All categories" value={f.categories} onChange={(categories) => onChange({ categories })} options={Object.entries(MEMBER_CATEGORY_LABEL).map(([value, label]) => ({ value, label }))} />
          </FilterField>
          <FilterField label="Membership tier">
            <MultiSelect label="Membership tier" anyLabel="All tiers" value={f.tiers} onChange={(tiers) => onChange({ tiers })} options={MEMBERSHIP_TIERS.map((t) => ({ value: t, label: t }))} />
          </FilterField>
          <FilterField label="State (residence or business)">
            <StatePickerButton value={f.states} onChange={(states) => onChange({ states })} />
          </FilterField>
          <FilterField label="Regional group" htmlFor="mf-region">
            <NativeSelect id="mf-region" value={f.regionId} onChange={(e) => onChange({ regionId: e.target.value })}>
              <option value="">Any region</option>
              {groups.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
            </NativeSelect>
          </FilterField>
          <FilterField label="Registered from" htmlFor="mf-from"><Input id="mf-from" type="date" value={f.joinedFrom} max={f.joinedTo || undefined} onChange={(e) => onChange({ joinedFrom: e.target.value })} /></FilterField>
          <FilterField label="Registered to" htmlFor="mf-to"><Input id="mf-to" type="date" value={f.joinedTo} min={f.joinedFrom || undefined} onChange={(e) => onChange({ joinedTo: e.target.value })} /></FilterField>
          <FilterField label="Account status" htmlFor="mf-status">
            <NativeSelect id="mf-status" value={f.status} onChange={(e) => onChange({ status: e.target.value })}>
              <option value="">All statuses</option>
              <option value="active">Active</option>
              <option value="suspended">Suspended</option>
            </NativeSelect>
          </FilterField>
          <FilterField label="Badges">
            <MultiSelect label="Badges" anyLabel="Any badge" value={f.badges} onChange={(next) => onChange({ badges: next })} options={badges.map((b) => ({ value: b.id, label: b.visibility === "public" ? b.name : `${b.name} (internal)` }))} />
          </FilterField>
        </div>
        {canViewDob && (
          <fieldset className="rounded-md border border-sand-300 bg-sand-50 p-3">
            <legend className="px-1 text-xs font-semibold text-olive-950">Date of birth (private)</legend>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <FilterField label="Exact date of birth" htmlFor="mf-dob"><Input id="mf-dob" type="date" value={f.dob} onChange={(e) => onChange({ dob: e.target.value })} /></FilterField>
              <FilterField label="Birth month" htmlFor="mf-month">
                <NativeSelect id="mf-month" value={f.birthMonth} onChange={(e) => onChange({ birthMonth: e.target.value })}>
                  <option value="">Any month</option>
                  {MONTHS.map((m, i) => <option key={m} value={String(i + 1)}>{m}</option>)}
                </NativeSelect>
              </FilterField>
              <FilterField label="Upcoming birthdays" htmlFor="mf-upcoming">
                <NativeSelect id="mf-upcoming" value={f.upcoming} onChange={(e) => onChange({ upcoming: e.target.value })}>
                  <option value="">Any time</option>
                  {UPCOMING.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                </NativeSelect>
              </FilterField>
              <FilterField label="Birthday messages" htmlFor="mf-optin">
                <NativeSelect id="mf-optin" value={f.optIn} onChange={(e) => onChange({ optIn: e.target.value })}>
                  <option value="">Everyone</option>
                  <option value="yes">Opted in</option>
                  <option value="no">Not opted in</option>
                </NativeSelect>
              </FilterField>
            </div>
          </fieldset>
        )}
      </CollapsibleFilters>
      <div className="flex flex-wrap items-center gap-2">
        <SavedSearches
          scope="members"
          current={serializeFilters(f)}
          onApply={(saved, name) => {
            const next = restoreFilters(EMPTY_MEMBER_FILTERS, saved);
            if (!canViewDob && DOB_FILTER_KEYS.some((k) => next[k])) {
              for (const k of DOB_FILTER_KEYS) next[k] = "";
              toast.info("Birthday filters were left out", { description: "Your account can't view dates of birth." });
            }
            onReplace(next);
            toast.success(`Applied “${name}”`);
          }}
        />
        <ActiveFilters chips={chips} onClearAll={() => onReplace(EMPTY_MEMBER_FILTERS)} />
      </div>
    </section>
  );
}
