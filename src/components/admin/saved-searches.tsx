"use client";

import { useState } from "react";
import { Bookmark, BookmarkPlus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { useSession } from "@/hooks/use-session";
import { useStore } from "@/hooks/use-store";
import { savedSearchService, savedSearchStore } from "@/services/region-service";
import type { SavedSearch, SavedSearchScope } from "@/types";

/** Save the current filter set under a name, and re-apply or delete saved ones. */
export function SavedSearches({ scope, current, onApply }: { scope: SavedSearchScope; current: SavedSearch["filters"]; onApply: (filters: SavedSearch["filters"], name: string) => void }) {
  const user = useSession();
  const all = useStore(savedSearchStore);
  const mine = all.filter((s) => s.scope === scope && s.ownerId === user?.id);
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);

  function save(e: React.FormEvent) {
    e.preventDefault();
    if (!user) return;
    try {
      const s = savedSearchService.save(scope, name, current, user.id);
      toast.success("Search saved", { description: s.name });
      setName("");
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't save the search.");
    }
  }

  return (
    <>
      <Button type="button" variant="outline" onClick={() => { setError(null); setOpen(true); }}>
        <Bookmark /> Saved searches
        {mine.length > 0 && <span className="rounded-full bg-sand-200 px-1.5 text-xs text-sand-700">{mine.length}</span>}
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[85dvh] overflow-y-auto sm:max-w-md">
          <DialogHeader><DialogTitle>Saved searches</DialogTitle><DialogDescription>Only you see your saved searches. They are kept in this browser for the demo.</DialogDescription></DialogHeader>
          {mine.length === 0 ? (
            <p className="rounded-md border border-dashed p-4 text-center text-sm text-muted-foreground">Nothing saved yet. Set some filters, then save them below.</p>
          ) : (
            <ul className="divide-y divide-sand-200 rounded-md border bg-white">
              {mine.map((s) => (
                <li key={s.id} className="flex items-center gap-2 p-2">
                  <span className="min-w-0 flex-1 break-words pl-1 text-sm font-medium text-olive-950">{s.name}</span>
                  <Button type="button" size="sm" onClick={() => { onApply(s.filters, s.name); setOpen(false); }} aria-label={`Apply ${s.name}`}>Apply</Button>
                  <Button type="button" size="icon-sm" variant="ghost" aria-label={`Delete saved search ${s.name}`} onClick={() => { if (user) { savedSearchService.remove(s.id, user.id); toast.success("Saved search deleted"); } }}><Trash2 /></Button>
                </li>
              ))}
            </ul>
          )}
          <form onSubmit={save} className="space-y-2 border-t pt-3">
            <label htmlFor={`save-${scope}`} className="block text-sm font-medium text-olive-950">Save the current filters</label>
            <div className="flex gap-2">
              <Input id={`save-${scope}`} value={name} onChange={(e) => { setName(e.target.value); setError(null); }} placeholder="e.g. Florida Pro veterans" aria-invalid={!!error} />
              <Button type="submit"><BookmarkPlus /> Save</Button>
            </div>
            {error && <p role="alert" className="text-xs font-medium text-destructive">{error}</p>}
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
