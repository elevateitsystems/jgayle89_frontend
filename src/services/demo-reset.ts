import { adService } from "@/services/ad-service";
import { badgeService } from "@/services/badge-service";
import { benefitOverrideStore, customBenefitStore } from "@/services/benefit-admin-service";
import { auditService } from "@/services/audit-service";
import { marketplaceService } from "@/services/marketplace-service";
import { freebieService, offerService } from "@/services/offer-service";
import { businessService } from "@/services/business-service";
import { categoryService } from "@/services/category-service";
import { editRequestService } from "@/services/edit-request-service";
import { eventService } from "@/services/event-service";
import { appointmentStore, savedStore } from "@/services/member-service";
import { planService, subscriptionService } from "@/services/membership-service";
import { settingsService } from "@/services/settings-service";
import { userService } from "@/services/user-service";
import { sponsorshipService } from "@/services/sponsorship-service";
import { discountService } from "@/services/discount-service";
import { resourceService } from "@/services/resource-service";
import { featureService } from "@/services/feature-service";
import { regionService } from "@/services/region-service";
import { roleService } from "@/services/staff-service";
import { analyticsService } from "@/services/analytics-service";
import { financialService } from "@/services/financial-service";

/**
 * DEMO ONLY: restores every browser-stored collection to its seed data. The signed-in session is kept
 * (if that account no longer exists after the reset, the user is simply signed out).
 * Not part of the real API integration — delete when the demo stores are removed.
 */
export function resetAllDemoData() {
  businessService.reset();
  eventService.reset();
  categoryService.reset();
  userService.reset();
  settingsService.reset();
  planService.reset();
  subscriptionService.reset();
  editRequestService.reset();
  badgeService.reset();
  adService.reset();
  benefitOverrideStore.reset();
  savedStore.reset();
  appointmentStore.reset();
  analyticsService.reset();
  financialService.reset();
  customBenefitStore.reset();
  freebieService.reset();
  offerService.reset();
  sponsorshipService.reset();
  marketplaceService.reset();
  auditService.reset();
  discountService.reset();
  featureService.reset();
  regionService.reset();
  roleService.reset();
  resourceService.reset();
}
