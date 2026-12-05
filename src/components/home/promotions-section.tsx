"use client";

import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { PromotionCard, PromotionCardSkeleton } from "@/components/promotions/promotion-card";
import { useLivePromotions } from "@/components/promotions/use-live-promotions";
import { SectionHeading } from "@/components/shared/section-heading";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function PromotionsSection() {
  const { promotions, loading } = useLivePromotions();
  const shown = promotions.slice(0, 3);
  if (!loading && shown.length === 0) return null;
  return (
    <section className="section-y border-y border-sand-200 bg-sand-100" aria-labelledby="promotions-heading">
      <div className="container-page">
        <SectionHeading
          id="promotions-heading"
          eyebrow="Member savings"
          title="Current promotions"
          description="Savings on additional services for Mission: SITREP members and business members."
          action={<Link href="/promotions" className={cn(buttonVariants({ variant: "outline" }))}>View all promotions <ArrowRight /></Link>}
        />
        <ul className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {loading
            ? [0, 1, 2].map((i) => <li key={i}><PromotionCardSkeleton /></li>)
            : shown.map((p) => <li key={p.id}><PromotionCard promotion={p} headingLevel="h3" /></li>)}
        </ul>
      </div>
    </section>
  );
}
