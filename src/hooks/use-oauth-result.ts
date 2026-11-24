"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { useApp } from "@/components/providers/app-provider";

/**
 * Reads ?linkedin=connected|cancelled|error|not_configured (set by the OAuth
 * callback), shows a toast once, refreshes connection status and cleans the URL.
 */
export function useOAuthResult() {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const { refreshLinkedIn } = useApp();
  const handled = useRef(false);
  const [result, setResult] = useState<string | null>(null);

  useEffect(() => {
    const status = params.get("linkedin");
    if (!status || handled.current) return;
    handled.current = true;
    const reason = params.get("reason");

    if (status === "connected") toast.success("LinkedIn connected");
    else if (status === "cancelled") toast.info("LinkedIn connection was cancelled.");
    else if (status === "not_configured") toast.error("LinkedIn isn't configured on the server yet.");
    else toast.error(reason ?? "Couldn't connect LinkedIn. Please try again.");

    setResult(status);
    void refreshLinkedIn();

    const next = new URLSearchParams(params.toString());
    next.delete("linkedin");
    next.delete("reason");
    const query = next.toString();
    router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
  }, [params, pathname, router, refreshLinkedIn]);

  return result;
}
