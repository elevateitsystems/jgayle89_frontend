"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import type { CollectionStore } from "@/lib/demo-store";

/** Subscribe to a collection store (server snapshot = seed data, so SSR works). */
export function useStore<T>(store: CollectionStore<T>): T[] {
  return useSyncExternalStore(store.subscribe, store.getSnapshot, store.getServerSnapshot);
}

const noopSubscribe = () => () => {};
/** Set once any page has mounted, so later mounts are known to be in-app navigations. */
let appMounted = false;

/**
 * Loading state for list data.
 * - First page load: no artificial delay, so the server HTML contains the real content (search engines see it).
 * - In-app navigation: a short simulated latency keeps the skeleton states exercised until a real API exists.
 * - `dateRelative`: for sample data whose dates are computed from "today" (events, offers). Server and browser can
 *   disagree about the date, so those lists show a skeleton until the page is running in the browser.
 */
export function useSimulatedLoading(ms = 450, { dateRelative = false }: { dateRelative?: boolean } = {}) {
  // `false` on the server and during hydration, so both render the same markup.
  const arrivedByNavigation = useSyncExternalStore(noopSubscribe, () => appMounted, () => false);
  const [simulate] = useState(arrivedByNavigation);
  const [done, setDone] = useState(false);
  const hydrated = useHydrated();
  useEffect(() => {
    appMounted = true;
    if (!simulate) return;
    const t = setTimeout(() => setDone(true), ms);
    return () => clearTimeout(t);
  }, [ms, simulate]);
  if (simulate) return !done;
  return dateRelative && !hydrated;
}
const loadedAt = typeof window !== "undefined" ? Date.now() : null;

/** Current time on the client, `null` during SSR/hydration (keeps markup identical). */
export function useClientNow(): number | null {
  return useSyncExternalStore(noopSubscribe, () => loadedAt, () => null);
}

/** True once running in the browser after hydration (false during SSR and the hydration pass). */
export function useHydrated(): boolean {
  return useClientNow() !== null;
}
