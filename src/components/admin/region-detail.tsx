"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Download } from "lucide-react";
import { AdminBusinessLink, AdminMemberLink } from "./entity-links";
import { PageHeader } from "./page-header";
import { RegionAssignees, StateChips, useRegionCounts } from "./region-summary";
import { StatusBadge } from "./status-badge";
import { DataTable, type Column } from "@/components/dashboard/data-table";
import { Panel, StatCard } from "@/components/dashboard/panel";
import { EmptyState } from "@/components/shared/empty-state";
import type { FilterChip } from "@/components/shared/active-filters";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useRegions, useTeams } from "@/features/members/hooks";
import { MEMBER_CATEGORY_LABEL, MEMBERSHIP_TIERS, type BusinessRecord, type MemberRecord } from "@/features/members/search";
import { groupsAssignedTo } from "@/features/regions/rules";
import { useSession } from "@/hooks/use-session";
import { formatDate } from "@/lib/date";
import { downloadCsv } from "@/lib/download";
import { hasPermission } from "@/lib/permissions";
import { cn } from "@/lib/utils";

/** One region: who is in it, filterable by membership tier and registration date. */
export function RegionDetail({ id }: { id: string }) {
  const user = useSession();
  const group = useRegions().find((g) => g.id === id);
  const teams = useTeams();
  const counts = useRegionCounts();
  const [tier, setTier] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const manage = hasPermission(user, "regions.manage");
  const seeEmail = hasPermission(user, "users.manage");
  const all = useMemo(() => (group ? counts(group) : { members: [], businesses: [] }), [group, counts]);

  const back = <Link href="/admin/regions" className="mb-3 inline-flex items-center gap-1.5 text-sm font-medium text-olive-700 hover:underline"><ArrowLeft className="size-4" aria-hidden /> Regional groups</Link>;
  if (!group) return <>{back}<EmptyState title="Group not found" description="It may have been deleted." /></>;
  const mine = user ? groupsAssignedTo(user.id, [group], teams).length > 0 : false;
  if (!manage && !mine) return <>{back}<EmptyState title="Not your region" description="Only the employees assigned to this group (and managers) can open it." /></>;

  const inRange = (date: string) => (!from || date >= from) && (!to || date <= to);
  const members = all.members.filter((m) => (!tier || m.tiers.includes(tier)) && inRange(m.joined));
  const businesses = all.businesses.filter((b) => (!tier || b.tier === tier) && inRange(b.added));
  const chips: FilterChip[] = [
    ...(tier ? [{ key: "tier", label: `${tier} tier`, clear: () => setTier("") }] : []),
    ...(from ? [{ key: "from", label: `From ${formatDate(from)}`, clear: () => setFrom("") }] : []),
    ...(to ? [{ key: "to", label: `To ${formatDate(to)}`, clear: () => setTo("") }] : []),
  ];
  const clear = () => { setTier(""); setFrom(""); setTo(""); };
  const controls = (
    <>
      <NativeSelect aria-label="Filter by membership tier" value={tier} onChange={(e) => setTier(e.target.value)} className="w-40">
        <option value="">All tiers</option>
        {MEMBERSHIP_TIERS.map((t) => <option key={t} value={t}>{t}</option>)}
      </NativeSelect>
      <label className="flex items-center gap-1.5 text-xs text-muted-foreground">From <Input type="date" value={from} max={to || undefined} onChange={(e) => setFrom(e.target.value)} className="w-40" /></label>
      <label className="flex items-center gap-1.5 text-xs text-muted-foreground">To <Input type="date" value={to} min={from || undefined} onChange={(e) => setTo(e.target.value)} className="w-40" /></label>
    </>
  );

  const memberColumns: Column<MemberRecord>[] = [
    { id: "name", header: "Member", sort: (m) => m.name, cell: (m) => <span className="block max-w-[14rem]"><span className="block truncate"><AdminMemberLink userId={m.id} name={m.name} /></span>{seeEmail && <span className="block truncate text-xs text-muted-foreground">{m.email}</span>}</span> },
    { id: "cat", header: "Category", hideBelow: "md", sort: (m) => m.category, cell: (m) => MEMBER_CATEGORY_LABEL[m.category] },
    { id: "tier", header: "Tier", sort: (m) => m.tiers[0], cell: (m) => m.tiers.join(" / ") },
    { id: "state", header: "State", sort: (m) => m.states.join(), cell: (m) => m.states.join(", ") },
    { id: "joined", header: "Registered", hideBelow: "sm", sort: (m) => m.joined, cell: (m) => <span className="whitespace-nowrap">{formatDate(m.joined)}</span> },
  ];
  const businessColumns: Column<BusinessRecord>[] = [
    { id: "name", header: "Business", sort: (b) => b.name, cell: (b) => <span className="block max-w-[14rem]"><span className="block truncate"><AdminBusinessLink businessId={b.id} name={b.name} /></span><span className="block truncate text-xs text-muted-foreground">{b.city}, {b.state}</span></span> },
    { id: "tier", header: "Tier", sort: (b) => b.tier, cell: (b) => b.tier },
    { id: "added", header: "Added", hideBelow: "sm", sort: (b) => b.added, cell: (b) => <span className="whitespace-nowrap">{formatDate(b.added)}</span> },
    { id: "status", header: "Status", hideBelow: "md", sort: (b) => b.status, cell: (b) => <StatusBadge status={b.status as "active" | "pending" | "draft"} /> },
  ];

  function exportRegion() {
    downloadCsv(`${group!.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.csv`, [
      ["type", "name", "email", "state", "tier", "registered"],
      ...members.map((m) => ["member", m.name, seeEmail ? m.email : "", m.states.join(" "), m.tiers.join(" / "), m.joined]),
      ...businesses.map((b) => ["business", b.name, b.email, b.state, b.tier, b.added]),
    ]);
  }

  return (
    <>
      {back}
      <PageHeader
        title={group.name}
        description={group.description || `${group.states.length} states`}
        actions={
          <>
            <Button variant="outline" onClick={exportRegion} disabled={members.length + businesses.length === 0}><Download /> Export CSV</Button>
            {hasPermission(user, "businesses.manage") && <Link href={`/admin/businesses?region=${group.id}`} className={cn(buttonVariants({ variant: "outline" }))}>Open in Business Management</Link>}
          </>
        }
      />
      <section aria-label="Region summary" className="mb-4 grid gap-3 sm:grid-cols-3">
        <StatCard label="Members" value={members.length} hint={`${members.filter((m) => !m.tiers.every((t) => t === "Free")).length} on a paid plan`} />
        <StatCard label="Businesses" value={businesses.length} />
        <StatCard label="States" value={group.states.length} hint={group.tiers.length ? `${group.tiers.join(", ")} tier only` : "All tiers"} />
      </section>
      <Panel title="Coverage" className="mb-4">
        <StateChips states={group.states} max={60} />
        <p className="mt-3 text-sm"><span className="text-xs text-muted-foreground">Responsible: </span><RegionAssignees group={group} /></p>
      </Panel>
      <Tabs defaultValue="members">
        <TabsList className="mb-3 grid !h-10 w-full max-w-xs grid-cols-2 bg-sand-100 p-1">
          <TabsTrigger value="members" className="h-8 w-full data-active:bg-white data-active:shadow-sm">Members</TabsTrigger>
          <TabsTrigger value="businesses" className="h-8 w-full data-active:bg-white data-active:shadow-sm">Businesses</TabsTrigger>
        </TabsList>
        <TabsContent value="members">
          <DataTable rows={members} columns={memberColumns} rowKey={(m) => m.id} label="Region members" search={{ placeholder: "Search members", text: (m) => `${m.name} ${m.email}` }} filters={controls} activeFilters={chips} noMatches={{ onClear: clear }} empty={{ title: "No members in this region yet" }} />
        </TabsContent>
        <TabsContent value="businesses">
          <DataTable rows={businesses} columns={businessColumns} rowKey={(b) => b.id} label="Region businesses" search={{ placeholder: "Search businesses", text: (b) => `${b.name} ${b.city}` }} filters={controls} activeFilters={chips} noMatches={{ onClear: clear }} empty={{ title: "No businesses in this region yet" }} />
        </TabsContent>
      </Tabs>
    </>
  );
}
