"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Ban, Cake, CheckCircle2, Download, MapPinned, MoreHorizontal, Trash2, UserRound } from "lucide-react";
import { toast } from "sonner";
import { AdminMemberLink } from "./entity-links";
import { MemberFilterPanel } from "./member-filters";
import { PageHeader } from "./page-header";
import { StatusBadge } from "./status-badge";
import { MemberIdentityBadges } from "@/components/account/member-identity";
import { MemberBadgeRow } from "@/components/badges/business-badge";
import { ConfirmDialog } from "@/components/dashboard/confirm-dialog";
import { DataTable, type Column } from "@/components/dashboard/data-table";
import { Button, buttonVariants } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { useBadges } from "@/features/badges/hooks";
import { appliesToMember } from "@/features/badges/rules";
import { daysUntilBirthday } from "@/features/members/birthday";
import { useMemberRecords, useRegions } from "@/features/members/hooks";
import { EMPTY_MEMBER_FILTERS, MEMBER_CATEGORY_LABEL, filterMembers, type MemberFilters, type MemberRecord } from "@/features/members/search";
import { useSession } from "@/hooks/use-session";
import { useStore } from "@/hooks/use-store";
import { formatDate, todayISO } from "@/lib/date";
import { downloadCsv } from "@/lib/download";
import { hasPermission, isAdmin } from "@/lib/permissions";
import { userService, userStore } from "@/services/user-service";
import { cn } from "@/lib/utils";

const statesLabel = (states: string[]) => (states.length ? states.join(", ") : "—");

export function birthdayNote(dob: string, today: string) {
  const days = daysUntilBirthday(dob, today);
  return days === null ? "" : days === 0 ? "Birthday today" : days <= 30 ? `In ${days} day${days === 1 ? "" : "s"}` : "";
}

