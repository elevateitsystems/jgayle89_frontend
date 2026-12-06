"use client";

import { useMemo } from "react";
import { useStore } from "@/hooks/use-store";
import {
  actionProgressStore, caseStore, currentSettings, financialSettingsStore, liveProfileStore, milestoneStore, publishedStore, referenceRuleStore,
} from "@/services/financial-service";

export const useFinancialCases = () => useStore(caseStore);
export const usePublishedSnapshots = () => useStore(publishedStore);
export const useLiveProfiles = () => useStore(liveProfileStore);
export const useActionProgress = () => useStore(actionProgressStore);
export const useMilestones = () => useStore(milestoneStore);
export const useReferenceRules = () => useStore(referenceRuleStore);
export const useSettingsVersions = () => useStore(financialSettingsStore);

export function useFinancialSettings() {
  const all = useStore(financialSettingsStore);
  return useMemo(() => currentSettings(all), [all]);
}

/** One member's cases, published reports (newest first) and live profile. */
export function useMemberFinance(memberId: string | undefined) {
  const cases = useFinancialCases();
  const published = usePublishedSnapshots();
  const profiles = useLiveProfiles();
  return useMemo(() => {
    const mine = cases.filter((c) => c.memberId === memberId).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    const reports = published.filter((p) => p.memberId === memberId && p.status !== "archived").sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
    return {
      cases: mine,
      active: mine.find((c) => ["requested", "confirmed"].includes(c.appointment.status) || (c.appointment.status === "completed" && c.report.status !== "published" && c.report.status !== "archived")),
      reports,
      latest: reports.find((r) => r.status === "published"),
      profile: profiles.find((p) => p.memberId === memberId),
    };
  }, [cases, published, profiles, memberId]);
}
