"use client";

import { useMemo } from "react";
import { defaultSettings, settingsStore } from "@/services/settings-service";
import { useFeatureStatuses } from "./use-features";
import { useStore } from "./use-store";
import type { SiteSettings } from "@/types";

export function useSiteSettings(): SiteSettings {
  const records = useStore(settingsStore);
  return useMemo(() => ({ ...defaultSettings, ...records[0] }), [records]);
}

/** Whether new public sign-ups are accepted (existing members always sign in). Same switch as Feature Visibility. */
export function useRegistrationOpen(): boolean {
  return useFeatureStatuses().registration === "published";
}
