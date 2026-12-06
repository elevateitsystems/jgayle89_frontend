"use client";

import { useEffect } from "react";
import { useSession } from "@/hooks/use-session";
import { analyticsService } from "@/services/analytics-service";
import type { EngagementKind } from "@/types";

/**
 * Records one engagement event for regional analytics when `subjectId` (or `signal` for searches) changes.
 * Only the kind, date, member id/state and subject id are stored — never search terms or page content.
 */
export function useTrackEngagement(kind: EngagementKind, subjectId: string | undefined, signal?: string) {
  const user = useSession();
  const userId = user?.id;
  const state = user?.location?.state;
  useEffect(() => {
    if (kind === "directory_search" ? !signal : !subjectId) return;
    analyticsService.track(kind, { userId, state, subjectId: kind === "directory_search" ? undefined : subjectId });
    // `signal` only triggers a new search event; its value is never stored.
  }, [kind, subjectId, signal, userId, state]);
}
