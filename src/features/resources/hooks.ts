"use client";

import { useMemo } from "react";
import { useBadgeLookup, useBadges } from "@/features/badges/hooks";
import { catalogueItem, directoryItems } from "@/features/resources/directory";
import { useStore } from "@/hooks/use-store";
import { resourcePageDefaults } from "@/lib/mock-data/resource-page";
import { businessStore } from "@/services/business-service";
import { resourcePageStore, resourceStore } from "@/services/resource-service";
import type { ResourcePageSettings } from "@/types";

export const useResources = () => useStore(resourceStore);

export function useResourcePageSettings(): ResourcePageSettings {
  const records = useStore(resourcePageStore);
  return useMemo(() => ({ ...resourcePageDefaults, ...records[0] }), [records]);
}

/** Everything the public Resources page can list: open catalogue entries plus directory nonprofits and food banks. */
export function useResourceItems() {
  const resources = useResources();
  const businesses = useStore(businessStore);
  const settings = useResourcePageSettings();
  const badges = useBadges();
  const { idsFor } = useBadgeLookup();
  return useMemo(() => {
    // Only public badges decide what appears publicly, whoever happens to be looking.
    const open = new Set(badges.filter((b) => b.visibility === "public").map((b) => b.id));
    const publicIds = (id: string) => idsFor(id).filter((x) => open.has(x));
    const catalogue = resources.filter((r) => !r.hidden && !r.requiresFeature && r.kind !== "financial-tool").map(catalogueItem);
    return [...catalogue, ...directoryItems(businesses, settings, publicIds)];
  }, [resources, businesses, settings, badges, idsFor]);
}
