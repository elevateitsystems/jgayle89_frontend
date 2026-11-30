"use client";

import { toast } from "sonner";
import { SavedSearches } from "./saved-searches";
import { ActiveFilters, type FilterChip } from "@/components/shared/active-filters";
import { CollapsibleFilters } from "@/components/shared/collapsible-filters";
import { FilterField, MultiSelect } from "@/components/shared/multi-select";
import { SearchInput } from "@/components/shared/search-input";
import { StatePickerButton } from "@/components/shared/state-picker";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { stateName } from "@/data/us-states";
import { EMPTY_BUSINESS_FILTERS, restoreFilters, serializeFilters, type BusinessSearchFilters as Filters } from "@/features/members/search";
import { formatDate } from "@/lib/date";
import type { BusinessBadge, Category, RegionalGroup } from "@/types";

const BUSINESS_TIERS = ["Free", "Growth", "Pro", "Executive"];

export function BusinessFilterPanel({
  filters: f, onChange, onReplace, groups, badges, categories,
}: {
  filters: Filters;
  onChange: (patch: Partial<Filters>) => void;
  onReplace: (next: Filters) => void;
  groups: RegionalGroup[];
  badges: BusinessBadge[];
  categories: Category[];
}) {
  const chips: FilterChip[] = [];
  const add = (key: string, label: string, clear: Partial<Filters>) => chips.push({ key, label, clear: () => onChange(clear) });
  if (f.q) add("q", `Search: ${f.q}`, { q: "" });
  if (f.status) add("status", `Status: ${f.status}`, { status: "" });
  if (f.category) add("category", categories.find((c) => c.id === f.category)?.name ?? f.category, { category: "" });
  if (f.states.length > 4) add("states", `${f.states.length} states`, { states: [] });
  else for (const s of f.states) add(`state-${s}`, stateName(s), { states: f.states.filter((x) => x !== s) });
  if (f.regionId) add("region", `Region: ${groups.find((g) => g.id === f.regionId)?.name ?? "deleted group"}`, { regionId: "" });
  for (const t of f.tiers) add(`tier-${t}`, `${t} tier`, { tiers: f.tiers.filter((x) => x !== t) });
  if (f.addedFrom) add("from", `Added from ${formatDate(f.addedFrom)}`, { addedFrom: "" });
  if (f.addedTo) add("to", `Added to ${formatDate(f.addedTo)}`, { addedTo: "" });
  for (const id of f.badges) add(`badge-${id}`, `Badge: ${badges.find((b) => b.id === id)?.name ?? id}`, { badges: f.badges.filter((x) => x !== id) });

  return (
    <section aria-label="Search and filter businesses" className="mb-4 space-y-3 rounded-lg border bg-card p-4 shadow-card">
      <CollapsibleFilters count={chips.length} lead={<SearchInput value={f.q} onChange={(q) => onChange({ q })} label="Search businesses" placeholder="Search by name, city or email" />}>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <FilterField label="Listing status" htmlFor="bz-status">
            <NativeSelect id="bz-status" value={f.status} onChange={(e) => onChange({ status: e.target.value })}>
              <option value="">All statuses</option><option value="active">Active</option><option value="pending">Pending</option><option value="draft">Draft</option>
            </NativeSelect>
          </FilterField>
          <FilterField label="Category" htmlFor="bz-category">
            <NativeSelect id="bz-category" value={f.category} onChange={(e) => onChange({ category: e.target.value })}>
              <option value="">All categories</option>
              {categories.map((c) => <option key={c.id} value={c.id}>{c.parentId ? "↳ " : ""}{c.name}</option>)}
            </NativeSelect>
          </FilterField>
          <FilterField label="State"><StatePickerButton value={f.states} onChange={(states) => onChange({ states })} /></FilterField>
          <FilterField label="Regional group" htmlFor="bz-region">
            <NativeSelect id="bz-region" value={f.regionId} onChange={(e) => onChange({ regionId: e.target.value })}>
              <option value="">Any region</option>
              {groups.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
            </NativeSelect>
          </FilterField>
          <FilterField label="Membership tier"><MultiSelect label="Membership tier" anyLabel="All tiers" value={f.tiers} onChange={(tiers) => onChange({ tiers })} options={BUSINESS_TIERS.map((t) => ({ value: t, label: t }))} /></FilterField>
          <FilterField label="Added from" htmlFor="bz-from"><Input id="bz-from" type="date" value={f.addedFrom} max={f.addedTo || undefined} onChange={(e) => onChange({ addedFrom: e.target.value })} /></FilterField>
          <FilterField label="Added to" htmlFor="bz-to"><Input id="bz-to" type="date" value={f.addedTo} min={f.addedFrom || undefined} onChange={(e) => onChange({ addedTo: e.target.value })} /></FilterField>
          <FilterField label="Badges"><MultiSelect label="Badges" anyLabel="Any badge" value={f.badges} onChange={(next) => onChange({ badges: next })} options={badges.map((b) => ({ value: b.id, label: b.visibility === "public" ? b.name : `${b.name} (internal)` }))} /></FilterField>
        </div>
      </CollapsibleFilters>
      <div className="flex flex-wrap items-center gap-2">
        <SavedSearches scope="businesses" current={serializeFilters(f)} onApply={(saved, name) => { onReplace(restoreFilters(EMPTY_BUSINESS_FILTERS, saved)); toast.success(`Applied “${name}”`); }} />
        <ActiveFilters chips={chips} onClearAll={() => onReplace(EMPTY_BUSINESS_FILTERS)} />
      </div>
    </section>
  );
}
