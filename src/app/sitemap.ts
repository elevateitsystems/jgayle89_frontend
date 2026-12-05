import type { MetadataRoute } from "next";
import { SITE_URL } from "@/config/seo";
import { benefits } from "@/data/benefits";
import { businesses } from "@/data/businesses";
import { events } from "@/data/events";

/** Public pages and seed records. Once the API exists, build the record URLs from it instead. */
export default function sitemap(): MetadataRoute.Sitemap {
  if (!SITE_URL) return [];
  const paths = [
    "", "/directory", "/benefits", "/freebies", "/promotions", "/events", "/resources", "/pricing",
    ...businesses.filter((b) => b.status === "active").map((b) => `/directory/${b.slug}`),
    ...events.filter((e) => e.status === "published").map((e) => `/events/${e.slug}`),
    ...benefits.map((b) => `/benefits/${b.slug}`),
  ];
  return paths.map((path) => ({ url: `${SITE_URL}${path}` }));
}
