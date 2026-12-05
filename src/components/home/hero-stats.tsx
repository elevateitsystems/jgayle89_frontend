"use client";

import { IfFeature } from "@/components/features/feature-gate";
import { usePublicBusinesses } from "@/hooks/use-businesses";
import { useCategories } from "@/hooks/use-categories";
import { usePublishedEvents } from "@/hooks/use-events";
import { isUpcoming } from "@/lib/date";

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div>
      <dt className="text-xs uppercase tracking-wider text-olive-300">{label}</dt>
      <dd className="mt-1 font-heading text-3xl font-semibold text-white tabular-nums">{value}</dd>
    </div>
  );
}

/** Homepage headline figures, counted from the live data so admin changes show up. */
export function HeroStats() {
  const { businesses } = usePublicBusinesses();
  const { categories } = useCategories(); // active primary categories only
  const { events } = usePublishedEvents();
  return (
    <dl className="mt-10 grid max-w-xl grid-cols-3 gap-4 border-t border-olive-800 pt-6">
      <Stat label="Businesses" value={businesses.length} />
      <Stat label="Categories" value={categories.length} />
      <IfFeature feature="events">
        <Stat label="Upcoming events" value={events.filter((e) => isUpcoming(e.date)).length} />
      </IfFeature>
    </dl>
  );
}
