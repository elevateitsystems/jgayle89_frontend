"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { ChevronLeft, ChevronRight, ExternalLink, MoreHorizontal, Pencil, Plus, Star, Trash2, ArrowDown, ArrowUp } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "./page-header";
import { BusinessFilterPanel } from "./business-filters";
import { AdminMemberLink } from "./entity-links";
import { BadgeRow } from "@/components/badges/business-badge";
import { useBadges } from "@/features/badges/hooks";
import { appliesToBusiness } from "@/features/badges/rules";
import { useBusinessRecords, useRegions } from "@/features/members/hooks";
import { EMPTY_BUSINESS_FILTERS, filterBusinessRecords, type BusinessSearchFilters } from "@/features/members/search";
import { StatusBadge } from "./status-badge";
import { EmptyState } from "@/components/shared/empty-state";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Switch } from "@/components/ui/switch";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useCategories } from "@/hooks/use-categories";
import { useSession } from "@/hooks/use-session";
import { useBusinesses } from "@/hooks/use-businesses";
import { formatDate } from "@/lib/date";
import { businessService } from "@/services/business-service";
import { useStore } from "@/hooks/use-store";
import { userStore } from "@/services/user-service";
import type { Business, ListingStatus } from "@/types";

const PAGE_SIZE = 8;

