"use client";

import Link from "next/link";
import { Tag } from "lucide-react";
import { PromotionCard, PromotionCardSkeleton } from "./promotion-card";
import { useLivePromotions } from "./use-live-promotions";
import { DemoNotice } from "@/components/shared/demo-notice";
import { EmptyState } from "@/components/shared/empty-state";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** Public promotions page. Nothing is charged or redeemed in this preview. */
export function PromotionsClient() {
  const { promotions, loading } = useLivePromotions();
  return (
    <>
      <section className="border-b border-sand-200 bg-sand-100">
        <div className="container-page py-10 sm:py-14">
          <p className="eyebrow">Promotions</p>
          <h1 className="mt-2 text-4xl font-semibold text-olive-950 sm:text-5xl">Member promotions</h1>
          <p className="mt-3 max-w-2xl text-base text-muted-foreground sm:text-lg">
            Savings on Mission: SITREP additional services. Offers don&apos;t stack — the best one you qualify for applies. Payments aren&apos;t connected yet, so nothing is charged in this preview.
          </p>
          <div className="mt-5"><DemoNotice /></div>
        </div>
      </section>
      <div className="container-page py-8 sm:py-12">
        {loading ? (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3" aria-busy="true" aria-label="Loading promotions">
            {[0, 1, 2].map((i) => <PromotionCardSkeleton key={i} />)}
          </div>
        ) : promotions.length === 0 ? (
          <EmptyState icon={Tag} title="No active promotions" description="Check back soon for new member savings.">
            <Link href="/pricing" className={cn(buttonVariants({ variant: "outline" }), "mt-6")}>See membership plans</Link>
          </EmptyState>
        ) : (
          <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {promotions.map((p) => <li key={p.id}><PromotionCard promotion={p} /></li>)}
          </ul>
        )}
      </div>
    </>
  );
}
