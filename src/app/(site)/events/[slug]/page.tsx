import type { Metadata } from "next";
import { EventDetail } from "@/components/events/event-detail";
import { events } from "@/data/events";
import { FeatureGate } from "@/components/features/feature-gate";
export function generateStaticParams() {
  return events.map((e) => ({ slug: e.slug }));
}

export async function generateMetadata({ params }: PageProps<"/events/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const e = events.find((x) => x.slug === slug);
  return e ? { title: e.title, description: e.summary } : { title: "Event", robots: { index: false } };
}

export default async function EventPage({ params }: PageProps<"/events/[slug]">) {
  const { slug } = await params;
  return (
    <FeatureGate feature="events">
      <EventDetail slug={slug} />
    </FeatureGate>
  );
}
