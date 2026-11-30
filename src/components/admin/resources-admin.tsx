"use client";

import { useState } from "react";
import Link from "next/link";
import { ExternalLink, ImageIcon, Info, Loader2, Pencil, Plus, Trash2, Video } from "lucide-react";
import { toast } from "sonner";
import { AuditLogPanel } from "./audit-log";
import { AdminBusinessLink } from "./entity-links";
import { ImageUpload } from "./image-upload";
import { PageHeader } from "./page-header";
import { ResourceForm } from "./resource-form";
import { ConfirmDialog } from "@/components/dashboard/confirm-dialog";
import { DataTable, type Column } from "@/components/dashboard/data-table";
import { ResourceImage } from "@/components/resources/resource-media";
import type { FilterChip } from "@/components/shared/active-filters";
import { Button, buttonVariants } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { Sheet, SheetContent } from "@/components/ui/sheet";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { stateName } from "@/data/us-states";
import { useBadges } from "@/features/badges/hooks";
import { appliesToBusiness } from "@/features/badges/rules";
import { useResourceItems, useResourcePageSettings, useResources } from "@/features/resources/hooks";
import { useCategories } from "@/hooks/use-categories";
import { useSession } from "@/hooks/use-session";
import { resourcePageDefaults } from "@/lib/mock-data/resource-page";
import { resourceService } from "@/services/resource-service";
import type { CommunityResource, ResourcePageSettings } from "@/types";
import { cn } from "@/lib/utils";

/** Admin → Resources: the catalogue with its media, the page banner, and which directory listings appear. */
export function ResourcesAdmin() {
  return (
    <>
      <PageHeader title="Resources" description="Manage resource entries, their images and videos, the page banner, and which directory listings appear as nonprofits and food banks." actions={<Link href="/resources" className={cn(buttonVariants({ variant: "outline" }))}><ExternalLink /> View page</Link>} />
      <Tabs defaultValue="resources">
        <TabsList className="mb-4 flex !h-auto w-full max-w-xl flex-wrap bg-sand-100 p-1">
          {[["resources", "Resources"], ["banner", "Page banner"], ["directory", "Directory"], ["history", "History"]].map(([v, l]) => <TabsTrigger key={v} value={v} className="h-8 min-w-24 flex-1 data-active:bg-white data-active:shadow-sm">{l}</TabsTrigger>)}
        </TabsList>
        <TabsContent value="resources"><Catalogue /></TabsContent>
        <TabsContent value="banner"><BannerEditor /></TabsContent>
        <TabsContent value="directory"><DirectoryConnections /></TabsContent>
        <TabsContent value="history"><AuditLogPanel areas={["resources"]} limit={25} /></TabsContent>
      </Tabs>
    </>
  );
}

