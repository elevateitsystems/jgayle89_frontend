import type { Metadata } from "next";
import { LegalPage } from "@/components/legal/legal-page";

export const metadata: Metadata = {
  title: "Terms of Use (draft)",
  description: "Draft terms of use for Mission: SITREP, pending review.",
  robots: { index: false },
};

export default function TermsPage() {
  return (
    <LegalPage
      title="Terms of Use"
      intro="The ground rules for using the Mission: SITREP directory and member features."
      other={{ href: "/privacy", label: "Privacy Policy" }}
      sections={[
        {
          title: "In this preview",
          body: ["All businesses, events, offers, ratings and contact details are fictional sample data. Nothing here should be relied on, and no purchase or payment can be completed."],
        },
        {
          title: "Directory listings and badges",
          list: [
            "Listing changes requested by business owners are reviewed by staff before they appear.",
            "Badges describe what the badge's own criteria say and are not a guarantee of quality, licensing or workmanship.",
            "Paid placements are labelled “Sponsored” or “Advertisement”.",
          ],
          toConfirm: ["Who is eligible to be listed, and when a listing or badge can be removed."],
        },
        {
          title: "Benefits and resource information",
          body: ["Benefit and resource summaries help you find programs that may be relevant. The official source decides who qualifies, and you should confirm details there before acting."],
        },
        {
          title: "Memberships and purchases",
          list: ["Public business search and essential community resources are free.", "Membership plans and additional services are shown with prices; payment is not yet available."],
          toConfirm: ["Billing, renewal, cancellation and refund terms."],
        },
        {
          title: "Your content",
          list: ["Reviews, photos and documents you submit must be yours to share and must be honest and lawful."],
          toConfirm: ["Moderation rules, content licence, liability limits and governing law."],
        },
      ]}
    />
  );
}
