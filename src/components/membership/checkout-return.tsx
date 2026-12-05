"use client";

import Link from "next/link";
import { Hourglass, Undo2 } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { useSession } from "@/hooks/use-session";
import { homePathFor } from "@/lib/permissions";
import { cn } from "@/lib/utils";

/**
 * Where Stripe Checkout sends people back (success_url / cancel_url).
 *
 * The "success" return must NEVER claim a payment succeeded: anyone can open this address. Plan, order and
 * campaign status only change when the backend receives Stripe's webhook, so this page says exactly that.
 */
const COPY = {
  success: {
    icon: Hourglass,
    title: "Waiting for payment confirmation",
    body: "If you completed checkout, your plan or order updates once Stripe confirms the payment to us. This page on its own doesn't confirm that anything was paid.",
  },
  cancelled: {
    icon: Undo2,
    title: "Checkout cancelled",
    body: "You left checkout before finishing, so this visit changes nothing on your account. You can try again whenever you're ready.",
  },
} as const;

export function CheckoutReturn({ result }: { result: keyof typeof COPY }) {
  const user = useSession();
  const { icon: Icon, title, body } = COPY[result];
  const billing = user?.userType === "business_owner" ? "/dashboard/payments" : user?.role === "user" ? "/dashboard/membership" : null;
  return (
    <div role="status" className="mx-auto flex max-w-lg flex-col items-center px-4 py-20 text-center sm:py-28">
      <span className="flex size-14 items-center justify-center rounded-full bg-olive-100 text-olive-700"><Icon className="size-7" aria-hidden /></span>
      <h1 className="mt-5 text-2xl font-semibold text-olive-950 sm:text-3xl">{title}</h1>
      <p className="mt-2 text-muted-foreground">{body}</p>
      <p className="mt-3 rounded-md border border-sand-300 bg-sand-100 px-3 py-2 text-xs text-sand-700">Payments aren&apos;t connected in this preview, so no payment has been taken.</p>
      <div className="mt-7 flex flex-col gap-2 sm:flex-row">
        <Link href={billing ?? (user ? homePathFor(user) : "/pricing")} className={cn(buttonVariants({ size: "lg" }))}>
          {billing ? "Check my billing" : user ? "Open dashboard" : "View pricing"}
        </Link>
        <Link href="/" className={cn(buttonVariants({ variant: "outline", size: "lg" }))}>Back to home</Link>
      </div>
    </div>
  );
}
