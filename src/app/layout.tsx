import type { Metadata, Viewport } from "next";
import { Fraunces, Public_Sans } from "next/font/google";
import { Toaster } from "@/components/ui/sonner";
import { siteConfig } from "@/config/site";
import { SITE_URL } from "@/config/seo";
import { StorageWarning } from "@/components/shared/storage-warning";
import "./globals.css";

const display = Fraunces({
  variable: "--font-display",
  subsets: ["latin"],
  axes: ["opsz"],
  display: "swap",
});

const body = Public_Sans({
  variable: "--font-body",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: `${siteConfig.name} — ${siteConfig.tagline}`,
    template: `%s | ${siteConfig.name}`,
  },
  description: siteConfig.description,
  openGraph: {
    type: "website",
    siteName: siteConfig.name,
    title: `${siteConfig.name} — ${siteConfig.tagline}`,
    description: siteConfig.description,
    ...(SITE_URL ? { images: ["/images/marines-color-guard.jpg"] } : {}),
  },
  ...(SITE_URL ? { metadataBase: new URL(SITE_URL) } : {}),
};

export const viewport: Viewport = {
  themeColor: "#435229",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-scroll-behavior="smooth" className={`${display.variable} ${body.variable}`}>
      <body className="min-h-dvh flex flex-col">
        {children}
        <Toaster position="top-right" theme="light" richColors closeButton />
        <StorageWarning />
      </body>
    </html>
  );
}
