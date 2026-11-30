/**
 * The Resources page list (Phase 2 review §5–6). Pure. Two sources feed it: the resource catalogue, and the
 * business directory for nonprofits and food banks — directory listings are read, never copied, so an edit to a
 * listing shows up everywhere at once.
 */
import { distanceMiles, type LatLng } from "../near-me/rules.ts";
import type { Business, CommunityResource, ResourcePageSettings } from "../../types/index.ts";

export const RESOURCE_TABS = [
  { id: "all", label: "All Resources" },
  { id: "state", label: "State" },
  { id: "federal", label: "Federal" },
  { id: "nonprofits", label: "Nonprofits" },
  { id: "food-banks", label: "Food Banks" },
] as const;
export type ResourceTab = (typeof RESOURCE_TABS)[number]["id"];

/** Directory keywords that double as resource topics. */
export const DIRECTORY_TOPICS = ["food", "housing", "emergency", "family", "counseling", "mental health", "jobs", "veterans", "volunteer"];

export interface ResourceItem {
  id: string;
  source: "catalogue" | "directory";
  title: string;
  provider: string;
  summary: string;
  /** Detail page on this site. */
  href: string;
  /** Official website, when there is one. */
  website?: string;
  tags: string[];
  image?: string;
  scope?: "federal" | "state";
  states: string[];
  nonprofit: boolean;
  foodBank: boolean;
  veteranFocused: boolean;
  place?: LatLng & { address: string; city: string; state: string; zip: string };
}

export function catalogueItem(r: CommunityResource): ResourceItem {
  const scope = r.scope ?? "federal";
  return {
    id: r.id, source: "catalogue", title: r.title, provider: r.provider, summary: r.summary, href: `/resources/${r.id}`,
    website: /^https?:\/\//.test(r.url) ? r.url : undefined, tags: r.tags, image: r.image, scope,
    states: scope === "state" ? (r.states ?? []) : [], nonprofit: false, foodBank: false, veteranFocused: r.audience === "veteran" || r.tags.includes("veterans"),
  };
}

/** Published directory listings that count as nonprofits or food banks, by category or public badge. */
export function directoryItems(businesses: Business[], settings: ResourcePageSettings, badgeIdsFor: (businessId: string) => string[]): ResourceItem[] {
  return businesses.flatMap((b) => {
    if (b.status !== "active") return [];
    const categories = [b.category, ...(b.secondaryCategories ?? []), ...(b.subcategories ?? [])];
    const badges = badgeIdsFor(b.id);
    const matches = (cats: string[], ids: string[]) => cats.some((c) => categories.includes(c)) || ids.some((i) => badges.includes(i));
    const nonprofit = matches(settings.nonprofitCategoryIds, settings.nonprofitBadgeIds);
    const foodBank = matches(settings.foodBankCategoryIds, settings.foodBankBadgeIds);
    if (!nonprofit && !foodBank) return [];
    const keywords = b.keywords.map((k) => k.toLowerCase());
    const tags = [...new Set([...DIRECTORY_TOPICS.filter((t) => keywords.includes(t)), ...(foodBank ? ["food"] : [])])];
    return [{
      id: b.id, source: "directory" as const, title: b.name, provider: `${b.city}, ${b.state}`, summary: b.tagline || b.description, href: `/directory/${b.slug}`,
      website: b.website || undefined, tags, image: b.coverImage || undefined, states: [b.state], nonprofit, foodBank,
      veteranFocused: tags.includes("veterans") || badges.includes("badge_vet_owned") || badges.includes("badge_vet_friendly"),
      place: { lat: b.lat, lng: b.lng, address: b.address, city: b.city, state: b.state, zip: b.zip },
    }];
  });
}

export interface ResourceQuery {
  tab: ResourceTab;
  q: string;
  topic: string;
  state: string;
  veteranOnly: boolean;
  near: (LatLng & { radius: number }) | null;
}

export type ResourceResult = ResourceItem & { miles?: number };

export function inTab(item: ResourceItem, tab: ResourceTab): boolean {
  if (tab === "state") return item.scope === "state" || item.source === "directory";
  if (tab === "federal") return item.scope === "federal";
  if (tab === "nonprofits") return item.nonprofit;
  if (tab === "food-banks") return item.foodBank;
  return true;
}

export function filterResources(items: ResourceItem[], query: ResourceQuery): ResourceResult[] {
  const terms = query.q.toLowerCase().split(/\s+/).filter(Boolean);
  const matched = items.filter((i) => {
    if (!inTab(i, query.tab)) return false;
    // A chosen state narrows the State tab to resources specific to that state.
    if (query.tab === "state" && query.state && !i.states.includes(query.state)) return false;
    if (query.topic && !i.tags.includes(query.topic)) return false;
    if (query.veteranOnly && !i.veteranFocused) return false;
    if (!terms.length) return true;
    const hay = `${i.title} ${i.summary} ${i.provider} ${i.tags.join(" ")}`.toLowerCase();
    return terms.every((t) => hay.includes(t));
  });
  const near = query.near;
  if (!near) return matched;
  // "Near me" only lists places that have an address, closest first.
  return matched
    .flatMap((i) => (i.place ? [{ ...i, miles: distanceMiles(near, i.place) }] : []))
    .filter((i) => i.miles <= near.radius)
    .sort((a, b) => a.miles - b.miles || a.title.localeCompare(b.title));
}
