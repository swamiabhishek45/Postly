"use client";

import { useState } from "react";
import { Link2, Loader2, Unlink } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { useApp } from "@/components/providers/app-provider";
import { apiFetch, errorMessage } from "@/lib/api/client";

export function LinkedInCard() {
  const { linkedin, refreshLinkedIn } = useApp();
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);

  const disconnect = async () => {
    setBusy(true);
    try {
      await apiFetch("/api/auth/linkedin/disconnect", { method: "POST" });
      await refreshLinkedIn();
      toast.success("LinkedIn disconnected");
      setConfirm(false);
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  return (
    <section id="linkedin" className="scroll-mt-24 rounded-xl border bg-card">
      <header className="flex items-start justify-between gap-3 border-b px-5 py-4 sm:px-6">
        <div>
          <h2 className="text-[15px] font-semibold">LinkedIn</h2>
          <p className="mt-0.5 text-sm text-muted-foreground">Connect your account to publish posts directly.</p>
        </div>
        {linkedin ? (
          linkedin.connected ? (
            <Badge className="bg-success/10 text-success hover:bg-success/10">Connected</Badge>
          ) : linkedin.expired ? (
            <Badge className="bg-warning/10 text-warning hover:bg-warning/10">Expired</Badge>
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
          <div className="space-y-2 text-sm">
            <p>
              The server is missing <span className="font-mono text-xs">{linkedin.missing.join(", ")}</span>. Until these are set,
              publishing runs as a clearly labelled simulation and nothing is posted.
            </p>
            <p className="text-muted-foreground">
              Create an app at developer.linkedin.com, add the <em>Sign In with LinkedIn using OpenID Connect</em> and{" "}
              <em>Share on LinkedIn</em> products, and set the redirect URL to <span className="font-mono text-xs">/api/auth/linkedin/callback</span> on
              your domain. See the README for details.
            </p>
          </div>
        ) : linkedin.connected && linkedin.profile ? (
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              {linkedin.profile.picture ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={linkedin.profile.picture} alt="" className="size-10 rounded-full" />
              ) : (
                <div className="size-10 rounded-full bg-muted" />
              )}
              <div className="text-sm">
                <p className="font-medium">{linkedin.profile.name}</p>
                <p className="text-xs text-muted-foreground">
                  {linkedin.profile.email ? `${linkedin.profile.email} · ` : ""}
                  {linkedin.expiresAt ? `access until ${new Date(linkedin.expiresAt).toLocaleDateString()}` : null}
                </p>
              </div>
            </div>
            <Button variant="outline" onClick={() => setConfirm(true)}>
              <Unlink /> Disconnect
            </Button>
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-4">
            <p className="text-sm text-muted-foreground">
              {linkedin.expired
                ? "Your connection expired. Reconnect to keep publishing."
                : "We request permission to read your basic profile and post on your behalf. You always confirm before anything is published."}
            </p>
            <Button asChild>
              <a href="/api/auth/linkedin?returnTo=/settings">
                <Link2 /> {linkedin.expired ? "Reconnect LinkedIn" : "Connect LinkedIn"}
              </a>
            </Button>
          </div>
        )}
      </div>

      <AlertDialog open={confirm} onOpenChange={(open) => !busy && setConfirm(open)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Disconnect LinkedIn?</AlertDialogTitle>
            <AlertDialogDescription>
              Your access token is revoked and deleted from our server. Posts already published stay on LinkedIn.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={busy}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              disabled={busy}
              onClick={(e) => {
                e.preventDefault();
                void disconnect();
              }}
            >
              {busy ? <Loader2 className="animate-spin" /> : null} Disconnect
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}
