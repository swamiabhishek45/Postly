"use client";

import { Link2, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useApp } from "@/components/providers/app-provider";
import { useConnectLinkedIn } from "@/hooks/use-connect-linkedin";
import { LinkedInLogo } from "@/components/shared/linkedin-logo";
import { errorMessage } from "@/lib/api/client";

export function LinkedInCard() {
  const { linkedin } = useApp();
  const { connect, connecting } = useConnectLinkedIn();

  const start = async () => {
    try {
      await connect("/settings#linkedin");
    } catch (error) {
      toast.error(errorMessage(error, "Couldn't start connecting LinkedIn. Please try again."));
    }
  };

  const connectButton = (label: string) => (
    <Button onClick={() => void start()} disabled={connecting}>
      {connecting ? <Loader2 className="animate-spin" /> : <Link2 />} {label}
    </Button>
  );

  return (
    <section id="linkedin" className="scroll-mt-24 rounded-xl border bg-card">
      <header className="flex items-start justify-between gap-3 border-b px-5 py-4 sm:px-6">
        <div>
          <h2 className="text-[15px] font-semibold">LinkedIn</h2>
          <p className="mt-0.5 text-sm text-muted-foreground">Publish posts directly with the LinkedIn account you sign in with.</p>
        </div>
        {linkedin ? (
          linkedin.connected ? (
            <Badge className="bg-success/10 text-success hover:bg-success/10">Connected</Badge>
          ) : linkedin.needsReconnect ? (
            <Badge className="bg-warning/10 text-warning hover:bg-warning/10">Needs permission</Badge>
          ) : !linkedin.configured ? (
            <Badge variant="secondary">Not configured</Badge>
          ) : (
            <Badge variant="outline">Not connected</Badge>
          )
        ) : null}
      </header>

      <div className="px-5 py-5 sm:px-6">
        {!linkedin ? (
          <Skeleton className="h-12 w-full" />
        ) : !linkedin.configured ? (
          <p className="text-sm">
            The server is missing <span className="font-mono text-xs break-all">{linkedin.missing.join(", ")}</span>. Until it&apos;s set, publishing
            runs as a clearly labelled simulation and nothing is posted. See the README for setup.
          </p>
        ) : linkedin.connected && linkedin.profile ? (
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <span className="relative shrink-0">
                {linkedin.profile.picture ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={linkedin.profile.picture} alt="" className="size-10 rounded-full" />
                ) : (
                  <div className="size-10 rounded-full bg-muted" />
                )}
                <LinkedInLogo title="Connected with LinkedIn" className="absolute -right-1 -bottom-1 size-[18px] rounded-[4px] ring-2 ring-card" />
              </span>
              <div className="text-sm">
                <p className="font-medium">{linkedin.profile.name}</p>
                <p className="text-xs text-muted-foreground">
                  {linkedin.profile.email ? `${linkedin.profile.email} · ` : ""}
                  To disconnect, open your account menu → Manage account.
                </p>
              </div>
            </div>
            {connectButton("Reconnect")}
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-4">
            <p className="max-w-prose text-sm text-muted-foreground">
              {linkedin.needsReconnect
                ? "Your LinkedIn account is linked, but the app doesn't have permission to post yet. Reconnect to grant it."
                : "We request permission to read your basic profile and post on your behalf. You always confirm before anything is published."}
            </p>
            {connectButton(linkedin.needsReconnect ? "Reconnect LinkedIn" : "Connect LinkedIn")}
          </div>
        )}
      </div>
    </section>
  );
}
