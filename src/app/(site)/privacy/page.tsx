import type { Metadata } from "next";
import { LegalPage } from "@/components/legal/legal-page";

export const metadata: Metadata = {
  title: "Privacy Policy (draft)",
  description: "Draft privacy policy for Mission: SITREP, pending review.",
  robots: { index: false },
};

export default function PrivacyPage() {
  return (
    <LegalPage
      title="Privacy Policy"
      intro="What information Mission: SITREP asks for, why, and the choices you have."
      other={{ href: "/terms", label: "Terms of Use" }}
      sections={[
        {
          title: "In this preview",
          body: ["This preview has no server database. Anything you enter is stored only in your own browser, using sample accounts, and can be cleared by clearing this site's data. No emails are sent and no payments are taken."],
        },
        {
          title: "Information the site asks for",
          list: [
            "Account details: name, email address and account type.",
            "Military service, if you tell us: branch, service status, service dates, and whether you are a disabled veteran, combat veteran or Purple Heart recipient.",
            "First responder status and category, if you tell us.",
            "Location: city, state and ZIP code. Near Me search asks for your current location only when you choose it.",
            "Date of birth (optional) and whether you want birthday messages.",
            "Things you do on the site: saved businesses, reviews, appointment requests, purchases and uploaded documents or photos.",
          ],
        },
        {
          title: "How the information is used",
          list: [
            "To run your account and membership and show features meant for you.",
            "To handle your appointment requests, listing changes and badge verification.",
            "Staff access is limited by role. Dates of birth and internal badges are shown only to staff who are given that permission.",
          ],
          toConfirm: ["Legal basis for processing military, first responder and date-of-birth information.", "Whether information is shared with any partner, and which."],
        },
        {
          title: "Services we expect to rely on",
          list: ["Maps are loaded from OpenStreetMap, which receives your IP address when a map is shown.", "Payments are planned to be handled by Stripe. Card details would not be entered on this site."],
          toConfirm: ["Hosting, email delivery and analytics providers."],
        },
        {
          title: "Your choices",
          body: ["You can edit your profile details in your account settings, and you can leave optional fields empty."],
          toConfirm: ["How to request a copy or deletion of your data.", "How long records are kept.", "Minimum age to hold an account.", "The legal name and postal address of the organisation responsible."],
        },
      ]}
    />
  );
}
