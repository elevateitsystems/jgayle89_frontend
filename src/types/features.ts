/** Admin-controlled visibility of whole website features. */

export type FeatureKey =
  | "benefits"
  | "freebies"
  | "promotions"
  | "events"
  | "resources"
  | "merchandise"
  | "appointments"
  | "registration"
  | "sponsorships"
  | "services";

export type FeatureStatus = "draft" | "coming_soon" | "published" | "disabled";

export type FeatureStatuses = Record<FeatureKey, FeatureStatus>;
