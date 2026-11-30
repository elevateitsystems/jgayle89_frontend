/** Settings for the public Resources page. */
export interface ResourcePageSettings {
  bannerImage: string;
  title: string;
  intro: string;
  /** Directory listings in these categories (or holding these public badges) appear under Nonprofits… */
  nonprofitCategoryIds: string[];
  nonprofitBadgeIds: string[];
  /** …and these under Food Banks. */
  foodBankCategoryIds: string[];
  foodBankBadgeIds: string[];
}
