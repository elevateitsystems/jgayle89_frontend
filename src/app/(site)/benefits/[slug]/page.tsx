import type { Metadata } from "next";
import { BenefitDetailBySlug } from "@/components/benefits/benefit-detail";
import { benefits } from "@/data/benefits";
import { FeatureGate } from "@/components/features/feature-gate";
export function generateStaticParams() {
  return benefits.map((b) => ({ slug: b.slug }));
}

export async function generateMetadata({ params }: PageProps<"/benefits/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const b = benefits.find((x) => x.slug === slug);
  return b ? { title: b.title, description: b.summary } : { title: "Benefit", robots: { index: false } };
}

export default async function BenefitPage({ params }: PageProps<"/benefits/[slug]">) {
  const { slug } = await params;
  // Staff-added programs aren't in the static list, so the client resolves them from the live catalogue.
  return (
    <FeatureGate feature="benefits">
      <BenefitDetailBySlug slug={slug} initial={benefits.find((x) => x.slug === slug)} />
    </FeatureGate>
  );
}
