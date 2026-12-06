"use client";

import Link from "next/link";
import { useTrackEngagement } from "@/hooks/use-track-engagement";
import { ArrowLeft, ExternalLink } from "lucide-react";
import { Gallery, ResourceImage, VideoCard } from "./resource-media";
import { EmptyState } from "@/components/shared/empty-state";
import { buttonVariants } from "@/components/ui/button";
import { stateName } from "@/data/us-states";
import { useResources } from "@/features/resources/hooks";
import { cn } from "@/lib/utils";

export function ResourceDetail({ id }: { id: string }) {
  const r = useResources().find((x) => x.id === id);
  useTrackEngagement("resource_view", r && !r.hidden && !r.requiresFeature ? r.id : undefined);
  if (!r || r.hidden || r.requiresFeature) {
    return (
      <div className="container-page py-12">
        <EmptyState title="Resource not found" description="It may have been removed or hidden.">
          <Link href="/resources" className={cn(buttonVariants(), "mt-6")}>Back to resources</Link>
        </EmptyState>
      </div>
    );
  }
  const external = /^https?:\/\//.test(r.url);
  return (
    <article className="container-page max-w-4xl py-8 sm:py-12">
      <Link href="/resources" className="inline-flex items-center gap-1.5 text-sm font-medium text-olive-700 hover:underline"><ArrowLeft className="size-4" aria-hidden /> All resources</Link>
      {r.image && <div className="relative mt-5 aspect-[16/7] min-h-44 w-full overflow-hidden rounded-lg bg-sand-200"><ResourceImage src={r.image} alt="" sizes="(min-width: 896px) 896px, 100vw" priority /></div>}
      <p className="eyebrow mt-6">{r.scope === "state" ? (r.states ?? []).map(stateName).join(", ") : "Federal & national"}</p>
      <h1 className="mt-2 text-3xl font-semibold text-olive-950 sm:text-4xl">{r.title}</h1>
      <p className="mt-1 text-sm font-medium text-olive-700">{r.provider}</p>
      <p className="mt-4 text-base leading-relaxed text-foreground/85">{r.summary}</p>
      <ul className="mt-4 flex flex-wrap gap-1.5" aria-label="Topics">
        {r.tags.map((t) => <li key={t} className="rounded-full bg-sand-100 px-2.5 py-0.5 text-xs capitalize text-olive-900">{t}</li>)}
      </ul>
      {external ? (
        <a href={r.url} target="_blank" rel="noopener noreferrer" className={cn(buttonVariants({ size: "lg" }), "mt-6")}>Visit official site <ExternalLink aria-hidden /><span className="sr-only"> (opens in a new tab)</span></a>
      ) : (
        <Link href={r.url} className={cn(buttonVariants({ size: "lg" }), "mt-6")}>Open</Link>
      )}
      {!!r.gallery?.length && <section aria-labelledby="res-photos" className="mt-10"><h2 id="res-photos" className="mb-4 text-2xl font-semibold text-olive-950">Photos</h2><Gallery images={r.gallery} title={r.title} /></section>}
      {!!r.videos?.length && (
        <section aria-labelledby="res-videos" className="mt-10">
          <h2 id="res-videos" className="mb-4 text-2xl font-semibold text-olive-950">Videos</h2>
          <div className="grid gap-4 sm:grid-cols-2">{r.videos.map((v) => <VideoCard key={v.id} url={v.url} title={v.title} />)}</div>
        </section>
      )}
    </article>
  );
}
