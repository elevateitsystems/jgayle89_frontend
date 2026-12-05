"use client";

import Link from "next/link";
import { ArrowRight, CalendarDays, Tag, Ticket, UserCheck, Wrench } from "lucide-react";
import { StatusPill } from "@/components/dashboard/status-pill";
import { buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { promotionAudiences, promotionEligibility, promotionServices, promotionSummary } from "@/features/services/promotion-copy";
import { describePromotion } from "@/features/services/pricing";
import { useAllPlans } from "@/features/membership/hooks";
import { useFeatureAccess } from "@/hooks/use-features";
import { useSession } from "@/hooks/use-session";
import { useStore } from "@/hooks/use-store";
import { formatDate } from "@/lib/date";
import { canUseFeature } from "@/lib/site-features";
import { cn } from "@/lib/utils";
import { serviceStore } from "@/services/marketplace-service";
import type { ServicePromotion } from "@/types";

/** One public promotion: what it is, what it covers, who qualifies, how to claim it and where to go next. */
export function PromotionCard({ promotion: p, headingLevel = "h2" }: { promotion: ServicePromotion; headingLevel?: "h2" | "h3" }) {
  const services = useStore(serviceStore);
  const plans = useAllPlans();
  const user = useSession();
  const servicesOpen = canUseFeature(useFeatureAccess("services"));
  const audiences = promotionAudiences(p, plans);
  const Heading = headingLevel;

  const action = (() => {
    if (!servicesOpen) return null;
    if (!user) return { href: `/login?next=${encodeURIComponent(audiences.has("veteran") || audiences.has("civilian") ? "/dashboard/services" : "/dashboard/business-services")}`, label: "Sign in to use this offer" };
    if (user.role !== "user") return { href: "/admin/services", label: "Manage in Services" };
    const mine = user.userType === "business_owner" ? "business" : user.userType === "civilian" ? "civilian" : "veteran";
    if (!audiences.has(mine)) return null;
    return { href: mine === "business" ? "/dashboard/business-services" : "/dashboard/services", label: "View eligible services" };
  })();

  const details = [
    { icon: Wrench, label: "Applies to", value: promotionServices(p, services) },
    { icon: UserCheck, label: "Who qualifies", value: promotionEligibility(p, plans) },
    { icon: Ticket, label: "How to claim", value: p.couponCode ? `Enter code ${p.couponCode} when you order` : "Applied automatically when you order" },
    { icon: CalendarDays, label: "Available", value: p.endsOn ? `Until ${formatDate(p.endsOn)}` : "Ongoing, no end date" },
  ];

  return (
    <article className="flex h-full flex-col rounded-lg border bg-card p-5 shadow-card">
      <StatusPill tone="good" className="w-fit"><Tag className="size-3" aria-hidden /> {describePromotion(p)}</StatusPill>
      <Heading className="mt-3 text-lg font-semibold text-olive-950">{p.name}</Heading>
      <p className="mt-1 text-sm text-foreground/80">{promotionSummary(p)}</p>
      <dl className="mt-4 space-y-2.5 border-t border-sand-200 pt-4 text-sm">
        {details.map((d) => (
          <div key={d.label} className="flex gap-2.5">
            <d.icon className="mt-0.5 size-4 shrink-0 text-olive-600" aria-hidden />
            <div className="min-w-0">
              <dt className="text-xs font-medium uppercase tracking-wider text-muted-foreground">{d.label}</dt>
              <dd className="break-words">{d.value}</dd>
            </div>
          </div>
        ))}
      </dl>
      <div className="mt-auto pt-5">
        {action ? (
          <Link href={action.href} className={cn(buttonVariants({ variant: "outline" }), "w-full")}>{action.label} <ArrowRight /></Link>
        ) : (
          <Link href="/pricing" className={cn(buttonVariants({ variant: "ghost" }), "w-full")}>Compare membership plans <ArrowRight /></Link>
        )}
      </div>
    </article>
  );
}

export function PromotionCardSkeleton() {
  return (
    <div className="space-y-3 rounded-lg border bg-card p-5 shadow-card" aria-hidden>
      <Skeleton className="h-5 w-24" />
      <Skeleton className="h-6 w-2/3" />
      <Skeleton className="h-4 w-full" />
      <Skeleton className="h-32 w-full" />
    </div>
  );
}
