/**
 * The public address of the deployed site, e.g. https://www.example.org — set NEXT_PUBLIC_SITE_URL at build time.
 * Until it is set, no sitemap or social image URLs are published (a made-up domain would be worse than none).
 */
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? "").replace(/\/+$/, "");
