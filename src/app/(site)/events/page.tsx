import type { Metadata } from "next";
import { EventsClient } from "@/components/events/events-client";
import { FeatureGate } from "@/components/features/feature-gate";
export const metadata: Metadata = {
  title: "Community Events",
  description: "Upcoming networking mixers, career fairs, workshops and outings for the veteran community.",
};

export default function EventsPage() {
  return (
    <FeatureGate feature="events">
      <EventsClient />
    </FeatureGate>
  );
}