function Catalogue() {
  const user = useSession();
  const resources = useResources();
  const [scope, setScope] = useState("");
  const [editing, setEditing] = useState<CommunityResource | "new" | null>(null);
  const [deleting, setDeleting] = useState<CommunityResource | null>(null);
  const rows = resources.filter((r) => !scope || (r.scope ?? "federal") === scope);
  const chips: FilterChip[] = scope ? [{ key: "scope", label: scope === "state" ? "State resources" : "Federal & national", clear: () => setScope("") }] : [];

  const columns: Column<CommunityResource>[] = [
    { id: "title", header: "Resource", sort: (r) => r.title, cell: (r) => <span className="block max-w-[12rem] sm:max-w-xs"><button type="button" onClick={() => setEditing(r)} className="block max-w-full truncate text-left font-semibold text-olive-950 hover:underline">{r.title}</button><span className="block truncate text-xs text-muted-foreground">{r.provider}</span></span> },
    { id: "scope", header: "Section", hideBelow: "md", sort: (r) => r.scope ?? "federal", cell: (r) => <span className="block max-w-[12rem] truncate text-sm">{r.scope === "state" ? (r.states ?? []).map(stateName).join(", ") : "Federal & national"}</span> },
    { id: "topics", header: "Topics", hideBelow: "lg", cell: (r) => <span className="block max-w-[14rem] truncate text-sm capitalize text-muted-foreground">{r.tags.join(", ")}</span> },
    { id: "media", header: "Media", hideBelow: "sm", sort: (r) => (r.image ? 1 : 0) + (r.gallery?.length ?? 0) + (r.videos?.length ?? 0), cell: (r) => <span className="flex items-center gap-2 text-xs text-muted-foreground"><span className="flex items-center gap-1"><ImageIcon className="size-3.5" aria-hidden /><span className="sr-only">Images: </span>{(r.image ? 1 : 0) + (r.gallery?.length ?? 0)}</span><span className="flex items-center gap-1"><Video className="size-3.5" aria-hidden /><span className="sr-only">Videos: </span>{r.videos?.length ?? 0}</span></span> },
    { id: "shown", header: "Shown", sort: (r) => Number(!r.hidden), cell: (r) => <Switch size="sm" checked={!r.hidden} aria-label={`${r.title} shown publicly`} onCheckedChange={async (v) => { if (!user) return; try { await resourceService.setHidden(r.id, !v, user); toast.success(v ? "Resource shown" : "Resource hidden"); } catch (e) { toast.error("Couldn't update", { description: e instanceof Error ? e.message : undefined }); } }} /> },
    { id: "act", header: "Actions", srOnlyHeader: true, cell: (r) => <span className="flex justify-end gap-1"><Button variant="ghost" size="icon-sm" aria-label={`Edit ${r.title}`} onClick={() => setEditing(r)}><Pencil /></Button><Button variant="ghost" size="icon-sm" aria-label={`Delete ${r.title}`} onClick={() => setDeleting(r)}><Trash2 /></Button></span> },
  ];

  return (
    <>
      <DataTable
        rows={rows}
        columns={columns}
        rowKey={(r) => r.id}
        label="Resources"
        pageSize={10}
        search={{ placeholder: "Search resources", text: (r) => `${r.title} ${r.provider} ${r.tags.join(" ")}` }}
        filters={<NativeSelect aria-label="Filter by section" value={scope} onChange={(e) => setScope(e.target.value)} className="w-48"><option value="">All sections</option><option value="federal">Federal & national</option><option value="state">State</option></NativeSelect>}
        actions={<Button onClick={() => setEditing("new")}><Plus /> New resource</Button>}
        activeFilters={chips}
        noMatches={{ onClear: () => setScope("") }}
        empty={{ title: "No resources", description: "Add the first resource.", actionLabel: "New resource", onAction: () => setEditing("new") }}
      />
      <Sheet open={!!editing} onOpenChange={(o) => !o && setEditing(null)}>
        <SheetContent side="right" className="w-full gap-0 bg-sand-50 p-0 data-[side=right]:w-full data-[side=right]:sm:max-w-lg">
          {editing && <ResourceForm key={editing === "new" ? "new" : editing.id} resource={editing === "new" ? null : editing} onDone={() => setEditing(null)} />}
        </SheetContent>
      </Sheet>
      <ConfirmDialog open={!!deleting} onOpenChange={(o) => !o && setDeleting(null)} destructive title={`Delete “${deleting?.title ?? ""}”?`} description="It is removed from the Resources page. To keep it for later, hide it instead." confirmLabel="Delete resource" busyLabel="Deleting…" successMessage="Resource deleted" onConfirm={async () => { if (deleting && user) await resourceService.remove(deleting.id, user); }} />
    </>
  );
}

