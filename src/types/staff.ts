import type { Permission } from "./index";

/** A reusable bundle of permissions an administrator can give to employees. */
export interface StaffRole {
  id: string;
  name: string;
  description: string;
  permissions: Permission[];
  createdAt: string; // ISO date
}
