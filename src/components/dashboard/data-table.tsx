"use client";

import { useMemo, useState } from "react";
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronLeft, ChevronRight } from "lucide-react";
import { ActiveFilters, type FilterChip } from "@/components/shared/active-filters";
import { SearchInput } from "@/components/shared/search-input";
import { CollapsibleFilters } from "@/components/shared/collapsible-filters";
import { EmptyState, ErrorState } from "@/components/shared/empty-state";
import { Button } from "@/components/ui/button";
import { NativeSelect } from "@/components/ui/native-select";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { cn } from "@/lib/utils";

export interface Column<T> {
  id: string;
  header: string;
  cell: (row: T) => React.ReactNode;
  /** Makes the column sortable. */
  sort?: (row: T) => string | number;
  className?: string;
  /**
   * Leave the column out while the table itself is narrow (the first column should never be hidden). Widths are
   * the table's own, not the screen's, because the sidebar changes the space available. In narrow containers
   * (phones) rows become cards, which list every column.
   */
  hideBelow?: "sm" | "md" | "lg" | "xl" | "2xl";
  /** Visually hidden header (action columns). */
  srOnlyHeader?: boolean;
}

// Cards below 36rem; between there and each threshold the column is left out of the table.
const HIDE = {
  sm: "",
  md: "@xl:@max-[44rem]:hidden",
  lg: "@xl:@max-[56rem]:hidden",
  xl: "@xl:@max-[68rem]:hidden",
  "2xl": "@xl:@max-[80rem]:hidden",
} as const;

interface Props<T> {
  rows: T[];
  columns: Column<T>[];
  rowKey: (row: T) => string;
  /** Accessible name for the table. */
  label: string;
  search?: { placeholder: string; text: (row: T) => string };
  /** Extra controls (selects, chips) rendered next to the search box. */
  filters?: React.ReactNode;
  /** Buttons that must stay visible even when filters are collapsed on phones. */
  actions?: React.ReactNode;
  /** Pass the active filters to show removable chips and to collapse the filter controls on phones. */
  activeFilters?: FilterChip[];
  loading?: boolean;
  error?: boolean;
  onRetry?: () => void;
  pageSize?: number;
  defaultSort?: { id: string; dir: "asc" | "desc" };
  empty: { title: string; description?: string; actionLabel?: string; onAction?: () => void };
  /** Shown instead of `empty` when the user's search/filters hide every row. */
  noMatches?: { onClear: () => void };
  className?: string;
}

