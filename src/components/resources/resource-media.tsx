"use client";

import { useState } from "react";
import Image from "next/image";
import { PlayCircle } from "lucide-react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { embedUrl } from "@/features/business/media";

export function ResourceImage({ src, alt, sizes, priority }: { src: string; alt: string; sizes: string; priority?: boolean }) {
  return <Image src={src} alt={alt} fill sizes={sizes} loading={priority ? "eager" : undefined} fetchPriority={priority ? "high" : undefined} unoptimized={src.startsWith("data:")} className="object-cover" />;
}

/** Additional images; each opens larger. */
export function Gallery({ images, title }: { images: string[]; title: string }) {
  const [open, setOpen] = useState<number | null>(null);
  return (
    <>
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {images.map((src, i) => (
          <li key={`${i}-${src.slice(-24)}`}>
            <button type="button" onClick={() => setOpen(i)} className="relative block aspect-[4/3] w-full overflow-hidden rounded-md bg-sand-200" aria-label={`Enlarge photo ${i + 1} of ${title}`}>
              <ResourceImage src={src} alt={`${title} photo ${i + 1}`} sizes="(min-width: 1024px) 260px, 45vw" />
            </button>
          </li>
        ))}
      </ul>
      <Dialog open={open !== null} onOpenChange={(o) => !o && setOpen(null)}>
        <DialogContent className="sm:max-w-3xl">
          <DialogTitle>{title} — photo {(open ?? 0) + 1}</DialogTitle>
          {open !== null && images[open] && <div className="relative aspect-[4/3] w-full overflow-hidden rounded-md bg-sand-200"><ResourceImage src={images[open]} alt={`${title} photo ${open + 1}`} sizes="(min-width: 768px) 720px, 100vw" /></div>}
        </DialogContent>
      </Dialog>
    </>
  );
}

/** YouTube and Vimeo links play on the page; anything else opens in a new tab. */
export function VideoCard({ url, title }: { url: string; title: string }) {
  const embed = embedUrl(url);
  return (
    <figure className="overflow-hidden rounded-md border bg-white">
      {embed ? (
        <iframe src={embed} title={title} className="aspect-video w-full" loading="lazy" allow="accelerometer; encrypted-media; picture-in-picture" allowFullScreen />
      ) : (
        <a href={url} target="_blank" rel="noopener noreferrer" className="flex aspect-video w-full flex-col items-center justify-center gap-2 bg-olive-900 text-olive-50 hover:bg-olive-800">
          <PlayCircle className="size-10" aria-hidden />
          <span className="text-sm font-semibold">Watch video</span>
          <span className="sr-only"> (opens in a new tab)</span>
        </a>
      )}
      <figcaption className="px-3 py-2 text-sm font-medium text-olive-950">{title}</figcaption>
    </figure>
  );
}
