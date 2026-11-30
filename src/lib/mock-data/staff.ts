import type { StaffRole, StaffTeam } from "../../types/index.ts";

/** DEMO DATA — predefined staff roles and teams. */
export const staffRoles: StaffRole[] = [
  { id: "role_listings", name: "Listings Manager", description: "Adds and maintains business listings and reviews owner edits.", permissions: ["businesses.manage", "photos.upload", "csv.import", "edits.review"], createdAt: "2026-02-01" },
  { id: "role_appointments", name: "Appointments Coordinator", description: "Assigns and updates member appointments.", permissions: ["appointments.manage"], createdAt: "2026-02-01" },
  { id: "role_sponsorships", name: "Sponsorship Manager", description: "Reviews and assigns sponsorships and advertising.", permissions: ["advertising.review", "sponsorships.review", "sponsorships.manage"], createdAt: "2026-03-12" },
  { id: "role_content", name: "Content Editor", description: "Keeps events, benefits, offers and resources current.", permissions: ["offers.manage", "events.manage", "benefits.manage", "resources.manage"], createdAt: "2026-04-20" },
];

export const staffTeams: StaffTeam[] = [
  { id: "team_southeast", name: "Southeast Team", memberIds: ["usr_002", "usr_018"] },
  { id: "team_partnerships", name: "Partnerships Team", memberIds: ["usr_019"] },
];
