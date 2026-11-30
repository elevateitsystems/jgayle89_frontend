"use client";

import { useState } from "react";
import { Shirt } from "lucide-react";
import { DemoNotice } from "@/components/shared/demo-notice";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { formatPrice } from "@/features/membership/access";

/** DEMO DATA — placeholder items. A store with ordering and payment is a later phase. */
const ITEMS = [
  { id: "tee", name: "SITREP unit tee", price: 24, detail: "Soft cotton tee with the crosshair emblem.", options: "Sizes S–3XL" },
  { id: "hoodie", name: "Field hoodie", price: 48, detail: "Midweight hoodie in olive.", options: "Sizes S–3XL" },
  { id: "cap", name: "Low-profile cap", price: 20, detail: "Adjustable cap with embroidered emblem.", options: "One size" },
  { id: "mug", name: "Muster mug", price: 14, detail: "12 oz ceramic mug.", options: "Sand or olive" },
  { id: "patch", name: "Morale patch", price: 8, detail: "Hook-and-loop emblem patch.", options: "3 inch" },
  { id: "sticker", name: "Sticker pack", price: 5, detail: "Five weather-resistant stickers.", options: "Pack of 5" },
];

export function MerchandiseCatalog() {
  const [open, setOpen] = useState<(typeof ITEMS)[number] | null>(null);
  return (
    <>
      <section className="border-b border-sand-200 bg-sand-100">
        <div className="container-page py-10 sm:py-14">
          <p className="eyebrow">Merchandise</p>
          <h1 className="mt-2 text-4xl font-semibold text-olive-950 sm:text-5xl">Mission: SITREP gear</h1>
          <p className="mt-3 max-w-2xl text-base text-muted-foreground sm:text-lg">A first look at the catalogue. Ordering isn&apos;t available yet.</p>
          <div className="mt-5"><DemoNotice /></div>
        </div>
      </section>
      <ul className="container-page grid gap-5 py-8 sm:grid-cols-2 sm:py-12 lg:grid-cols-3">
        {ITEMS.map((i) => (
          <li key={i.id} className="flex flex-col overflow-hidden rounded-lg border bg-card shadow-card">
            <div className="flex aspect-[4/3] items-center justify-center bg-olive-800 text-olive-100"><Shirt className="size-14" aria-hidden /></div>
            <div className="flex flex-1 flex-col p-4">
              <h2 className="text-lg font-semibold text-olive-950">{i.name}</h2>
              <p className="mt-1 flex-1 text-sm text-muted-foreground">{i.detail}</p>
              <div className="mt-4 flex items-center justify-between gap-3">
                <span className="font-semibold tabular-nums">{formatPrice(i.price)}</span>
                <Button variant="outline" size="sm" onClick={() => setOpen(i)} aria-label={`Details for ${i.name}`}>Details</Button>
              </div>
            </div>
          </li>
        ))}
      </ul>
      <Dialog open={!!open} onOpenChange={(o) => !o && setOpen(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader><DialogTitle>{open?.name}</DialogTitle><DialogDescription>{open?.detail}</DialogDescription></DialogHeader>
          <p className="text-sm">{open?.options} · sample price {open ? formatPrice(open.price) : ""}</p>
          <DialogFooter><Button onClick={() => setOpen(null)}>Close</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