/** Admin → User Management: registered members (role "user") with combined search filters and saved searches. */
export function UsersTable() {
  const users = useStore(userStore);
  const session = useSession();
  const canDelete = isAdmin(session); // staff with "Manage members" can suspend/reactivate but not delete
  const canViewDob = hasPermission(session, "members.view_dob");
  const records = useMemberRecords();
  const groups = useRegions();
  const badges = useBadges().filter(appliesToMember);
  const params = useSearchParams();
  // Other admin screens deep-link here, e.g. /admin/users?region=…
  const [filters, setFilters] = useState<MemberFilters>(() => ({
    ...EMPTY_MEMBER_FILTERS,
    regionId: params.get("region") ?? "",
    badges: params.get("badge") ? [params.get("badge")!] : [],
  }));
  const [toDelete, setToDelete] = useState<string | null>(null);
  const today = todayISO();

  const change = (patch: Partial<MemberFilters>) => setFilters((f) => ({ ...f, ...patch }));
  const rows = useMemo(() => filterMembers(records, filters, { today, groups, canViewDob }), [records, filters, today, groups, canViewDob]);
  const userOf = (id: string) => users.find((u) => u.id === id);
  const doomed = toDelete ? userOf(toDelete) : undefined;

  const counts = {
    total: records.length,
    veteran: records.filter((u) => u.category === "veteran").length,
    civilian: records.filter((u) => u.category === "civilian").length,
    owners: records.filter((u) => u.category === "business_owner").length,
    suspended: records.filter((u) => u.status === "suspended").length,
  };

  async function toggleStatus(r: MemberRecord) {
    const next = r.status === "active" ? "suspended" : "active";
    try {
      await userService.setStatus(r.id, next);
      toast.success(next === "suspended" ? `${r.name} was suspended` : `${r.name} was reactivated`);
    } catch (e) {
      toast.error("Couldn't update the user", { description: e instanceof Error ? e.message : undefined });
    }
  }

  function exportCsv() {
    downloadCsv("members.csv", [
      ["name", "email", "category", "tiers", "states", "registered", "status", ...(canViewDob ? ["date_of_birth", "birthday_messages"] : [])],
      ...rows.map((r) => [r.name, r.email, MEMBER_CATEGORY_LABEL[r.category], r.tiers.join(" / "), r.states.join(" "), r.joined, r.status, ...(canViewDob ? [r.dob ?? "", r.birthdayOptIn ? "opted in" : "no"] : [])]),
    ]);
    toast.success(`Exported ${rows.length} member${rows.length === 1 ? "" : "s"}`);
  }

  const columns: Column<MemberRecord>[] = [
    {
      id: "user", header: "User", sort: (r) => r.name,
      cell: (r) => (
        <span className="block sm:max-w-xs">
          <span className="block truncate"><AdminMemberLink userId={r.id} name={r.name} /></span>
          <span className="block truncate text-xs text-muted-foreground">{r.email}</span>
          <span className="mt-0.5 hidden text-xs text-muted-foreground @xl:block @min-[44rem]:hidden">{MEMBER_CATEGORY_LABEL[r.category]} · {r.tiers.join(" / ")} · {statesLabel(r.states)}</span>
          <MemberBadgeRow memberId={r.id} className="mt-1" />
        </span>
      ),
    },
    {
      id: "category", header: "Category", hideBelow: "md", sort: (r) => r.category,
      cell: (r) => {
        const u = userOf(r.id);
        return (
          <span className="block">
            {MEMBER_CATEGORY_LABEL[r.category]}
            {u?.branch && <span className="block text-xs text-muted-foreground">{u.branch}</span>}
            {u && <MemberIdentityBadges user={u} className="mt-1" />}
          </span>
        );
      },
    },
    { id: "tier", header: "Tier", hideBelow: "md", sort: (r) => r.tiers[0], cell: (r) => r.tiers.join(" / ") },
    { id: "state", header: "State", hideBelow: "lg", sort: (r) => statesLabel(r.states), cell: (r) => statesLabel(r.states) },
    ...(canViewDob
      ? [{
          id: "dob", header: "Date of birth", hideBelow: "lg" as const, sort: (r: MemberRecord) => r.dob ?? "",
          cell: (r: MemberRecord) =>
            r.dob ? (
              <span className="block whitespace-nowrap">
                {formatDate(r.dob)}
                {(birthdayNote(r.dob, today) || r.birthdayOptIn) && (
                  <span className="flex items-center gap-1 text-xs text-muted-foreground"><Cake className="size-3" aria-hidden /> {[birthdayNote(r.dob, today), r.birthdayOptIn ? "opted in" : ""].filter(Boolean).join(" · ")}</span>
                )}
              </span>
            ) : <span className="text-muted-foreground">—</span>,
        }]
      : []),
    { id: "joined", header: "Registered", hideBelow: "sm", sort: (r) => r.joined, cell: (r) => <span className="whitespace-nowrap text-muted-foreground">{formatDate(r.joined)}</span> },
    { id: "status", header: "Status", sort: (r) => r.status, cell: (r) => <StatusBadge status={r.status as "active" | "suspended"} /> },
    {
      id: "act", header: "Actions", srOnlyHeader: true,
      cell: (r) => (
        <DropdownMenu>
          <DropdownMenuTrigger render={<Button variant="ghost" size="icon-sm" aria-label={`Actions for ${r.name}`} />}><MoreHorizontal /></DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-48">
            <DropdownMenuItem render={<Link href={`/admin/users/${r.id}`} />}><UserRound /> Open member</DropdownMenuItem>
            <DropdownMenuItem onClick={() => toggleStatus(r)}>
              {r.status === "active" ? <Ban /> : <CheckCircle2 />}
              {r.status === "active" ? "Suspend" : "Reactivate"}
            </DropdownMenuItem>
            {canDelete && (
              <>
                <DropdownMenuSeparator />
                <DropdownMenuItem variant="destructive" onClick={() => setToDelete(r.id)}><Trash2 /> Delete</DropdownMenuItem>
              </>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      ),
    },
  ];

  return (
    <>
      <PageHeader
        title="Users"
        description={canDelete ? "Registered community members. Combine filters to find exactly who you need." : "Registered community members. You can suspend or reactivate accounts; only administrators can delete them."}
        actions={
          <>
            <Link href="/admin/regions" className={cn(buttonVariants({ variant: "outline" }))}><MapPinned /> Regional groups</Link>
            <Button variant="outline" onClick={exportCsv} disabled={rows.length === 0}><Download /> Export CSV</Button>
          </>
        }
      />

      <dl className="mb-6 grid grid-cols-3 gap-2 sm:gap-3 lg:grid-cols-5">
        {[
          ["Registered users", counts.total],
          ["Veteran / Military", counts.veteran],
          ["Civilian", counts.civilian],
          ["Business owners", counts.owners],
          ["Suspended", counts.suspended],
        ].map(([label, value]) => (
          <div key={label} className="min-w-0 rounded-lg border bg-card p-2.5 shadow-card sm:p-4">
            <dt className="text-xs font-medium text-muted-foreground">{label}</dt>
            <dd className="mt-1 font-heading text-2xl sm:text-3xl font-semibold tabular-nums text-olive-950">{value}</dd>
          </div>
        ))}
      </dl>

      <MemberFilterPanel filters={filters} onChange={change} onReplace={setFilters} groups={groups} badges={badges} canViewDob={canViewDob} />

      <p className="mb-3 text-sm text-muted-foreground" aria-live="polite" data-testid="member-count">
        <span className="font-semibold text-foreground">{rows.length}</span> of {records.length} members match
      </p>

      <DataTable
        rows={rows}
        columns={columns}
        rowKey={(r) => r.id}
        label="Members"
        pageSize={10}
        defaultSort={{ id: "joined", dir: "desc" }}
        empty={{
          title: "No members match",
          description: records.length ? "Remove a filter to widen the search." : "Nobody has registered yet.",
          actionLabel: records.length ? "Clear all filters" : undefined,
          onAction: () => setFilters(EMPTY_MEMBER_FILTERS),
        }}
      />

      <ConfirmDialog
        open={!!toDelete}
        onOpenChange={(o) => !o && setToDelete(null)}
        destructive
        title="Delete this user?"
        description={<><strong>{doomed?.name}</strong> ({doomed?.email}) will be removed. In this demo you can restore them with “Reset demo data”.</>}
        confirmLabel="Delete user"
        busyLabel="Deleting…"
        successMessage="User deleted"
        onConfirm={async () => { if (toDelete) await userService.removeUser(toDelete); }}
      />
    </>
  );
}
