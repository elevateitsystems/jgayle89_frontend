import type { FeatureKey } from "@/types";

/** Navigation links tagged with `feature` follow Admin → Feature Visibility. */
const nav: { label: string; href: string; feature?: FeatureKey }[] = [
  { label: "Directory", href: "/directory" },
  { label: "Benefits", href: "/benefits", feature: "benefits" },
  { label: "Freebies & Discounts", href: "/freebies", feature: "freebies" },
  { label: "Promotions", href: "/promotions", feature: "promotions" },
  { label: "Events", href: "/events", feature: "events" },
  { label: "Resources", href: "/resources", feature: "resources" },
  { label: "Merchandise", href: "/merchandise", feature: "merchandise" },
  { label: "Pricing", href: "/pricing" },
  { label: "About", href: "/#mission" },
];

export const siteConfig = {
  name: "Mission: SITREP",
  shortName: "SITREP",
  tagline: "The veteran community directory",
  description:
    "Mission: SITREP connects the community with veteran-owned businesses, local resources, and events — all in one trusted place.",
  /**
   * Official logo (trimmed + web-sized copy of the supplied artwork; the
   * full-resolution original is kept at /public/logo-original.png).
   */
  logoSrc: "/logo.png",
  contact: {
    email: "hello@missionsitrep.example",
    phone: "(555) 010-0142",
    address: "100 Demo Street, Suite 200, Arlington, VA 22201",
  },
  social: [
    { label: "Facebook", href: "#" },
    { label: "Instagram", href: "#" },
    { label: "LinkedIn", href: "#" },
  ],
  nav,
} as const;

export const DEMO_NOTICE =
  "Sample data — all businesses, events, and ratings are fictional demo content.";