/** Searchable, sortable, paginated table with loading / empty / error states. Pure UI — data comes from the caller. */
export function DataTable<T>({
  rows, columns, rowKey, label, search, filters, actions, activeFilters, loading, error, onRetry, pageSize = 8, defaultSort, empty, noMatches, className,
}: Props<T>) {
  const [q, setQ] = useState("");
  const [sort, setSort] = useState(defaultSort ?? null);
  const [page, setPage] = useState(1);

  const visible = useMemo(() => {
    const needle = q.toLowerCase().trim();
    let out = needle && search ? rows.filter((r) => search.text(r).toLowerCase().includes(needle)) : rows;
    const col = sort && columns.find((c) => c.id === sort.id);
    if (col?.sort) {
      const get = col.sort;
      out = [...out].sort((a, b) => {
        const x = get(a);
        const y = get(b);
        const r = typeof x === "number" && typeof y === "number" ? x - y : String(x).localeCompare(String(y));
        return sort!.dir === "asc" ? r : -r;
      });
    }
    return out;
  }, [rows, q, sort, columns, search]);

  const pageCount = Math.max(1, Math.ceil(visible.length / pageSize));
  const safePage = Math.min(page, pageCount);
  const paged = visible.slice((safePage - 1) * pageSize, safePage * pageSize);
  const from = visible.length === 0 ? 0 : (safePage - 1) * pageSize + 1;

  function toggleSort(id: string) {
    setSort((s) => (s?.id === id ? (s.dir === "asc" ? { id, dir: "desc" } : null) : { id, dir: "asc" }));
    setPage(1);
  }

  const sortable = columns.filter((c) => c.sort && !c.srOnlyHeader);
  const searchBox = search && (
    <SearchInput value={q} onChange={(v) => { setQ(v); setPage(1); }} label={`Search ${label}`} placeholder={search.placeholder} />
  );
  const chips: FilterChip[] = [
    ...(q.trim() ? [{ key: "q", label: `Search: ${q.trim()}`, clear: () => setQ("") }] : []),
    ...(activeFilters ?? []),
  ];
  const clearAll = () => {
    setQ("");
    setPage(1);
    noMatches?.onClear();
  };

  return (
    <div className={cn("@container rounded-lg border bg-card shadow-card", className)}>
      {activeFilters ? (
        <div className="space-y-3 border-b p-4">
          <CollapsibleFilters lead={searchBox} count={chips.length}>
            {filters && <div className="flex flex-wrap items-center gap-2">{filters}</div>}
          </CollapsibleFilters>
          {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
          <ActiveFilters chips={chips} onClearAll={clearAll} />
        </div>
      ) : (search || filters || actions) && (
        <div className="flex flex-col gap-3 border-b p-4 sm:flex-row sm:items-center">
          {searchBox && <div className="flex-1">{searchBox}</div>}
          {(filters || actions) && <div className="flex flex-wrap items-center gap-2">{filters}{actions}</div>}
        </div>
      )}

      {error ? (
        <div className="p-6">
          <ErrorState onRetry={onRetry} />
        </div>
      ) : loading ? (
        <div className="space-y-3 p-4" aria-busy="true" aria-label={`Loading ${label}`}>
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-12 w-full" />
          ))}
        </div>
      ) : visible.length === 0 ? (
        <div className="p-6">
          {rows.length > 0 || q || chips.length > 0 ? (
            <EmptyState
              title="Nothing matches"
              description="Try a different search or clear your filters."
              actionLabel="Clear search & filters"
              onAction={clearAll}
            />
          ) : (
            <EmptyState {...empty} />
          )}
        </div>
      ) : (
        <>
          {sortable.length > 0 && (
            <label className="flex items-center gap-2 border-b px-4 py-2 text-xs font-medium text-muted-foreground @xl:hidden">
              Sort by
              <NativeSelect
                className="h-9 flex-1 text-sm"
                value={sort ? `${sort.id}:${sort.dir}` : ""}
                onChange={(e) => {
                  const [id, dir] = e.target.value.split(":");
                  setSort(id ? { id, dir: dir as "asc" | "desc" } : null);
                  setPage(1);
                }}
              >
                <option value="">Default order</option>
                {sortable.flatMap((c) => [
                  <option key={`${c.id}-asc`} value={`${c.id}:asc`}>{c.header} (ascending)</option>,
                  <option key={`${c.id}-desc`} value={`${c.id}:desc`}>{c.header} (descending)</option>,
                ])}
              </NativeSelect>
            </label>
          )}
          <Table aria-label={label} className="@max-xl:block">
            <TableHeader className="@max-xl:hidden">
              <TableRow>
                {columns.map((c, i) => {
                  const dir = sort?.id === c.id ? sort.dir : null;
                  return (
                    <TableHead
                      key={c.id}
                      aria-sort={dir ? (dir === "asc" ? "ascending" : "descending") : undefined}
                      className={cn(i === 0 && "pl-4", i === columns.length - 1 && "pr-4", c.hideBelow && HIDE[c.hideBelow], c.className)}
                    >
                      {c.srOnlyHeader ? (
                        <span className="sr-only">{c.header}</span>
                      ) : c.sort ? (
                        <button type="button" onClick={() => toggleSort(c.id)} className="inline-flex items-center gap-1 font-medium hover:text-olive-950">
                          {c.header}
                          {dir === "asc" ? <ArrowUp className="size-3.5" aria-hidden /> : dir === "desc" ? <ArrowDown className="size-3.5" aria-hidden /> : <ArrowUpDown className="size-3.5 opacity-40" aria-hidden />}
                        </button>
                      ) : (
                        c.header
                      )}
                    </TableHead>
                  );
                })}
              </TableRow>
            </TableHeader>
            <TableBody className="@max-xl:block">
              {paged.map((row) => (
                // In narrow containers each row is a card: the first column leads, the rest are labelled lines.
                <TableRow key={rowKey(row)} className="@max-xl:flex @max-xl:flex-col @max-xl:gap-2 @max-xl:px-4 @max-xl:py-3">
                  {columns.map((c, i) => (
                    <TableCell
                      key={c.id}
                      className={cn(
                        "whitespace-normal @max-[64rem]:[&_*]:!whitespace-normal @max-xl:flex @max-xl:items-start @max-xl:gap-3 @max-xl:p-0 @max-xl:[overflow-wrap:anywhere]",
                        i === 0 ? "pl-4" : c.srOnlyHeader ? "@max-xl:justify-end" : "@max-xl:justify-between",
                        i === columns.length - 1 && "pr-4",
                        c.hideBelow && HIDE[c.hideBelow],
                        c.className,
                      )}
                    >
                      {i > 0 && !c.srOnlyHeader && <span className="shrink-0 pt-0.5 text-xs font-medium text-muted-foreground @xl:hidden">{c.header}</span>}
                      <div className={cn("@xl:contents", i === 0 ? "@max-xl:min-w-0 @max-xl:flex-1" : "@max-xl:min-w-0 @max-xl:text-right")}>{c.cell(row)}</div>
                    </TableCell>
                  ))}
                </TableRow>
              ))}
            </TableBody>
          </Table>

          <div className="flex flex-col items-center justify-between gap-3 border-t px-4 py-3 text-sm text-muted-foreground sm:flex-row">
            <p aria-live="polite">
              Showing <span className="font-medium text-foreground">{from}–{Math.min(safePage * pageSize, visible.length)}</span> of{" "}
              <span className="font-medium text-foreground">{visible.length}</span>
            </p>
            {pageCount > 1 && (
              <nav aria-label={`${label} pagination`} className="flex items-center gap-1.5">
                <Button variant="outline" size="icon-sm" disabled={safePage === 1} onClick={() => setPage(safePage - 1)} aria-label="Previous page">
                  <ChevronLeft />
                </Button>
                <span className="px-2 tabular-nums">Page {safePage} of {pageCount}</span>
                <Button variant="outline" size="icon-sm" disabled={safePage === pageCount} onClick={() => setPage(safePage + 1)} aria-label="Next page">
                  <ChevronRight />
                </Button>
              </nav>
            )}
          </div>
        </>
      )}
    </div>
  );
}
