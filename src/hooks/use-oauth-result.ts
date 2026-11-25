"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { useApp } from "@/components/providers/app-provider";

/**
 * After LinkedIn sends the user back with ?linkedin=returned, checks whether the
 * connection worked, shows a toast once, and cleans the URL.
 * Returns "connected" or "failed" once known.
 */
export function useOAuthResult() {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const { refreshLinkedIn } = useApp();
  const handled = useRef(false);
  const [result, setResult] = useState<"connected" | "failed" | null>(null);

  useEffect(() => {
    if (params.get("linkedin") !== "returned" || handled.current) return;
    handled.current = true;

    void refreshLinkedIn().then((status) => {
      if (status.connected) toast.success("LinkedIn connected");
      else toast.error("LinkedIn didn't grant permission to post. Try connecting again.");
      setResult(status.connected ? "connected" : "failed");
    });

    const next = new URLSearchParams(params.toString());
    next.delete("linkedin");
    const query = next.toString();
    router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
  }, [params, pathname, router, refreshLinkedIn]);

  return result;
}