export function BusinessesTable() {
  const viewer = useSession();
  const router = useRouter();
  const { businesses, loading } = useBusinesses();
  /** Same ordering as businessService.moveFeatured, so the end-of-list arrows can be disabled. */
  const featuredIds = useMemo(() => businesses.filter((b) => b.featured).sort((a, b) => (a.featuredOrder ?? 9999) - (b.featuredOrder ?? 9999)).map((b) => b.id), [businesses]);
  const { categories, categoryName } = useCategories();
  const users = useStore(userStore);
  const records = useBusinessRecords();
  const groups = useRegions();
  const badges = useBadges().filter(appliesToBusiness);
  const params = useSearchParams();
  // Other admin screens deep-link here, e.g. /admin/businesses?region=…
  const [filters, setFilters] = useState<BusinessSearchFilters>(() => ({ ...EMPTY_BUSINESS_FILTERS, regionId: params.get("region") ?? "", badges: params.get("badge") ? [params.get("badge")!] : [] }));
  const [page, setPage] = useState(1);
  const [toDelete, setToDelete] = useState<Business | null>(null);
  const [deleting, setDeleting] = useState(false);

  const filtered = useMemo(() => {
    const ids = new Set(filterBusinessRecords(records, filters, { groups }).map((r) => r.id));
    return businesses.filter((b) => ids.has(b.id));
  }, [businesses, records, filters, groups]);
  const tierOf = (id: string) => records.find((r) => r.id === id)?.tier ?? "Free";
  const replaceFilters = (next: BusinessSearchFilters) => { setFilters(next); setPage(1); };

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, pageCount);
  const rows = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);
  const hasFilters = Object.values(filters).some((v) => (Array.isArray(v) ? v.length > 0 : !!v));

  async function confirmDelete() {
    if (!toDelete) return;
    setDeleting(true);
    try {
      await businessService.remove(toDelete.id);
      toast.success(`Deleted "${toDelete.name}"`);
      setToDelete(null);
    } catch {
      toast.error("Couldn't delete the business. Please try again.");
    } finally {
      setDeleting(false);
    }
  }

  async function changeStatus(b: Business, next: ListingStatus) {
    await businessService.update(b.id, { status: next }, viewer ?? undefined);
    toast.success(`${b.name} is now ${next}`);
  }

  async function setFeatured(b: Business, featured: boolean) {
    try { await businessService.setFeatured(b.id, featured, viewer ?? undefined); toast.success(featured ? `${b.name} added to Featured` : `${b.name} removed from Featured`); }
    catch (e) { toast.error("Couldn't update Featured", { description: e instanceof Error ? e.message : undefined }); }
  }

  return (
    <>
      <PageHeader
        title="Businesses"
        description={`${businesses.length} listings in this demo workspace. Changes are saved to your browser only.`}
        actions={
          <Link href="/admin/businesses/new" className={buttonVariants()}>
            <Plus /> Add business
          </Link>
        }
      />

      <BusinessFilterPanel filters={filters} onChange={(patch) => replaceFilters({ ...filters, ...patch })} onReplace={replaceFilters} groups={groups} badges={badges} categories={categories} />
      <p className="mb-3 text-sm text-muted-foreground" aria-live="polite"><span className="font-semibold text-foreground">{filtered.length}</span> of {businesses.length} listings match</p>

      <div className="rounded-lg border bg-card shadow-card">
        {loading ? (
          <div className="space-y-3 p-4">
            {Array.from({ length: 5 }).map((_, i) => (
              <Skeleton key={i} className="h-14 w-full" />
            ))}
          </div>
        ) : rows.length === 0 ? (
          <div className="p-6">
            <EmptyState
              title="No businesses found"
              description={hasFilters ? "No listings match these filters." : "Add your first business to get started."}
              actionLabel={hasFilters ? "Clear filters" : undefined}
              onAction={() => replaceFilters(EMPTY_BUSINESS_FILTERS)}
            />
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="pl-4">Business</TableHead>
                <TableHead className="hidden md:table-cell">Category</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="hidden lg:table-cell">Rating (demo)</TableHead>
                <TableHead className="hidden xl:table-cell">Owner / Featured</TableHead>
                <TableHead className="hidden xl:table-cell">Added</TableHead>
                <TableHead className="w-14 pr-4 text-right"><span className="sr-only">Actions</span></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((b) => (
                <TableRow key={b.id}>
                  <TableCell className="pl-4 whitespace-normal">
                    <div className="min-w-0">
                    <Link href={`/admin/businesses/${b.id}/edit`} className="flex min-w-0 items-center gap-3">
                      <span className="relative size-11 shrink-0 overflow-hidden rounded-md bg-sand-200 max-[399px]:hidden">
                        <Image src={b.coverImage} alt="" fill sizes="44px" className="object-cover" />
                      </span>
                      <span className="min-w-0">
                        <span className="block max-w-[10rem] break-words font-semibold text-olive-950 hover:underline min-[400px]:max-w-[12rem] sm:max-w-xs sm:truncate">{b.name}</span>
                        <span className="block max-w-[10rem] text-xs text-muted-foreground min-[400px]:max-w-[12rem] sm:max-w-xs sm:truncate">{b.city}, {b.state} · {tierOf(b.id)}</span>
                      </span>
                    </Link>
                    <BadgeRow businessId={b.id} max={3} className="mt-1.5 max-w-[10rem] min-[400px]:max-w-[12rem] sm:max-w-[18rem] max-sm:[&_span]:whitespace-normal" />
                    </div>
                  </TableCell>
                  <TableCell className="hidden md:table-cell whitespace-normal">{categoryName(b.category)}</TableCell>
                  <TableCell><StatusBadge status={b.status} /></TableCell>
                  <TableCell className="hidden lg:table-cell whitespace-normal">
                    <span className="inline-flex items-center gap-1 tabular-nums">
                      <Star className="size-3.5 fill-brass text-brass" aria-hidden /> {b.rating.toFixed(1)}
                      <span className="text-xs text-muted-foreground">({b.reviewCount})</span>
                    </span>
                  </TableCell>
                  <TableCell className="hidden xl:table-cell whitespace-normal">
                    <div className="space-y-2">
                      <p className="max-w-44 truncate text-xs text-muted-foreground">{b.ownerId ? <AdminMemberLink userId={b.ownerId} name={users.find((u) => u.id === b.ownerId)?.name} className="font-medium" /> : "No owner assigned"}</p>
                      <div className="flex items-center gap-2">
                        <Switch size="sm" checked={b.featured} onCheckedChange={(v) => setFeatured(b, v)} aria-label={`${b.name} featured`} />
                        <span className="text-xs">Featured</span>
                        {b.featured && <>
                          <Button variant="ghost" size="icon-xs" aria-label={`Move ${b.name} up`} disabled={featuredIds.indexOf(b.id) <= 0} onClick={() => businessService.moveFeatured(b.id, "up", viewer ?? undefined)}><ArrowUp /></Button>
                          <Button variant="ghost" size="icon-xs" aria-label={`Move ${b.name} down`} disabled={featuredIds.indexOf(b.id) === featuredIds.length - 1} onClick={() => businessService.moveFeatured(b.id, "down", viewer ?? undefined)}><ArrowDown /></Button>
                        </>}
                      </div>
                    </div>
                  </TableCell>
                  <TableCell className="hidden text-muted-foreground xl:table-cell whitespace-normal">{formatDate(b.createdAt)}</TableCell>
                  <TableCell className="pr-4 text-right">
                    <DropdownMenu>
                      <DropdownMenuTrigger render={<Button variant="ghost" size="icon-sm" aria-label={`Actions for ${b.name}`} />}>
                        <MoreHorizontal />
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="w-48">
                        <DropdownMenuItem onClick={() => router.push(`/admin/businesses/${b.id}/edit`)}>
                          <Pencil /> Edit
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => router.push(`/directory/${b.slug}`)}>
                          <ExternalLink /> View listing
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuGroup>
                          <DropdownMenuLabel>Set status</DropdownMenuLabel>
                          {(["active", "pending", "draft"] as ListingStatus[]).filter((s) => s !== b.status).map((s) => (
                            <DropdownMenuItem key={s} onClick={() => changeStatus(b, s)} className="capitalize">
                              Mark {s}
                            </DropdownMenuItem>
                          ))}
                        </DropdownMenuGroup>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem variant="destructive" onClick={() => setToDelete(b)}>
                          <Trash2 /> Delete
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}

        {!loading && filtered.length > 0 && (
          <div className="flex flex-col items-center justify-between gap-3 border-t px-4 py-3 text-sm text-muted-foreground sm:flex-row">
            <p>
              Showing {(safePage - 1) * PAGE_SIZE + 1}–{Math.min(safePage * PAGE_SIZE, filtered.length)} of {filtered.length}
            </p>
            <div className="flex items-center gap-2">
              <Button variant="outline" size="icon-sm" disabled={safePage === 1} onClick={() => setPage(safePage - 1)} aria-label="Previous page">
                <ChevronLeft />
              </Button>
              <span className="tabular-nums">Page {safePage} of {pageCount}</span>
              <Button variant="outline" size="icon-sm" disabled={safePage === pageCount} onClick={() => setPage(safePage + 1)} aria-label="Next page">
                <ChevronRight />
              </Button>
            </div>
          </div>
        )}
      </div>

      <AlertDialog open={!!toDelete} onOpenChange={(o) => !o && setToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this business?</AlertDialogTitle>
            <AlertDialogDescription>
              <strong>{toDelete?.name}</strong> will be removed from the directory. In this demo you can restore it with “Reset demo data”.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={confirmDelete} disabled={deleting} className="bg-destructive text-white hover:bg-destructive/90">
              {deleting ? "Deleting…" : "Delete business"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
