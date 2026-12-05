"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Controller, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2, Pencil, Plus, ShieldOff, Trash2, UploadCloud } from "lucide-react";
import { toast } from "sonner";
import { BADGE_ICON_KEYS, BADGE_TONE_KEYS, BadgePill } from "./business-badge";
import { PageHeader } from "@/components/admin/page-header";
import { DataTable, type Column } from "@/components/dashboard/data-table";
import { StatusPill } from "@/components/dashboard/status-pill";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { FormField, describedBy } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { ConfirmDialog } from "@/components/dashboard/confirm-dialog";
import type { FilterChip } from "@/components/shared/active-filters";
import { useBadgeAssignments, useBadges } from "@/features/badges/hooks";
import { appliesToBusiness, appliesToMember, canViewBadge } from "@/features/badges/rules";
import { useBusinesses } from "@/hooks/use-businesses";
import { useSession } from "@/hooks/use-session";
import { useStore } from "@/hooks/use-store";
import { AuditLogPanel } from "@/components/admin/audit-log";
import { AdminBusinessLink, AdminMemberLink } from "@/components/admin/entity-links";
import { formatDate, localTodayISO } from "@/lib/date";
import { fileToResizedDataUrl } from "@/lib/image";
import { STAFF_PERMISSIONS, hasPermission, isAdmin } from "@/lib/permissions";
import { assignBadgeSchema, badgeSchema, revokeSchema, type AssignBadgeValues, type BadgeFormValues } from "@/schemas/badge";
import { badgeService } from "@/services/badge-service";
import { userService, userStore } from "@/services/user-service";
import type { BadgeAssignment, BadgeVisibility, BusinessBadge, Permission } from "@/types";
import { cn } from "@/lib/utils";

const VISIBILITY: { value: BadgeVisibility; label: string; help: string }[] = [
  { value: "public", label: "Public", help: "Visible to everyone. Shows on profiles and listings and works as a public search filter." },
  { value: "staff", label: "Staff Only", help: "Administrators and employees given access. Hidden from the public and members; usable in internal search." },
  { value: "admin", label: "Admin Only", help: "Administrators only, unless an employee is explicitly granted access." },
];
const visibilityLabel = (v: BadgeVisibility) => VISIBILITY.find((x) => x.value === v)!.label;
const APPLIES_LABEL = { business: "Businesses", member: "Members", both: "Businesses & members" } as const;

/**
 * Admin & Staff → Badges. One system for business and member accounts. Assigning needs "Manage badges";
 * creating and editing badge types needs "Create & edit badge types"; internal badges need their view permission.
 */
export function BadgesAdmin() {
  const user = useSession();
  const admin = isAdmin(user);
  const canAssign = hasPermission(user, "badges.manage");
  const canTypes = hasPermission(user, "badge_types.manage");
  const tabs = [
    ...(canAssign ? [{ id: "assignments", label: "Assignments" }] : []),
    { id: "types", label: "Badge types" },
    ...(admin ? [{ id: "access", label: "Access" }] : []),
    { id: "history", label: "History" },
  ];
  return (
    <>
      <PageHeader
        title={admin ? "Badges" : "Badge management"}
        description="Public, Staff Only and Admin Only badges for businesses and members. Verification badges are assigned after review; the only automatic one is marked “auto-award to paid plans”."
      />
      <Tabs defaultValue={tabs[0].id}>
        <TabsList className="mb-4 flex !h-auto w-full max-w-lg flex-wrap bg-sand-100 p-1">
          {tabs.map((t) => <TabsTrigger key={t.id} value={t.id} className="h-8 min-w-24 flex-1 px-3 data-active:bg-white data-active:shadow-sm">{t.label}</TabsTrigger>)}
        </TabsList>
        {canAssign && <TabsContent value="assignments"><Assignments /></TabsContent>}
        <TabsContent value="types"><BadgeTypes canEdit={canTypes} /></TabsContent>
        {admin && <TabsContent value="access"><BadgeAccess /></TabsContent>}
        <TabsContent value="history"><AuditLogPanel areas={["badges"]} limit={25} /></TabsContent>
      </Tabs>
    </>
  );
}

