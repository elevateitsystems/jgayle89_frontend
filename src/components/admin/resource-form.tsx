"use client";

import { useState } from "react";
import Image from "next/image";
import { Loader2, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { ImageUpload } from "./image-upload";
import { VideoCard } from "@/components/resources/resource-media";
import { StateChecklist } from "@/components/shared/state-picker";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
import { useSession } from "@/hooks/use-session";
import { newId } from "@/lib/slug";
import { resourceService, type ResourceInput } from "@/services/resource-service";
import type { CommunityResource, ResourceKind } from "@/types";

const KIND_LABEL: Record<ResourceKind, string> = { community: "Community", career: "Career", "financial-education": "Financial education", "financial-tool": "Financial tool" };
const MAX_PHOTOS = 8;

export function ResourceForm({ resource: r, onDone }: { resource: CommunityResource | null; onDone: () => void }) {
  const user = useSession();
  const [v, setV] = useState<ResourceInput>(() => r
    ? { ...r, scope: r.scope ?? "federal", states: r.states ?? [], image: r.image ?? "", gallery: r.gallery ?? [], videos: r.videos ?? [] }
    : { kind: "community", title: "", summary: "", provider: "", url: "", tags: [], audience: "all", scope: "federal", states: [], image: "", gallery: [], videos: [], hidden: false });
  const [topics, setTopics] = useState((r?.tags ?? []).join(", "));
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const set = (patch: Partial<ResourceInput>) => { setV((c) => ({ ...c, ...patch })); setError(null); };
  const gallery = v.gallery ?? [];
  const videos = v.videos ?? [];

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!user) return;
    setBusy(true);
    setError(null);
    try {
      const { id: _id, ...input } = v as CommunityResource;
      void _id;
      await resourceService.save(r?.id ?? null, {
        ...input,
        tags: [...new Set(topics.split(",").map((t) => t.trim().toLowerCase()).filter(Boolean))],
        image: v.image || undefined,
        gallery: gallery.length ? gallery : undefined,
        videos: videos.filter((x) => x.url.trim() || x.title.trim()).map((x) => ({ ...x, url: x.url.trim(), title: x.title.trim() || "Video" })),
      }, user);
      toast.success(r ? "Resource saved" : "Resource added");
      onDone();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't save the resource.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <SheetHeader className="border-b border-sand-200 p-5 pr-12"><SheetTitle>{r ? "Edit resource" : "New resource"}</SheetTitle><SheetDescription>Images and videos are optional.</SheetDescription></SheetHeader>
      <form id="resource-form" onSubmit={submit} noValidate className="flex-1 space-y-5 overflow-y-auto p-5">
        <FormField label="Title" htmlFor="rf-title" required><Input id="rf-title" value={v.title} onChange={(e) => set({ title: e.target.value })} /></FormField>
        <FormField label="Provider" htmlFor="rf-provider" required><Input id="rf-provider" value={v.provider} onChange={(e) => set({ provider: e.target.value })} /></FormField>
        <FormField label="Summary" htmlFor="rf-summary" required><Textarea id="rf-summary" rows={3} value={v.summary} onChange={(e) => set({ summary: e.target.value })} /></FormField>
        <FormField label="Website" htmlFor="rf-url" required><Input id="rf-url" type="url" value={v.url} onChange={(e) => set({ url: e.target.value })} placeholder="https://" /></FormField>
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField label="Type" htmlFor="rf-kind"><NativeSelect id="rf-kind" value={v.kind} onChange={(e) => set({ kind: e.target.value as ResourceKind })}>{Object.entries(KIND_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</NativeSelect></FormField>
          <FormField label="For" htmlFor="rf-audience"><NativeSelect id="rf-audience" value={v.audience} onChange={(e) => set({ audience: e.target.value as ResourceInput["audience"] })}><option value="all">Everyone</option><option value="veteran">Veterans</option><option value="civilian">Civilians</option></NativeSelect></FormField>
        </div>
        <FormField label="Topics" htmlFor="rf-topics" hint="Separate with commas, e.g. food, housing"><Input id="rf-topics" value={topics} onChange={(e) => setTopics(e.target.value)} /></FormField>
        <FormField label="Section" htmlFor="rf-scope"><NativeSelect id="rf-scope" value={v.scope} onChange={(e) => set({ scope: e.target.value as "federal" | "state" })}><option value="federal">Federal & national</option><option value="state">State</option></NativeSelect></FormField>
        {v.scope === "state" && <fieldset><legend className="mb-2 text-sm font-medium text-olive-950">States <span className="text-destructive" aria-hidden>*</span></legend><StateChecklist value={v.states ?? []} onChange={(states) => set({ states })} /></fieldset>}

        <ImageUpload id="rf-image" label="Primary image (optional)" value={v.image} onChange={(image) => set({ image })} />

        <fieldset>
          <legend className="mb-2 text-sm font-medium text-olive-950">Additional images <span className="font-normal text-muted-foreground">({gallery.length} of {MAX_PHOTOS})</span></legend>
          {gallery.length > 0 && (
            <ul className="mb-3 grid grid-cols-3 gap-2">
              {gallery.map((src, i) => (
                <li key={`${i}-${src.slice(-24)}`} className="relative aspect-square overflow-hidden rounded-md border bg-sand-200">
                  <Image src={src} alt={`Additional image ${i + 1}`} fill sizes="120px" unoptimized={src.startsWith("data:")} className="object-cover" />
                  <Button type="button" size="icon-xs" variant="light" className="absolute right-1 top-1" aria-label={`Remove image ${i + 1}`} onClick={() => set({ gallery: gallery.filter((_, j) => j !== i) })}><Trash2 /></Button>
                </li>
              ))}
            </ul>
          )}
          {adding ? (
            <ImageUpload id="rf-gallery" label="New image" value="" onChange={(src) => { if (src) { set({ gallery: [...gallery, src] }); setAdding(false); } }} />
          ) : (
            <Button type="button" variant="outline" size="sm" disabled={gallery.length >= MAX_PHOTOS} onClick={() => setAdding(true)}><Plus /> Add image</Button>
          )}
        </fieldset>

        <fieldset className="space-y-3">
          <legend className="mb-1 text-sm font-medium text-olive-950">Videos</legend>
          <p className="text-xs text-muted-foreground">Paste a link. YouTube and Vimeo links play on the page; other links open in a new tab.</p>
          {videos.map((video, i) => (
            <div key={video.id} className="space-y-2 rounded-md border bg-white p-3">
              <Input aria-label={`Video ${i + 1} title`} placeholder="Title" value={video.title} onChange={(e) => set({ videos: videos.map((x) => (x.id === video.id ? { ...x, title: e.target.value } : x)) })} />
              <Input aria-label={`Video ${i + 1} link`} type="url" placeholder="https://www.youtube.com/watch?v=…" value={video.url} onChange={(e) => set({ videos: videos.map((x) => (x.id === video.id ? { ...x, url: e.target.value } : x)) })} />
              {/^https?:\/\/\S+\.\S+/.test(video.url) && <VideoCard url={video.url} title={video.title || "Video preview"} />}
              <Button type="button" variant="ghost" size="sm" onClick={() => set({ videos: videos.filter((x) => x.id !== video.id) })}><Trash2 /> Remove video</Button>
            </div>
          ))}
          <Button type="button" variant="outline" size="sm" onClick={() => set({ videos: [...videos, { id: newId("rv"), title: "", url: "" }] })}><Plus /> Add video</Button>
        </fieldset>

        <label className="flex cursor-pointer items-center gap-2.5 text-sm"><Checkbox checked={!!v.hidden} onCheckedChange={(c) => set({ hidden: !!c })} /> Hide from the public Resources page</label>
      </form>
      <SheetFooter className="gap-2 border-t border-sand-200 p-4">
        {error && <p role="alert" className="text-sm font-medium text-destructive">{error}</p>}
        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={onDone}>Cancel</Button>
          <Button type="submit" form="resource-form" disabled={busy}>{busy ? <><Loader2 className="animate-spin" /> Saving…</> : "Save resource"}</Button>
        </div>
      </SheetFooter>
    </>
  );
}
