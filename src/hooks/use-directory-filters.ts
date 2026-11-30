"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { defaultFilters, type BusinessFilters } from "@/lib/business-filters";

export type DirectoryView = "grid" | "list" | "map";

const SORTS = ["featured", "rating", "name", "newest"] as const;

function parse(params: URLSearchParams) {
  const sort = params.get("sort") as BusinessFilters["sort"] | null;
  const v = params.get("view");
  const view: DirectoryView = v === "list" || v === "map" ? v : "grid";
  const filters: BusinessFilters = {
    q: params.get("q") ?? "",
    location: params.get("location") ?? "",
    category: params.get("category") ?? "",
    subcategory: params.get("sub") ?? "",
    branch: params.get("branch") ?? "",
    minRating: Number(params.get("rating") ?? 0) || 0,
    badges: (params.get("badges") ?? "").split(",").filter(Boolean),
    hiring: params.get("hiring") === "1",
    sort: sort && SORTS.includes(sort) ? sort : defaultFilters.sort,
  };
  return { filters, view, page: Math.max(1, Number(params.get("page") ?? 1) || 1) };
}

/**
 * Filter state for the directory. State lives in React (instant UI) and is mirrored into the URL so searches are
 * shareable. Links that point back at the directory (a badge, a category in the footer) are picked up too.
 */
export function useDirectoryFilters() {
  const params = useSearchParams();

  const [filters, setFilters] = useState<BusinessFilters>(() => parse(params).filters);
  const [view, setViewState] = useState<DirectoryView>(() => parse(params).view);
  const [page, setPage] = useState(() => parse(params).page);
  /** The query string this hook last wrote, to tell its own URL updates apart from navigation. */
  const written = useRef<string | null>(null);

  const update = useCallback((patch: Partial<BusinessFilters>) => {
    setFilters((f) => ({ ...f, ...patch }));
    setPage(1);
  }, []);

  const clear = useCallback(() => {
    setFilters(defaultFilters);
    setPage(1);
  }, []);

  // A navigation changed the query string while this page stayed mounted: apply what the link asked for.
  useEffect(() => {
    const current = window.location.search.replace(/^\?/, "");
    if (written.current === null || current === written.current) return;
    written.current = current;
    const next = parse(new URLSearchParams(current));
    setFilters(next.filters);
    setViewState(next.view);
    setPage(next.page);
    window.scrollTo({ top: 0 });
  }, [params]);

  // Mirror state into the URL (no navigation, no scroll jump).
  useEffect(() => {
    const sp = new URLSearchParams();
    if (filters.q) sp.set("q", filters.q);
    if (filters.location) sp.set("location", filters.location);
    if (filters.category) sp.set("category", filters.category);
    if (filters.subcategory) sp.set("sub", filters.subcategory);
    if (filters.branch) sp.set("branch", filters.branch);
    if (filters.minRating) sp.set("rating", String(filters.minRating));
    if (filters.badges.length) sp.set("badges", filters.badges.join(","));
    if (filters.hiring) sp.set("hiring", "1");
    if (filters.sort !== "featured") sp.set("sort", filters.sort);
    if (view !== "grid") sp.set("view", view);
    if (page > 1) sp.set("page", String(page));
    const qs = sp.toString();
    written.current = qs;
    window.history.replaceState(null, "", qs ? `?${qs}` : window.location.pathname);
  }, [filters, view, page]);

  return { filters, update, clear, view, setView: setViewState, page, setPage };
}
