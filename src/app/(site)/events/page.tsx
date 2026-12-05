import type { Metadata } from "next";
import { connection } from "next/server";
import { EventsClient } from "@/components/events/events-client";
import { FeatureGate } from "@/components/features/feature-gate";
export const metadata: Metadata = {
  title: "Community Events",
  description: "Upcoming networking mixers, career fairs, workshops and outings for the veteran community.",
};

export default async function EventsPage() {
  // Rendered per request: the content depends on the query string and on today\'s sample dates.
  await connection();
  return (
    <FeatureGate feature="events" serverRender>
      <EventsClient />
    </FeatureGate>
  );
}
