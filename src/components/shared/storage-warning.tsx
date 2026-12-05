"use client";

import { useEffect } from "react";
import { toast } from "sonner";
import { STORAGE_ERROR_EVENT } from "@/lib/demo-store";

/** Without this, a full or blocked browser storage would look like a successful save. */
export function StorageWarning() {
  useEffect(() => {
    const warn = () =>
      toast.error("This change wasn't saved", {
        id: "storage-error",
        description: "Your browser's storage is full or blocked. The change will be lost when you reload.",
        duration: 10000,
      });
    window.addEventListener(STORAGE_ERROR_EVENT, warn);
    return () => window.removeEventListener(STORAGE_ERROR_EVENT, warn);
  }, []);
  return null;
}
