"use client";

import { useEffect } from "react";
import Link from "next/link";
import { ErrorState } from "@/components/shared/empty-state";
import { buttonVariants } from "@/components/ui/button";

/** A failing page shows this inside the dashboard shell, so the sidebar stays usable. */
export function SectionError({ error, reset, home }: { error: Error; reset: () => void; home: string }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <div className="flex flex-col items-center">
      <ErrorState onRetry={reset} className="w-full" />
      <Link href={home} className={`${buttonVariants({ variant: "ghost" })} mt-4`}>Back to overview</Link>
    </div>
  );
}
