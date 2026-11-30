import { createCollectionStore, delay } from "@/lib/demo-store";
import { DEFAULT_FEATURE_STATUSES, FEATURES, FEATURE_STATUS_LABEL } from "@/lib/site-features";
import { requireAdmin, requirePermission, type Reviewer } from "@/services/actor";
import { auditService } from "@/services/audit-service";
import type { FeatureKey, FeatureStatus, FeatureStatuses } from "@/types";

/** Single-record collection (the demo store holds arrays). Replace with `GET/PATCH /api/features`. */
export const featureStore = createCollectionStore<FeatureStatuses>("features", [DEFAULT_FEATURE_STATUSES]);

function write(key: FeatureKey, status: FeatureStatus, actor: Reviewer) {
  const current = featureService.get();
  featureStore.set([{ ...current, [key]: status }]);
  const label = FEATURES.find((f) => f.key === key)?.label ?? key;
  auditService.record(actor, "features", "changed visibility of", { id: key, name: label }, `${FEATURE_STATUS_LABEL[current[key]]} → ${FEATURE_STATUS_LABEL[status]}`);
}

export const featureService = {
  get(): FeatureStatuses {
    return { ...DEFAULT_FEATURE_STATUSES, ...featureStore.getSnapshot()[0] };
  },

  async setStatus(key: FeatureKey, status: FeatureStatus, actor: Reviewer): Promise<void> {
    await delay(200);
    requireAdmin(actor, "change feature visibility");
    write(key, status, actor);
  },

  /** Admin → Settings registration switch; the same record as the "Membership registration" feature. */
  async setRegistrationOpen(open: boolean, actor: Reviewer): Promise<void> {
    await delay(200);
    requirePermission(actor, "settings.manage", "change registration");
    write("registration", open ? "published" : "disabled", actor);
  },

  reset() {
    featureStore.reset();
  },
};
