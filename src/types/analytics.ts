/** Regional performance analytics (Region analytics brief). Pure data shapes. */

export type ReportGranularity = "day" | "week" | "month" | "quarter" | "year" | "custom";

export type TargetMetric =
  | "new_members"
  | "new_businesses"
  | "paid_conversions"
  | "revenue"
  | "sponsorship_revenue"
  | "appointments_completed"
  | "verified_listings";

export type TargetPeriod = "monthly" | "quarterly" | "annual";

/** A monthly, quarterly or annual target for one region or one employee. */
export interface PerformanceTarget {
  id: string;
  subject: "region" | "employee";
  /** RegionalGroup.id or staff AppUser.id. */
  subjectId: string;
  metric: TargetMetric;
  period: TargetPeriod;
  /** "2026-12", "2026-Q4" or "2026". */
  periodKey: string;
  target: number;
  updatedByName: string;
  updatedAt: string;
}

/** Who originally created or acquired an account, kept apart from who later maintained it. */
export interface AccountAttribution {
  /** `${kind}:${subjectId}` */
  id: string;
  kind: "member" | "business" | "campaign";
  subjectId: string;
  acquiredBy?: string;
  acquiredAt: string;
  maintainedBy?: string;
  maintainedAt?: string;
}

export type EngagementKind = "directory_search" | "profile_view" | "resource_view" | "benefit_view" | "service_purchase";

/** One recorded platform interaction. No search terms or personal data are stored with it. */
export interface EngagementEvent {
  id: string;
  kind: EngagementKind;
  date: string; // ISO date
  userId?: string;
  state?: string;
  subjectId?: string;
}

export type RegionReportKey = "overview" | "trends" | "revenue" | "employees" | "engagement" | "targets";

/** What one employee may see in regional reporting. */
export interface ReportAccess {
  /** Staff AppUser.id */
  id: string;
  /** "assigned" = only regions they are responsible for. */
  regions: "all" | "assigned" | string[];
  reports: RegionReportKey[];
  updatedByName: string;
  updatedAt: string;
}
