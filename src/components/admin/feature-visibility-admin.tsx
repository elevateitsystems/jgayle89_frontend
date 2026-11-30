"use client";

import { useState } from "react";
import Link from "next/link";
import { ExternalLink, Info, Settings2 } from "lucide-react";
import { toast } from "sonner";
import { AuditLogPanel } from "./audit-log";
import { PageHeader } from "./page-header";
import { StatusPill, type Tone } from "@/components/dashboard/status-pill";
import { buttonVariants } from "@/components/ui/button";
import { NativeSelect } from "@/components/ui/native-select";
import { useFeatureStatuses } from "@/hooks/use-features";
import { useSession } from "@/hooks/use-session";
import { FEATURES, FEATURE_STATUS_HELP, FEATURE_STATUS_KEYS, FEATURE_STATUS_LABEL, type FeatureInfo } from "@/lib/site-features";
import { featureService } from "@/services/feature-service";
import type { FeatureStatus } from "@/types";
import { cn } from "@/lib/utils";

const TONE: Record<FeatureStatus, Tone> = { published: "good", coming_soon: "info", draft: "warn", disabled: "neutral" };
/** Owner-only pages need a business account to show data, so their preview is the management screen. */
const previewHref = (f: FeatureInfo) => f.publicPaths[0] ?? (f.key === "sponsorships" ? undefined : f.memberPaths[0]);

/** Admin → Feature Visibility: publish, hide or tease whole website features without a developer. */
export function FeatureVisibilityAdmin() {
  const user = useSession();
  const statuses = useFeatureStatuses();
  const [busy, setBusy] = useState<string | null>(null);

  async function change(f: FeatureInfo, status: FeatureStatus) {
    if (!user) return;
    setBusy(f.key);
    try {
      await featureService.setStatus(f.key, status, user);
      toast.success(`${f.label}: ${FEATURE_STATUS_LABEL[status]}`, { description: FEATURE_STATUS_HELP[status] });
    } catch (e) {
      toast.error("Couldn't change visibility", { description: e instanceof Error ? e.message : undefined });
    } finally {
      setBusy(null);
    }
  }

  return (
    <>
      <PageHeader title="Feature visibility" description="Choose what visitors and members can see. Administrators can always open, edit and preview every feature." />
      <p className="mb-6 flex items-start gap-2 rounded-md border border-sand-300 bg-sand-100 px-3 py-2.5 text-sm text-sand-700"><Info className="mt-0.5 size-4 shrink-0" aria-hidden /> Demo: statuses are saved in this browser. The backend must enforce them before they protect anything on a live site.</p>
      <dl className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {FEATURE_STATUS_KEYS.map((s) => (
          <div key={s} className="rounded-lg border bg-card p-4 shadow-card">
            <dt className="text-xs font-medium text-muted-foreground">{FEATURE_STATUS_LABEL[s]}</dt>
            <dd className="mt-1 font-heading text-3xl font-semibold tabular-nums text-olive-950">{FEATURES.filter((f) => statuses[f.key] === s).length}</dd>
            <dd className="mt-1 text-xs text-muted-foreground">{FEATURE_STATUS_HELP[s]}</dd>
          </div>
        ))}
      </dl>
      <div className="grid gap-6 xl:grid-cols-3">
        <ul className="grid content-start gap-3 md:grid-cols-2 xl:col-span-2" aria-label="Features">
          {FEATURES.map((f) => {
            const status = statuses[f.key];
            const preview = previewHref(f);
            return (
              <li key={f.key} className="flex min-w-0 flex-col rounded-lg border bg-card p-4 shadow-card">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <h2 className="font-sans text-base font-semibold text-olive-950">{f.label}</h2>
                  <StatusPill tone={TONE[status]}>{FEATURE_STATUS_LABEL[status]}</StatusPill>
                </div>
                <p className="mt-1 text-sm text-muted-foreground">{f.description}</p>
                <label className="mt-3 block text-xs font-medium text-muted-foreground">
                  Visibility
                  <NativeSelect className="mt-1" value={status} disabled={busy === f.key} onChange={(e) => change(f, e.target.value as FeatureStatus)} aria-label={`${f.label} visibility`}>
                    {FEATURE_STATUS_KEYS.map((s) => <option key={s} value={s}>{FEATURE_STATUS_LABEL[s]}</option>)}
                  </NativeSelect>
                </label>
                <div className="mt-auto flex flex-wrap gap-2 pt-3">
                  {preview && <Link href={preview} className={cn(buttonVariants({ size: "sm", variant: "outline" }))}><ExternalLink /> Preview</Link>}
                  {f.adminHref && <Link href={f.adminHref} className={cn(buttonVariants({ size: "sm", variant: "ghost" }))}><Settings2 /> Manage</Link>}
                </div>
              </li>
            );
          })}
        </ul>
        <AuditLogPanel areas={["features"]} />
      </div>
    </>
  );
}
