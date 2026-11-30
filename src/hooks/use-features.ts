"use client";

import { useCallback, useMemo } from "react";
import { DEFAULT_FEATURE_STATUSES, featureAccess, type FeatureAccess } from "@/lib/site-features";
import { featureStore } from "@/services/feature-service";
import { useSession } from "./use-session";
import { useStore } from "./use-store";
import type { FeatureKey, FeatureStatuses } from "@/types";

export function useFeatureStatuses(): FeatureStatuses {
  const records = useStore(featureStore);
  return useMemo(() => ({ ...DEFAULT_FEATURE_STATUSES, ...records[0] }), [records]);
}

/** A stable lookup: what may the current viewer do with a feature? */
export function useFeatureAccessMap(): (key: FeatureKey) => FeatureAccess {
  const statuses = useFeatureStatuses();
  const viewer = useSession();
  return useCallback((key: FeatureKey) => featureAccess(statuses[key], viewer), [statuses, viewer]);
}

export function useFeatureAccess(key: FeatureKey): FeatureAccess {
  return useFeatureAccessMap()(key);
}

export interface NavEntry {
  label: string;
  href: string;
  feature?: FeatureKey;
}

/** Navigation links with hidden features removed and unpublished ones tagged. */
export function useFeatureLinks<T extends NavEntry>(items: readonly T[]): (T & { tag?: string })[] {
  const access = useFeatureAccessMap();
  const statuses = useFeatureStatuses();
  return useMemo(
    () =>
      items.flatMap((item) => {
        if (!item.feature) return [item];
        const a = access(item.feature);
        if (a === "hidden") return [];
        const tag = a === "coming_soon" ? "Soon" : a === "preview" ? (statuses[item.feature] === "draft" ? "Draft" : statuses[item.feature] === "disabled" ? "Off" : "Soon") : undefined;
        return [{ ...item, tag }];
      }),
    [items, access, statuses],
  );
}
