import Link from "next/link";
import { FileWarning } from "lucide-react";
import { siteConfig } from "@/config/site";

export interface LegalSection {
  title: string;
  body?: string[];
  list?: string[];
  /** Decisions the business still has to make before this can be published. */
  toConfirm?: string[];
}

/** Shared layout for the draft legal pages. The draft banner stays until a lawyer-approved text replaces the content. */
export function LegalPage({ title, intro, sections, other }: { title: string; intro: string; sections: LegalSection[]; other: { href: string; label: string } }) {
  return (
    <>
      <section className="border-b border-sand-200 bg-sand-100">
        <div className="container-page py-10 sm:py-14">
          <p className="eyebrow">Legal</p>
          <h1 className="mt-2 text-4xl font-semibold text-olive-950 sm:text-5xl">{title}</h1>
          <p className="mt-3 max-w-2xl text-base text-muted-foreground sm:text-lg">{intro}</p>
        </div>
      </section>

      <div className="container-page py-8 sm:py-12">
        <div className="mx-auto max-w-3xl space-y-8">
          <p role="note" className="flex items-start gap-3 rounded-md border border-brass/50 bg-brass-soft p-4 text-sm text-sand-700">
            <FileWarning className="mt-0.5 size-5 shrink-0" aria-hidden />
            <span><strong>Draft for review — not yet in effect.</strong> This page describes how the current preview works. It has not been reviewed by a lawyer, and the items marked “to be confirmed” must be decided before launch.</span>
          </p>

          {sections.map((s) => (
            <section key={s.title}>
              <h2 className="text-2xl font-semibold text-olive-950">{s.title}</h2>
              {s.body?.map((p) => <p key={p} className="mt-3 leading-relaxed text-foreground/85">{p}</p>)}
              {s.list && (
                <ul className="mt-3 list-disc space-y-1.5 pl-5 leading-relaxed text-foreground/85 marker:text-olive-600">
                  {s.list.map((item) => <li key={item}>{item}</li>)}
                </ul>
              )}
              {s.toConfirm && (
                <div className="mt-3 rounded-md border border-dashed border-sand-400 bg-sand-100 p-3 text-sm">
                  <p className="font-semibold text-olive-950">To be confirmed</p>
                  <ul className="mt-1 list-disc pl-5 text-muted-foreground">
                    {s.toConfirm.map((item) => <li key={item}>{item}</li>)}
                  </ul>
                </div>
              )}
            </section>
          ))}

          <p className="border-t border-sand-200 pt-6 text-sm text-muted-foreground">
            Questions? Email <a href={`mailto:${siteConfig.contact.email}`} className="font-semibold text-olive-700 underline underline-offset-2">{siteConfig.contact.email}</a>. See also our{" "}
            <Link href={other.href} className="font-semibold text-olive-700 underline underline-offset-2">{other.label}</Link>.
          </p>
        </div>
      </div>
    </>
  );
}