function Assignments() {
  const user = useSession();
  const assignments = useBadgeAssignments();
  const badges = useBadges();
  const users = useStore(userStore);
  const { businesses, loading } = useBusinesses();
  const [assigning, setAssigning] = useState(false);
  const [revoking, setRevoking] = useState<BadgeAssignment | null>(null);
  const params = useSearchParams();
  const [filter, setFilter] = useState(() => params.get("badge") ?? "");
  const [type, setType] = useState("");
  const [visibility, setVisibility] = useState("");

  const nameOf = (a: BadgeAssignment) => (a.businessId ? businesses.find((b) => b.id === a.businessId)?.name : users.find((u) => u.id === a.memberId)?.name) ?? a.businessId ?? a.memberId ?? "";
  const badgeOf = (id: string) => badges.find((b) => b.id === id);
  const rows = useMemo(
    () => assignments.filter((a) =>
      (!filter || a.badgeId === filter) &&
      (!type || (type === "business" ? !!a.businessId : !!a.memberId)) &&
      (!visibility || badges.find((b) => b.id === a.badgeId)?.visibility === visibility)),
    [assignments, badges, filter, type, visibility],
  );
  const chips: FilterChip[] = [
    ...(filter ? [{ key: "badge", label: badgeOf(filter)?.name ?? filter, clear: () => setFilter("") }] : []),
    ...(type ? [{ key: "type", label: type === "business" ? "Businesses" : "Members", clear: () => setType("") }] : []),
    ...(visibility ? [{ key: "vis", label: visibilityLabel(visibility as BadgeVisibility), clear: () => setVisibility("") }] : []),
  ];

  const columns: Column<BadgeAssignment>[] = [
    { id: "subject", header: "Account", sort: nameOf, cell: (a) => <span className="block max-w-[14rem]"><span className="block truncate">{a.businessId ? <AdminBusinessLink businessId={a.businessId} /> : <AdminMemberLink userId={a.memberId!} />}</span><span className="block text-xs text-muted-foreground">{a.businessId ? "Business" : "Member"}</span></span> },
    { id: "badge", header: "Badge", sort: (a) => badgeOf(a.badgeId)?.name ?? "", cell: (a) => { const b = badgeOf(a.badgeId); return b ? <BadgePill badge={b} /> : a.badgeId; } },
    { id: "verified", header: "Verified", hideBelow: "lg", sort: (a) => a.verifiedOn, cell: (a) => { const by = users.find((u) => u.name === a.verifiedBy); return <span className="whitespace-nowrap text-muted-foreground">{formatDate(a.verifiedOn)} · {by ? <AdminMemberLink userId={by.id} name={by.name} className="font-medium" /> : a.verifiedBy}</span>; } },
    { id: "status", header: "Status", hideBelow: "sm", sort: (a) => (a.status === "active" ? (a.hidden ? "off" : "active") : "revoked"), cell: (a) => (a.status !== "active" ? <span title={a.revokedReason}><StatusPill tone="bad">Removed</StatusPill></span> : a.hidden ? <StatusPill tone="neutral">Off</StatusPill> : <StatusPill tone="good">On</StatusPill>) },
    {
      id: "act", header: "Actions", srOnlyHeader: true,
      cell: (a) => a.status === "active" && (
        <span className="flex items-center justify-end gap-2">
          <Switch
            checked={!a.hidden}
            aria-label={`${badgeOf(a.badgeId)?.name ?? "Badge"} on ${nameOf(a)} shown`}
            onCheckedChange={async (v) => {
              if (!user) return;
              try { await badgeService.setAssignmentVisible(a.id, v, user); toast.success(v ? "Badge turned on" : "Badge turned off"); } catch (e) { toast.error("Couldn't update", { description: e instanceof Error ? e.message : undefined }); }
            }}
          />
          <Button variant="ghost" size="sm" onClick={() => setRevoking(a)} aria-label={`Remove ${badgeOf(a.badgeId)?.name ?? "badge"} from ${nameOf(a)}`}><ShieldOff /> <span className="max-sm:sr-only">Remove</span></Button>
        </span>
      ),
    },
  ];

  return (
    <>
      <DataTable
        rows={rows}
        columns={columns}
        rowKey={(a) => a.id}
        label="Badge assignments"
        loading={loading}
        defaultSort={{ id: "verified", dir: "desc" }}
        search={{ placeholder: "Search by account or badge", text: (a) => `${nameOf(a)} ${badgeOf(a.badgeId)?.name ?? ""}` }}
        filters={
          <>
            <NativeSelect aria-label="Filter by badge" value={filter} onChange={(e) => setFilter(e.target.value)} className="w-52">
              <option value="">All badges</option>
              {badges.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
            </NativeSelect>
            <NativeSelect aria-label="Filter by account type" value={type} onChange={(e) => setType(e.target.value)} className="w-40">
              <option value="">All accounts</option><option value="business">Businesses</option><option value="member">Members</option>
            </NativeSelect>
            <NativeSelect aria-label="Filter by visibility" value={visibility} onChange={(e) => setVisibility(e.target.value)} className="w-40">
              <option value="">All visibility</option>
              {VISIBILITY.map((v) => <option key={v.value} value={v.value}>{v.label}</option>)}
            </NativeSelect>
          </>
        }
        actions={<Button onClick={() => setAssigning(true)}><Plus /> Assign badge</Button>}
        activeFilters={chips}
        noMatches={{ onClear: () => { setFilter(""); setType(""); setVisibility(""); } }}
        empty={{ title: "No badges assigned", description: "Assign a badge or approve a verification request.", actionLabel: "Assign badge", onAction: () => setAssigning(true) }}
      />
      <AssignDialog open={assigning} onOpenChange={setAssigning} />
      <RevokeDialog key={revoking?.id ?? "none"} assignment={revoking} onClose={() => setRevoking(null)} label={revoking ? `${badgeOf(revoking.badgeId)?.name} from ${nameOf(revoking)}` : ""} user={user} />
    </>
  );
}

export function AssignDialog({ open, onOpenChange, memberId }: { open: boolean; onOpenChange: (o: boolean) => void; memberId?: string }) {
  const user = useSession();
  const badges = useBadges().filter((b) => b.active);
  const { businesses } = useBusinesses();
  const members = useStore(userStore).filter((u) => u.role === "user");
  const blank = (): AssignBadgeValues => ({ subjectType: memberId ? "member" : "business", subjectId: memberId ?? "", badgeId: "", verifiedOn: localTodayISO() });
  const {
    register, control, handleSubmit, reset, setValue,
    formState: { errors, isSubmitting },
  } = useForm<AssignBadgeValues>({ resolver: zodResolver(assignBadgeSchema), defaultValues: blank() });
  useEffect(() => { if (open) reset(blank()); }, [open, reset]); // eslint-disable-line react-hooks/exhaustive-deps
  const type = useWatch({ control, name: "subjectType" });
  const options = type === "business"
    ? [...businesses].sort((a, b) => a.name.localeCompare(b.name)).map((b) => ({ id: b.id, label: b.name }))
    : [...members].sort((a, b) => a.name.localeCompare(b.name)).map((u) => ({ id: u.id, label: `${u.name} · ${u.email}` }));

  async function onSubmit(v: AssignBadgeValues) {
    if (!user) return;
    try {
      await badgeService.assign(v.subjectType === "business" ? { businessId: v.subjectId } : { memberId: v.subjectId }, v.badgeId, v.verifiedOn, user);
      toast.success("Badge assigned");
      onOpenChange(false);
    } catch (e) {
      toast.error("Couldn't assign the badge", { description: e instanceof Error ? e.message : undefined });
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-md">
        <DialogHeader><DialogTitle>Assign a badge</DialogTitle><DialogDescription>Only assign verification badges after you&apos;ve checked the account.</DialogDescription></DialogHeader>
        <form id="assign-form" onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
          {!memberId && (
            <FormField label="Account type" htmlFor="as-type">
              <NativeSelect id="as-type" {...register("subjectType", { onChange: () => { setValue("subjectId", ""); setValue("badgeId", ""); } })}>
                <option value="business">Business</option><option value="member">Individual member</option>
              </NativeSelect>
            </FormField>
          )}
          {!memberId && (
            <FormField label={type === "business" ? "Business" : "Member"} htmlFor="as-subject" error={errors.subjectId?.message} required>
              <NativeSelect id="as-subject" aria-invalid={!!errors.subjectId} {...register("subjectId")}>
                <option value="">Select…</option>
                {options.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
              </NativeSelect>
            </FormField>
          )}
          <FormField label="Badge" htmlFor="as-badge" error={errors.badgeId?.message} required>
            <NativeSelect id="as-badge" aria-invalid={!!errors.badgeId} {...register("badgeId")}>
              <option value="">Select a badge…</option>
              {badges.filter(type === "business" ? appliesToBusiness : appliesToMember).map((b) => <option key={b.id} value={b.id}>{b.name}{b.visibility === "public" ? "" : ` (${visibilityLabel(b.visibility)})`}</option>)}
            </NativeSelect>
          </FormField>
          <FormField label="Verification date" htmlFor="as-date" error={errors.verifiedOn?.message} required>
            <Input id="as-date" type="date" max={localTodayISO()} {...register("verifiedOn")} />
          </FormField>
        </form>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button type="submit" form="assign-form" disabled={isSubmitting}>{isSubmitting ? <><Loader2 className="animate-spin" /> Assigning…</> : "Assign badge"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function RevokeDialog({ assignment, onClose, label, user }: { assignment: BadgeAssignment | null; onClose: () => void; label: string; user: ReturnType<typeof useSession> }) {
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | undefined>();
  const [open, setOpen] = useState(false);

  return (
    <>
      <Dialog open={!!assignment && !open} onOpenChange={(o) => !o && onClose()}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader><DialogTitle>Revoke badge</DialogTitle><DialogDescription>Removing {label}. It disappears wherever it is shown right away.</DialogDescription></DialogHeader>
          <FormField label="Reason" htmlFor="rv-reason" error={error} required hint="Kept with the assignment history.">
            <Textarea id="rv-reason" rows={3} value={reason} onChange={(e) => { setReason(e.target.value); setError(undefined); }} />
          </FormField>
          <DialogFooter>
            <Button variant="outline" onClick={onClose}>Cancel</Button>
            <Button variant="destructive" onClick={() => { const r = revokeSchema.safeParse({ reason }); if (!r.success) return setError(r.error.issues[0].message); setOpen(true); }}>Continue</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <ConfirmDialog
        open={open}
        onOpenChange={(o) => { setOpen(o); if (!o) onClose(); }}
        destructive
        title="Revoke this badge?"
        description={<>This removes <strong>{label}</strong>. It can be assigned or requested again.</>}
        confirmLabel="Revoke badge"
        busyLabel="Revoking…"
        successMessage="Badge revoked"
        onConfirm={async () => { if (assignment && user) await badgeService.revoke(assignment.id, reason, user); }}
      />
    </>
  );
}

function BadgeTypes({ canEdit }: { canEdit: boolean }) {
  const user = useSession();
  const badges = useBadges();
  const [editing, setEditing] = useState<BusinessBadge | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [deactivate, setDeactivate] = useState<BusinessBadge | null>(null);
  const [removing, setRemoving] = useState<BusinessBadge | null>(null);
  const assignments = useBadgeAssignments();
  const holders = (id: string) => assignments.filter((a) => a.badgeId === id && a.status === "active").length;

  async function setActive(b: BusinessBadge, active: boolean) {
    if (!user) return;
    try {
      await badgeService.update(b.id, { active }, user);
      toast.success(active ? `${b.name} is active` : `${b.name} was deactivated`);
    } catch (e) {
      toast.error("Couldn't update the badge", { description: e instanceof Error ? e.message : undefined });
    }
  }

  const columns: Column<BusinessBadge>[] = [
    { id: "badge", header: "Badge", sort: (b) => b.sortOrder, cell: (b) => <span className="block max-w-[14rem]"><Link href={`/admin/badges/${b.id}`} className="inline-flex max-w-full"><BadgePill badge={b} size="md" /></Link><span className="mt-1 hidden text-xs text-muted-foreground @xl:block @min-[44rem]:hidden">{visibilityLabel(b.visibility)} · {APPLIES_LABEL[b.appliesTo]}</span></span> },
    { id: "vis", header: "Visibility", hideBelow: "md", sort: (b) => b.visibility, cell: (b) => <StatusPill tone={b.visibility === "public" ? "good" : b.visibility === "staff" ? "info" : "warn"}>{visibilityLabel(b.visibility)}</StatusPill> },
    { id: "applies", header: "Applies to", hideBelow: "md", sort: (b) => b.appliesTo, cell: (b) => <span className="text-sm">{APPLIES_LABEL[b.appliesTo]}</span> },
    { id: "desc", header: "Meaning", hideBelow: "lg", cell: (b) => <span className="block max-w-xs break-words text-sm leading-relaxed text-muted-foreground">{b.description}</span> },
    { id: "held", header: "Holders", hideBelow: "sm", sort: (b) => holders(b.id), cell: (b) => <Link href={`/admin/badges/${b.id}`} className="tabular-nums text-olive-700 hover:underline" aria-label={`${holders(b.id)} holders of ${b.name}`}>{holders(b.id)}</Link> },
    {
      id: "active", header: "Active", sort: (b) => Number(b.active),
      cell: (b) => canEdit ? <Switch checked={b.active} onCheckedChange={(v) => (v ? setActive(b, true) : setDeactivate(b))} aria-label={`${b.name} active`} /> : <StatusPill tone={b.active ? "good" : "neutral"}>{b.active ? "Active" : "Inactive"}</StatusPill>,
    },
    { id: "edit", header: "Edit", srOnlyHeader: true, cell: (b) => canEdit && (
      <span className="flex justify-end gap-1">
        <Button variant="ghost" size="icon-sm" aria-label={`Edit ${b.name}`} onClick={() => { setEditing(b); setFormOpen(true); }}><Pencil /></Button>
        <Button variant="ghost" size="icon-sm" aria-label={`Delete ${b.name}`} onClick={() => setRemoving(b)}><Trash2 /></Button>
      </span>
    ) },
  ];

  return (
    <>
      {!canEdit && <p className="mb-3 text-sm text-muted-foreground">Creating and editing badge types needs the “Create &amp; edit badge types” permission — an administrator can grant it.</p>}
      <DataTable
        rows={badges}
        columns={columns}
        rowKey={(b) => b.id}
        label="Badge types"
        pageSize={12}
        defaultSort={{ id: "badge", dir: "asc" }}
        search={{ placeholder: "Search badge types", text: (b) => `${b.name} ${b.description} ${visibilityLabel(b.visibility)}` }}
        actions={canEdit ? <Button onClick={() => { setEditing(null); setFormOpen(true); }}><Plus /> Create badge</Button> : undefined}
        empty={{ title: "No badge types", description: "Create the first badge type." }}
      />
      <BadgeFormSheet open={formOpen} onOpenChange={setFormOpen} badge={editing} />
      <ConfirmDialog
        open={!!deactivate}
        onOpenChange={(o) => !o && setDeactivate(null)}
        destructive
        title="Deactivate this badge?"
        description={<><strong>{deactivate?.name}</strong> will be hidden everywhere and can&apos;t be assigned or requested. Existing assignments are kept and reappear if you reactivate it.</>}
        confirmLabel="Deactivate"
        busyLabel="Deactivating…"
        onConfirm={async () => { if (deactivate) await setActive(deactivate, false); }}
      />
      <ConfirmDialog
        open={!!removing}
        onOpenChange={(o) => !o && setRemoving(null)}
        destructive
        title={`Delete “${removing?.name ?? ""}”?`}
        description={<>This permanently removes the badge type{removing && holders(removing.id) > 0 ? <> and takes it away from <strong>{holders(removing.id)}</strong> account(s)</> : null}. To hide it temporarily, deactivate it instead.</>}
        confirmLabel="Delete badge"
        busyLabel="Deleting…"
        successMessage="Badge deleted"
        onConfirm={async () => { if (removing && user) await badgeService.remove(removing.id, user); }}
      />
    </>
  );
}

/** Upload a small square icon; the built-in symbol is used when none is uploaded. */
function IconUpload({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const ref = useRef<HTMLInputElement>(null);
  async function pick(file?: File) {
    if (!file) return;
    if (!/^image\/(png|jpeg|webp)$/.test(file.type)) return void toast.error("Upload a PNG, JPG or WebP icon.");
    if (file.size > 2 * 1024 * 1024) return void toast.error("Icons must be 2 MB or smaller.");
    try {
      onChange(await fileToResizedDataUrl(file, 96, 0.9, "image/png"));
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Upload failed");
    }
  }
  return (
    <div>
      <p className="mb-1.5 text-sm font-medium text-olive-950">Custom icon <span className="font-normal text-muted-foreground">(optional)</span></p>
      <div className="flex flex-wrap items-center gap-3">
        {value && <Image src={value} alt="Uploaded badge icon" width={40} height={40} unoptimized className="size-10 rounded-full border bg-white object-cover" />}
        <Button type="button" variant="outline" size="sm" onClick={() => ref.current?.click()}><UploadCloud /> {value ? "Replace icon" : "Upload icon"}</Button>
        {value && <Button type="button" variant="ghost" size="sm" onClick={() => onChange("")}><Trash2 /> Remove</Button>}
        <input ref={ref} type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" aria-label="Badge icon file" onChange={(e) => { void pick(e.target.files?.[0]); e.target.value = ""; }} />
      </div>
      <p className="mt-1 text-xs text-muted-foreground">A square image works best. Replaces the built-in symbol.</p>
    </div>
  );
}

function BadgeFormSheet({ open, onOpenChange, badge }: { open: boolean; onOpenChange: (o: boolean) => void; badge: BusinessBadge | null }) {
  const user = useSession();
  const editing = !!badge;
  const blank: BadgeFormValues = { name: "", description: "", criteria: "", icon: "award", tone: "olive", requiresDocuments: false, active: true, autoForPaidPlans: false, visibility: "public", appliesTo: "business", iconImage: "" };
  const {
    register, control, handleSubmit, reset, setValue,
    formState: { errors, isSubmitting },
  } = useForm<BadgeFormValues>({ resolver: zodResolver(badgeSchema), defaultValues: blank });
  useEffect(() => {
    if (open) reset(badge ? { name: badge.name, description: badge.description, criteria: badge.criteria, icon: badge.icon, tone: badge.tone, requiresDocuments: badge.requiresDocuments, active: badge.active, autoForPaidPlans: !!badge.autoForPaidPlans, visibility: badge.visibility, appliesTo: badge.appliesTo, iconImage: badge.iconImage ?? "" } : blank);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, badge, reset]);
  const w = useWatch({ control }) as BadgeFormValues;
  const autoAllowed = w.visibility === "public" && w.appliesTo !== "member";

  async function onSubmit(v: BadgeFormValues) {
    if (!user) return;
    try {
      const input = { ...v, iconImage: v.iconImage || undefined };
      if (badge) await badgeService.update(badge.id, input, user);
      else await badgeService.create(input, user);
      toast.success(editing ? "Badge updated" : "Badge created");
      onOpenChange(false);
    } catch (e) {
      toast.error("Couldn't save the badge", { description: e instanceof Error ? e.message : undefined });
    }
  }

  const toggle = (name: "requiresDocuments" | "active" | "autoForPaidPlans", label: string, hint: string, disabled = false) => (
    <label className="flex items-center justify-between gap-3 rounded-md border bg-white p-3 text-sm">
      <span><span className="block font-medium">{label}</span><span className="text-xs text-muted-foreground">{hint}</span></span>
      <Switch checked={!!w[name] && !disabled} disabled={disabled} onCheckedChange={(v) => setValue(name, v)} />
    </label>
  );

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full gap-0 bg-sand-50 p-0 data-[side=right]:w-full data-[side=right]:sm:max-w-md">
        <SheetHeader className="border-b border-sand-200 p-5"><SheetTitle>{editing ? "Edit badge" : "Create badge"}</SheetTitle><SheetDescription>One badge type can be used for businesses, members or both.</SheetDescription></SheetHeader>
        <form id="badge-form" onSubmit={handleSubmit(onSubmit)} noValidate className="flex-1 space-y-5 overflow-y-auto p-5">
          <div className="rounded-md border bg-white p-3"><p className="mb-2 text-xs font-medium uppercase tracking-wider text-muted-foreground">Preview</p><BadgePill badge={{ name: w.name || "Badge name", icon: w.icon, tone: w.tone, iconImage: w.iconImage, visibility: w.visibility }} size="md" /></div>
          <FormField label="Name" htmlFor="bf-name" error={errors.name?.message} required><Input id="bf-name" aria-invalid={!!errors.name} aria-describedby={describedBy("bf-name", errors.name?.message)} {...register("name")} /></FormField>
          <fieldset>
            <legend className="mb-2 text-sm font-medium text-olive-950">Visibility</legend>
            <Controller control={control} name="visibility" render={({ field }) => (
              <div className="space-y-2">
                {VISIBILITY.map((o) => {
                  const allowed = !!user && canViewBadge({ visibility: o.value }, user);
                  return (
                    <label key={o.value} className={cn("flex cursor-pointer items-start gap-3 rounded-md border bg-white p-3 text-sm", field.value === o.value && "border-olive-600 ring-1 ring-olive-600", !allowed && "cursor-not-allowed opacity-60")}>
                      <input type="radio" name="bf-visibility" className="mt-1 accent-olive-700" checked={field.value === o.value} disabled={!allowed} onChange={() => field.onChange(o.value)} />
                      <span><span className="block font-medium">{o.label}</span><span className="text-xs text-muted-foreground">{allowed ? o.help : "You need access to these badges to create one."}</span></span>
                    </label>
                  );
                })}
              </div>
            )} />
          </fieldset>
          <FormField label="Can be assigned to" htmlFor="bf-applies"><NativeSelect id="bf-applies" {...register("appliesTo")}>{Object.entries(APPLIES_LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</NativeSelect></FormField>
          <FormField label="What it means" htmlFor="bf-desc" error={errors.description?.message} required><Textarea id="bf-desc" rows={3} {...register("description")} /></FormField>
          <FormField label="What staff should check" htmlFor="bf-crit" error={errors.criteria?.message} required><Textarea id="bf-crit" rows={3} {...register("criteria")} /></FormField>
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label="Built-in icon" htmlFor="bf-icon"><NativeSelect id="bf-icon" {...register("icon")}>{BADGE_ICON_KEYS.map((k) => <option key={k} value={k}>{k}</option>)}</NativeSelect></FormField>
            <FormField label="Colour" htmlFor="bf-tone"><NativeSelect id="bf-tone" {...register("tone")}>{BADGE_TONE_KEYS.map((k) => <option key={k} value={k} className="capitalize">{k}</option>)}</NativeSelect></FormField>
          </div>
          <IconUpload value={w.iconImage ?? ""} onChange={(v) => setValue("iconImage", v)} />
          {toggle("requiresDocuments", "Requires documents", "Owners must attach proof when requesting.")}
          {toggle("active", "Active — available for assignment", "Inactive badges are hidden and can't be assigned or requested.")}
          {toggle("autoForPaidPlans", "Auto-award to paid business plans", autoAllowed ? "Every business on an active paid plan shows this badge automatically." : "Only public business badges can be awarded automatically.", !autoAllowed)}
        </form>
        <SheetFooter className="flex-row justify-end gap-2 border-t border-sand-200 p-4">
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button type="submit" form="badge-form" disabled={isSubmitting}>{isSubmitting ? <><Loader2 className="animate-spin" /> Saving…</> : editing ? "Save changes" : "Create badge"}</Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}

const BADGE_PERMISSIONS: Permission[] = ["badges.manage", "badge_types.manage", "badges.view_internal", "badges.view_admin"];

/** Administrator: choose which employees may manage badges and see internal ones. */
function BadgeAccess() {
  const staff = useStore(userStore).filter((u) => u.role === "staff").sort((a, b) => a.name.localeCompare(b.name));
  const [busy, setBusy] = useState<string | null>(null);

  async function change(id: string, permission: Permission, on: boolean) {
    const u = staff.find((x) => x.id === id);
    if (!u) return;
    setBusy(id + permission);
    try {
      await userService.updateStaff(id, { permissions: on ? [...u.permissions, permission] : u.permissions.filter((p) => p !== permission) });
      toast.success(`${u.name}: access ${on ? "granted" : "removed"}`);
    } catch (e) {
      toast.error("Couldn't update access", { description: e instanceof Error ? e.message : undefined });
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="space-y-3">
      <p className="text-sm text-muted-foreground">Administrators always have full badge access. Grant employees exactly what they need.</p>
      <ul className="grid gap-3 lg:grid-cols-2">
        {staff.map((u) => (
          <li key={u.id} className="rounded-lg border bg-card p-4 shadow-card">
            <p><AdminMemberLink userId={u.id} name={u.name} /></p>
            <ul className="mt-2 divide-y divide-sand-200">
              {BADGE_PERMISSIONS.map((p) => (
                <li key={p} className="flex items-center justify-between gap-3 py-2 text-sm">
                  <span>{STAFF_PERMISSIONS.find((x) => x.id === p)?.label}</span>
                  <Switch checked={u.permissions.includes(p)} disabled={busy === u.id + p} onCheckedChange={(v) => change(u.id, p, v)} aria-label={`${u.name}: ${STAFF_PERMISSIONS.find((x) => x.id === p)?.label}`} />
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ul>
    </div>
  );
}
