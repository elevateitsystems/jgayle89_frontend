/**
 * Feature visibility rules (Phase 2 review §4). Pure, so it can be unit-tested.
 * This only controls what the frontend shows; the API must enforce the same statuses on every request.
 */
import type { AppUser, FeatureKey, FeatureStatus, FeatureStatuses } from "../types/index.ts";

export interface FeatureInfo {
  key: FeatureKey;
  label: string;
  description: string;
  /** Public pages that belong to the feature. */
  publicPaths: string[];
  /** Member dashboard pages that belong to the feature. */
  memberPaths: string[];
  /** Where staff manage the feature's content. */
  adminHref?: string;
}

export const FEATURES: FeatureInfo[] = [
  { key: "benefits", label: "Benefits directory", description: "Federal and state veteran benefits search.", publicPaths: ["/benefits"], memberPaths: ["/dashboard/benefits"], adminHref: "/admin/benefits" },
  { key: "freebies", label: "Freebies & Discounts", description: "Public directory of offers for veterans and first responders.", publicPaths: ["/freebies"], memberPaths: [], adminHref: "/admin/freebies" },
  { key: "promotions", label: "Promotions", description: "Member promotions and business offers shown on listings.", publicPaths: ["/promotions"], memberPaths: ["/dashboard/promotions"], adminHref: "/admin/business-offers" },
  { key: "events", label: "Events", description: "Community event listings and event pages.", publicPaths: ["/events"], memberPaths: [], adminHref: "/admin/events" },
  { key: "resources", label: "Resources", description: "Resources page, Near Me search and member resource pages.", publicPaths: ["/resources"], memberPaths: ["/dashboard/community", "/dashboard/career", "/dashboard/financial-education"], adminHref: "/admin/resources" },
  { key: "merchandise", label: "Merchandise", description: "Mission: SITREP merchandise catalogue (ordering is not built yet).", publicPaths: ["/merchandise"], memberPaths: [] },
  { key: "appointments", label: "Appointment scheduling", description: "Members book assistance appointments.", publicPaths: [], memberPaths: ["/dashboard/appointments"], adminHref: "/admin/appointments" },
  { key: "registration", label: "Membership registration", description: "New public sign-ups. Existing members can always sign in.", publicPaths: ["/register"], memberPaths: [], adminHref: "/admin/settings" },
  { key: "sponsorships", label: "Sponsorships", description: "Business sponsorship requests and sponsored placements.", publicPaths: [], memberPaths: ["/dashboard/sponsorships"], adminHref: "/admin/sponsorship-operations" },
  { key: "services", label: "Additional services", description: "Services marketplace for members and businesses.", publicPaths: [], memberPaths: ["/dashboard/services", "/dashboard/business-services"], adminHref: "/admin/services" },
];

export const FEATURE_STATUS_LABEL: Record<FeatureStatus, string> = {
  draft: "Draft",
  coming_soon: "Coming Soon",
  published: "Published",
  disabled: "Disabled",
};
export const FEATURE_STATUS_HELP: Record<FeatureStatus, string> = {
  draft: "Being built. Hidden from everyone except administrators.",
  coming_soon: "Listed in navigation with a “Coming soon” page. Only administrators can use it.",
  published: "Visible and usable by everyone it is meant for.",
  disabled: "Switched off. Hidden from everyone except administrators.",
};
export const FEATURE_STATUS_KEYS = Object.keys(FEATURE_STATUS_LABEL) as FeatureStatus[];

export const DEFAULT_FEATURE_STATUSES: FeatureStatuses = {
  benefits: "published",
  freebies: "published",
  promotions: "published",
  events: "published",
  resources: "published",
  merchandise: "draft",
  appointments: "published",
  registration: "published",
  sponsorships: "published",
  services: "published",
};

/**
 * open — published · preview — not published, shown to an administrator for testing ·
 * coming_soon — teaser only · hidden — invisible and inaccessible.
 */
export type FeatureAccess = "open" | "preview" | "coming_soon" | "hidden";

export function featureAccess(status: FeatureStatus, viewer: Pick<AppUser, "role"> | null | undefined): FeatureAccess {
  if (status === "published") return "open";
  if (viewer?.role === "admin") return "preview";
  return status === "coming_soon" ? "coming_soon" : "hidden";
}

/** Can the viewer use the feature (as opposed to merely seeing that it exists)? */
export const canUseFeature = (a: FeatureAccess) => a === "open" || a === "preview";

const within = (path: string, base: string) => path === base || path.startsWith(`${base}/`);

export function featureForPath(pathname: string): FeatureKey | undefined {
  const path = pathname.split(/[?#]/)[0].replace(/\/+$/, "") || "/";
  return FEATURES.find((f) => [...f.publicPaths, ...f.memberPaths].some((p) => within(path, p)))?.key;
}
