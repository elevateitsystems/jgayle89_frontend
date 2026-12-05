import type { Metadata } from "next";
import { CheckoutReturn } from "@/components/membership/checkout-return";

export const metadata: Metadata = { title: "Checkout cancelled", robots: { index: false } };

export default function Page() {
  return <CheckoutReturn result="cancelled" />;
}
