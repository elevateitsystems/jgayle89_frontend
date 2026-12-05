"use client";

import { useState } from "react";
import Link from "next/link";
import { Clock, Eye, EyeOff, Lock } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useFeatureAccess, useFeatureStatuses } from "@/hooks/use-features";
import { useHydrated } from "@/hooks/use-store";
import { DEFAULT_FEATURE_STATUSES, FEATURES, FEATURE_STATUS_LABEL, canUseFeature } from "@/lib/site-features";
import { cn } from "@/lib/utils";
import type { FeatureKey } from "@/types";

const info = (key: FeatureKey) => FEATURES.find((f) => f.key === key)!;

function Notice({ icon: Icon, title, description }: { icon: typeof Clock; title: string; description: string }) {
  return (
    <div role="status" className="mx-auto flex max-w-lg flex-col items-center px-4 py-20 text-center sm:py-28">
      <span className="flex size-14 items-center justify-center rounded-full bg-olive-100 text-olive-700"><Icon className="size-7" aria-hidden /></span>
      <h1 className="mt-5 text-2xl font-semibold text-olive-950 sm:text-3xl">{title}</h1>
      <p className="mt-2 text-muted-foreground">{description}</p>
      <Link href="/" className={cn(buttonVariants({ size: "lg" }), "mt-7")}>Back to home</Link>
    </div>
  );
}

export function ComingSoonNotice({ feature }: { feature: FeatureKey }) {
  return <Notice icon={Clock} title={`${info(feature).label} — coming soon`} description="We're still getting this ready. Please check back soon." />;
}

export function UnavailableNotice() {
  return <Notice icon={Lock} title="This page isn't available" description="The page you're looking for isn't part of Mission: SITREP right now." />;
}

/** Banner administrators see on a feature that regular users can't use yet, with a one-click visitor preview. */
function PreviewBanner({ feature, asVisitor, onToggle }: { feature: FeatureKey; asVisitor: boolean; onToggle: () => void }) {
  const status = useFeatureStatuses()[feature];
  return (
    <div role="status" className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2 border-b border-brass/40 bg-brass-soft px-4 py-2.5 text-center text-sm text-sand-700">
      <span>
        <strong className="font-semibold">{info(feature).label}</strong> is <strong className="font-semibold">{FEATURE_STATUS_LABEL[status]}</strong>.{" "}
        {asVisitor ? "This is what visitors see." : "Only administrators can see this preview."}
      </span>
      <span className="flex gap-2">
        <Button size="sm" variant="light" onClick={onToggle}>{asVisitor ? <><Eye /> Back to preview</> : <><EyeOff /> View as visitor</>}</Button>
        <Link href="/admin/features" className={cn(buttonVariants({ size: "sm", variant: "outline" }))}>Feature settings</Link>
      </span>
    </div>
  );
}

/**
 * Page-level gate. Published → the page. Otherwise visitors get a "coming soon" or "unavailable" screen and
 * administrators get the page with a preview banner.
 */
export function FeatureGate({ feature, children, serverRender }: {
  feature: FeatureKey;
  children: React.ReactNode;
  /**
   * Include the page in the server HTML when the feature is published by default (SEO). Only for pages whose first
   * render doesn't depend on today's date. A status changed in this browser is applied as soon as the page hydrates.
   */
  serverRender?: boolean;
}) {
  const access = useFeatureAccess(feature);
  const status = useFeatureStatuses()[feature];
  const hydrated = useHydrated();
  const [asVisitor, setAsVisitor] = useState(false);
  // The saved status lives in the browser, so decide only after hydration to avoid flashing a disabled page.
  if (!hydrated) {
    if (serverRender && DEFAULT_FEATURE_STATUSES[feature] === "published") return <>{children}</>;
    return <div className="container-page py-16" aria-busy="true" aria-label="Loading page"><Skeleton className="h-64 w-full" /></div>;
  }
  if (access === "hidden") return <UnavailableNotice />;
  if (access === "coming_soon") return <ComingSoonNotice feature={feature} />;
  if (access === "preview") {
    return (
      <>
        <PreviewBanner feature={feature} asVisitor={asVisitor} onToggle={() => setAsVisitor((v) => !v)} />
        {!asVisitor ? children : status === "coming_soon" ? <ComingSoonNotice feature={feature} /> : <UnavailableNotice />}
      </>
    );
  }
  return <>{children}</>;
}

/** Inline sections (home page blocks, dashboard panels) that disappear when their feature isn't usable. */
export function IfFeature({ feature, children }: { feature: FeatureKey; children: React.ReactNode }) {
  return canUseFeature(useFeatureAccess(feature)) ? <>{children}</> : null;
}
