import { createCollectionStore, delay } from "@/lib/demo-store";
import { resources as seed } from "@/lib/mock-data/resources";
import { resourcePageDefaults } from "@/lib/mock-data/resource-page";
import { newId } from "@/lib/slug";
import { requirePermission, type Reviewer } from "@/services/actor";
import { auditService } from "@/services/audit-service";
import type { CommunityResource, ResourceKind, ResourcePageSettings } from "@/types";

/**
 * Community / career / financial resources and the Resources page settings (demo implementation).
 * Replace with the resources API; public community resources must stay readable without a paid plan.
 */
export const resourceStore = createCollectionStore<CommunityResource>("resources", seed);
export const resourcePageStore = createCollectionStore<ResourcePageSettings>("resource-page", [resourcePageDefaults]);

export type ResourceInput = Omit<CommunityResource, "id">;

function clean(input: ResourceInput): ResourceInput {
  if (input.title.trim().length < 3) throw new Error("Give the resource a title.");
  if (input.provider.trim().length < 2) throw new Error("Name the provider.");
  if (input.summary.trim().length < 10) throw new Error("Write a short summary (10+ characters).");
  if (!/^(https?:\/\/\S+\.\S+|\/(?!\/)\S*)$/.test(input.url.trim())) throw new Error("Enter a full web address starting with https://");
  if (input.scope === "state" && !(input.states ?? []).length) throw new Error("Choose at least one state.");
  if ((input.videos ?? []).some((v) => !/^https?:\/\/\S+\.\S+/.test(v.url))) throw new Error("Every video needs a web address starting with https://");
  return { ...input, title: input.title.trim(), provider: input.provider.trim(), summary: input.summary.trim(), url: input.url.trim(), states: input.scope === "state" ? input.states : undefined };
}

export const resourceService = {
  all: (): CommunityResource[] => resourceStore.getSnapshot(),
  byId: (id: string) => resourceStore.getSnapshot().find((r) => r.id === id),
  byKinds: (kinds: ResourceKind[], audience?: "veteran" | "civilian" | "business") =>
    resourceStore.getSnapshot().filter((r) => !r.hidden && kinds.includes(r.kind) && (!audience || audience === "business" || r.audience === "all" || r.audience === audience)),

  async save(id: string | null, input: ResourceInput, actor: Reviewer): Promise<CommunityResource> {
    await delay(350);
    requirePermission(actor, "resources.manage", "edit resources");
    const all = resourceStore.getSnapshot();
    if (id && !all.some((r) => r.id === id)) throw new Error("Resource not found.");
    const resource: CommunityResource = { ...clean(input), id: id ?? newId("res") };
    resourceStore.set(id ? all.map((r) => (r.id === id ? resource : r)) : [resource, ...all]);
    auditService.record(actor, "resources", id ? "edited resource" : "added resource", { id: resource.id, name: resource.title });
    return resource;
  },

  async setHidden(id: string, hidden: boolean, actor: Reviewer): Promise<void> {
    await delay(150);
    requirePermission(actor, "resources.manage", "show or hide resources");
    const current = resourceStore.getSnapshot().find((r) => r.id === id);
    if (!current) throw new Error("Resource not found.");
    resourceStore.set(resourceStore.getSnapshot().map((r) => (r.id === id ? { ...r, hidden } : r)));
    auditService.record(actor, "resources", hidden ? "hid resource" : "showed resource", { id, name: current.title });
  },

  async remove(id: string, actor: Reviewer): Promise<void> {
    await delay(300);
    requirePermission(actor, "resources.manage", "delete resources");
    const current = resourceStore.getSnapshot().find((r) => r.id === id);
    if (!current) throw new Error("Resource not found.");
    resourceStore.set(resourceStore.getSnapshot().filter((r) => r.id !== id));
    auditService.record(actor, "resources", "deleted resource", { id, name: current.title });
  },

  async saveSettings(patch: Partial<ResourcePageSettings>, actor: Reviewer, summary: string): Promise<void> {
    await delay(300);
    requirePermission(actor, "resources.manage", "change the Resources page");
    const next = { ...resourcePageDefaults, ...resourcePageStore.getSnapshot()[0], ...patch };
    if (!next.bannerImage) throw new Error("Choose a banner image.");
    if (next.title.trim().length < 3) throw new Error("Give the page a title.");
    resourcePageStore.set([next]);
    auditService.record(actor, "resources", summary, { id: "resource-page", name: "Resources page" });
  },

  reset() {
    resourceStore.reset();
    resourcePageStore.reset();
  },
};
