import type { ResourcePageSettings } from "../../types/index.ts";

/** DEMO DEFAULTS — banner copy and image, and which directory categories/badges feed each Resources tab. */
export const resourcePageDefaults: ResourcePageSettings = {
  // Placeholder until a community outreach / meal service photo is supplied; admins can replace it.
  bannerImage: "/images/market.jpg",
  title: "Community resources",
  intro: "Help with food, housing, health, careers and money — free for everyone, no account or membership needed.",
  nonprofitCategoryIds: ["sub-nonprofit-organizations"],
  nonprofitBadgeIds: ["badge_nonprofit"],
  foodBankCategoryIds: ["sub-food-banks-and-pantries"],
  foodBankBadgeIds: ["badge_food_bank"],
};
