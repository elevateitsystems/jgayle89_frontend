"use client";

import { useRef, useState } from "react";
import { ChevronDown, Info, LocateFixed, MapPin, Search, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { RADIUS_OPTIONS, isZip, type LatLng, type Radius } from "@/features/near-me/rules";
import { zipCentroids } from "@/lib/mock-data/organizations";
import { cn } from "@/lib/utils";

export interface Origin extends LatLng {
  label: string;
  /** Set when the location came from a ZIP code (so it can be shared in the URL). */
  zip?: string;
}

/** The stand-in for the visitor's position. Real device location arrives with the production integration. */
const DEMO_LOCATION_ZIP = "33401";

export function originForZip(zip: string, extra: Map<string, { lat: number; lng: number; label: string }>): Origin | null {
  const hit = zipCentroids[zip] ?? extra.get(zip);
  return hit ? { lat: hit.lat, lng: hit.lng, label: `ZIP ${zip} (${hit.label})`, zip } : null;
}

/** "Near Me": a (simulated) current location or a ZIP code, plus a 10 or 25 mile radius. No account needed. */
export function NearMePanel({
  origin, radius, zipTable, onOrigin, onRadius,
}: {
  origin: Origin | null;
  radius: Radius;
  zipTable: Map<string, { lat: number; lng: number; label: string }>;
  onOrigin: (o: Origin | null) => void;
  onRadius: (r: Radius) => void;
}) {
  const [zip, setZip] = useState(origin?.zip ?? "");
  const [message, setMessage] = useState<string | null>(null);
  const [asking, setAsking] = useState(false);
  // On phones the controls start folded away; a location from a shared link opens them.
  const [open, setOpen] = useState(!!origin);
  const zipRef = useRef<HTMLInputElement>(null);

  function search(e: React.FormEvent) {
    e.preventDefault();
    const z = zip.trim();
    if (!isZip(z)) return setMessage("Enter a 5-digit ZIP code.");
    const found = originForZip(z, zipTable);
    if (!found) return setMessage(`ZIP ${z} isn't in the demo lookup yet. Try 33401, 28301, 80903, 78205, 33611 or 23510.`);
    setMessage(null);
    onOrigin(found);
  }

  function allow() {
    setAsking(false);
    setMessage(null);
    const spot = zipCentroids[DEMO_LOCATION_ZIP];
    setZip("");
    onOrigin({ lat: spot.lat, lng: spot.lng, label: `your location (demo: ${spot.label})` });
  }

  function block() {
    setAsking(false);
    onOrigin(null);
    setMessage("Location access was declined — no problem. Enter a ZIP code instead.");
    // Wait for the dialog to return focus before moving it to the ZIP box.
    setTimeout(() => zipRef.current?.focus(), 150);
  }

  return (
    <section aria-label="Near me" className="rounded-md border border-sand-300 bg-sand-50 p-3">
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-controls="near-me-controls" className="flex min-h-9 w-full items-center gap-1.5 text-sm font-semibold text-olive-950 sm:hidden">
        <MapPin className="size-4 text-olive-600" aria-hidden /> Near me
        <span className="ml-auto text-xs font-medium text-olive-700">{origin ? `${radius} miles` : "Search by location"}</span>
        <ChevronDown className={cn("size-4 transition-transform", open && "rotate-180")} aria-hidden />
      </button>
      <div id="near-me-controls" className={cn("flex flex-col gap-3 max-sm:pt-2 lg:flex-row lg:items-end", !open && "max-sm:hidden")}>
        <p className="flex items-center gap-1.5 text-sm font-semibold text-olive-950 max-sm:hidden lg:pb-2.5"><MapPin className="size-4 text-olive-600" aria-hidden /> Near me</p>
        <Button type="button" variant="outline" onClick={() => setAsking(true)}><LocateFixed /> Use my current location</Button>
        <span className="text-center text-xs font-semibold uppercase tracking-wider text-muted-foreground lg:pb-3">or</span>
        <form onSubmit={search} noValidate className="flex min-w-0 flex-1 items-end gap-2" role="search" aria-label="Search by ZIP code">
          <label className="min-w-0 flex-1">
            <span className="mb-1 block text-xs font-medium text-muted-foreground">ZIP code</span>
            <Input ref={zipRef} inputMode="numeric" autoComplete="postal-code" maxLength={5} value={zip} onChange={(e) => { setZip(e.target.value.replace(/\D/g, "")); setMessage(null); }} placeholder="e.g. 33401" aria-describedby={message ? "near-message" : undefined} />
          </label>
          <Button type="submit"><Search /> Search</Button>
        </form>
        <div role="group" aria-label="Search radius" className="inline-flex self-start rounded-md border border-input bg-white p-0.5 lg:self-end">
          {RADIUS_OPTIONS.map((r) => (
            <button key={r} type="button" aria-pressed={radius === r} onClick={() => onRadius(r)} className={cn("h-9 whitespace-nowrap rounded-[5px] px-4 text-sm font-medium transition-colors", radius === r ? "bg-olive-700 text-white" : "hover:bg-sand-100")}>
              {r} miles
            </button>
          ))}
        </div>
      </div>
      {message && <p id="near-message" role="status" className="mt-2 flex items-start gap-2 text-sm text-sand-700"><Info className="mt-0.5 size-4 shrink-0" aria-hidden /> {message}</p>}
      {origin && (
        <p className="mt-2 flex flex-wrap items-center gap-x-2 text-sm text-muted-foreground">
          <span>Showing places within <strong className="text-foreground">{radius} miles</strong> of {origin.label}.</span>
          <button type="button" onClick={() => { setZip(""); onOrigin(null); }} className="inline-flex min-h-8 items-center gap-1 text-xs font-semibold text-olive-700 underline underline-offset-2"><X className="size-3" aria-hidden /> Clear location</button>
        </p>
      )}
      <Dialog open={asking} onOpenChange={setAsking}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Share your location?</DialogTitle>
            <DialogDescription>Mission: SITREP would use it only to find places near you. This preview simulates the browser prompt — your real location is never read.</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={block}>Don&apos;t allow</Button>
            <Button type="button" onClick={allow}>Allow</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}
