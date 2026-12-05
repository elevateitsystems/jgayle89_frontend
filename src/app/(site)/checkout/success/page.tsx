import type { Metadata } from "next";
import { CheckoutReturn } from "@/components/membership/checkout-return";

export const metadata: Metadata = { title: "Payment confirmation", robots: { index: false } };

export default function Page() {
  return <CheckoutReturn result="success" />;
}