function BannerEditor() {
  const settings = useResourcePageSettings();
  const user = useSession();
  const [draft, setDraft] = useState<Pick<ResourcePageSettings, "bannerImage" | "title" | "intro"> | null>(null);
  const [busy, setBusy] = useState(false);
  const v = draft ?? settings;
  const change = (patch: Partial<ResourcePageSettings>) => setDraft({ bannerImage: v.bannerImage, title: v.title, intro: v.intro, ...patch });

  async function save(next: Pick<ResourcePageSettings, "bannerImage" | "title" | "intro">, message: string) {
    if (!user) return;
    setBusy(true);
    try {
      await resourceService.saveSettings(next, user, "changed the banner of");
      setDraft(null);
      toast.success(message);
    } catch (e) {
      toast.error("Couldn't save the banner", { description: e instanceof Error ? e.message : undefined });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <div className="space-y-4 rounded-lg border bg-card p-4 shadow-card sm:p-5">
        <ImageUpload id="banner-image" label="Banner image" value={v.bannerImage} onChange={(bannerImage) => change({ bannerImage })} hint="A wide community outreach photo works best." />
        <FormField label="Page title" htmlFor="banner-title" required><Input id="banner-title" value={v.title} maxLength={60} onChange={(e) => change({ title: e.target.value })} /></FormField>
        <FormField label="Introduction" htmlFor="banner-intro"><Textarea id="banner-intro" rows={3} value={v.intro} maxLength={240} onChange={(e) => change({ intro: e.target.value })} /></FormField>
        <div className="flex flex-wrap gap-2">
          <Button disabled={!draft || busy || !v.bannerImage} onClick={() => save({ bannerImage: v.bannerImage, title: v.title, intro: v.intro }, "Banner saved")}>{busy ? <><Loader2 className="animate-spin" /> Saving…</> : "Save banner"}</Button>
          <Button variant="outline" disabled={!draft || busy} onClick={() => setDraft(null)}>Discard changes</Button>
          <Button variant="ghost" disabled={busy} onClick={() => save({ bannerImage: resourcePageDefaults.bannerImage, title: resourcePageDefaults.title, intro: resourcePageDefaults.intro }, "Default banner restored")}>Restore default</Button>
        </div>
      </div>
      <section aria-label="Banner preview">
        <p className="mb-2 text-sm font-medium text-olive-950">Preview</p>
        <div className="relative isolate flex min-h-64 items-end overflow-hidden rounded-lg bg-olive-950">
          {v.bannerImage && <ResourceImage src={v.bannerImage} alt="" sizes="(min-width: 1024px) 600px, 100vw" />}
          <div className="absolute inset-0 bg-gradient-to-t from-olive-950/90 via-olive-950/70 to-olive-950/35" aria-hidden />
          <div className="relative min-w-0 p-5">
            <p className="break-words font-heading text-3xl font-semibold text-white">{v.title}</p>
            <p className="mt-2 break-words text-sm text-sand-100">{v.intro}</p>
          </div>
        </div>
      </section>
    </div>
  );
}

function DirectoryConnections() {
  const settings = useResourcePageSettings();
  const user = useSession();
  const { allCategories, categoryById } = useCategories();
  const badges = useBadges().filter((b) => b.visibility === "public" && appliesToBusiness(b) && b.active);
  const listed = useResourceItems().filter((i) => i.source === "directory");
  const [busy, setBusy] = useState(false);
  const categories = allCategories.filter((c) => c.active !== false);
  const label = (id: string) => { const c = categoryById(id); return c?.parentId ? `${categoryById(c.parentId)?.name} › ${c.name}` : c?.name ?? id; };

  async function toggle(key: "nonprofitCategoryIds" | "nonprofitBadgeIds" | "foodBankCategoryIds" | "foodBankBadgeIds", id: string, on: boolean) {
    if (!user) return;
    setBusy(true);
    try {
      await resourceService.saveSettings({ [key]: on ? [...settings[key], id] : settings[key].filter((x) => x !== id) }, user, "changed directory connections of");
      toast.success("Directory connections updated");
    } catch (e) {
      toast.error("Couldn't update", { description: e instanceof Error ? e.message : undefined });
    } finally {
      setBusy(false);
    }
  }

  const sections = [
    { title: "Nonprofits", cats: "nonprofitCategoryIds", marks: "nonprofitBadgeIds", items: listed.filter((i) => i.nonprofit) },
    { title: "Food Banks", cats: "foodBankCategoryIds", marks: "foodBankBadgeIds", items: listed.filter((i) => i.foodBank) },
  ] as const;

  return (
    <div className="space-y-4">
      <p className="flex items-start gap-2 rounded-md border border-sand-300 bg-sand-100 px-3 py-2.5 text-sm text-sand-700"><Info className="mt-0.5 size-4 shrink-0" aria-hidden /> One listing, used everywhere: assign a connected category or badge to a directory listing and it appears here. Edit the listing once and the change shows in the directory and on Resources.</p>
      <div className="grid gap-4 lg:grid-cols-2">
        {sections.map((s) => (
          <section key={s.title} aria-label={s.title} className="min-w-0 rounded-lg border bg-card p-4 shadow-card">
            <h2 className="font-sans text-base font-semibold text-olive-950">{s.title}</h2>
            <details className="mt-3 rounded-md border bg-white">
              <summary className="flex min-h-11 cursor-pointer items-center justify-between gap-2 px-3 text-sm font-medium"><span>Connected categories</span><span className="text-xs text-muted-foreground">{settings[s.cats].length} selected</span></summary>
              <ul className="max-h-56 overflow-y-auto border-t p-2">
                {categories.map((c) => <li key={c.id}><label className="flex min-h-9 cursor-pointer items-center gap-2.5 rounded px-1.5 text-sm hover:bg-olive-50"><Checkbox disabled={busy} checked={settings[s.cats].includes(c.id)} onCheckedChange={(on) => toggle(s.cats, c.id, !!on)} /> {label(c.id)}</label></li>)}
              </ul>
            </details>
            <p className="mt-2 text-xs text-muted-foreground">{settings[s.cats].map(label).join(", ") || "No categories connected."}</p>
            <fieldset className="mt-3">
              <legend className="mb-1 text-sm font-medium">Connected badges</legend>
              <ul className="grid gap-1 sm:grid-cols-2">
                {badges.map((b) => <li key={b.id}><label className="flex min-h-9 cursor-pointer items-center gap-2.5 text-sm"><Checkbox disabled={busy} checked={settings[s.marks].includes(b.id)} onCheckedChange={(on) => toggle(s.marks, b.id, !!on)} /> {b.name}</label></li>)}
              </ul>
            </fieldset>
            <h3 className="mt-4 border-t border-sand-200 pt-3 font-sans text-sm font-semibold text-olive-950">Appearing now ({s.items.length})</h3>
            <ul className="mt-2 space-y-1.5 text-sm">
              {s.items.map((i) => <li key={i.id} className="flex flex-wrap justify-between gap-x-3"><AdminBusinessLink businessId={i.id} name={i.title} /><span className="text-xs text-muted-foreground">{i.provider}</span></li>)}
              {s.items.length === 0 && <li className="text-muted-foreground">No published listings match.</li>}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}
