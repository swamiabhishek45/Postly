"use client";

import Link from "next/link";
import { useState } from "react";
import { Check, Copy, ExternalLink, FileText, Send, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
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
import { useApp, usePublished } from "@/components/providers/app-provider";
import { errorMessage } from "@/lib/api/client";
import { Panel } from "@/components/shared/panel";
import { PageContainer } from "@/components/layout/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { useClipboard } from "@/hooks/use-clipboard";
import { formatDateTime } from "@/lib/format";
import type { PublishedPost } from "@/types";

function StatusBadge({ status }: { status: PublishedPost["status"] }) {
  if (status === "published") return <Badge className="bg-success/10 text-success hover:bg-success/10">Published</Badge>;
  if (status === "simulated") return <Badge variant="secondary">Simulated · not posted</Badge>;
  return <Badge className="bg-destructive/10 text-destructive hover:bg-destructive/10">Failed</Badge>;
}

function PostRow({ post, onDelete }: { post: PublishedPost; onDelete: (post: PublishedPost) => void }) {
  const [expanded, setExpanded] = useState(false);
  const { copied, copy } = useClipboard();

  return (
    <li className="flex flex-col gap-3 px-4 py-4 sm:px-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <StatusBadge status={post.status} />
          <time dateTime={post.publishedAt} className="text-xs text-muted-foreground">
            {formatDateTime(post.publishedAt)}
          </time>
        </div>
        <div className="-ml-2 flex flex-wrap items-center gap-1 sm:ml-0">
          <Button variant="ghost" size="sm" onClick={() => copy(post.content)}>
            {copied ? <Check className="text-success" /> : <Copy />} {copied ? "Copied" : "Copy"}
          </Button>
          {post.draftId ? (
            <Button variant="ghost" size="sm" asChild>
              <Link href={`/create?draft=${post.draftId}`}>
                <FileText /> Draft
              </Link>
            </Button>
          ) : null}
          {post.postUrl ? (
            <Button variant="outline" size="sm" asChild>
              <a href={post.postUrl} target="_blank" rel="noreferrer">
                View on LinkedIn <ExternalLink />
              </a>
            </Button>
          ) : null}
          <Button variant="ghost" size="icon-sm" className="text-muted-foreground hover:text-destructive" onClick={() => onDelete(post)} aria-label="Delete post">
            <Trash2 />
          </Button>
        </div>
      </div>
      {post.error ? <p className="text-xs break-words text-destructive">{post.error}</p> : null}
      <div>
        <p className={cn("text-[13px] leading-5 break-words whitespace-pre-wrap text-foreground/80", !expanded && "line-clamp-3")}>{post.content}</p>
        {post.content.split("\n").length > 3 || post.content.length > 240 ? (
          <button type="button" onClick={() => setExpanded((v) => !v)} className="mt-1 text-xs font-medium text-muted-foreground hover:text-foreground">
            {expanded ? "Show less" : "Show more"}
          </button>
        ) : null}
      </div>
    </li>
  );
}

export function PublishedView() {
  const { published, ready } = usePublished();
  const { store } = useApp();
  const [pendingDelete, setPendingDelete] = useState<PublishedPost | null>(null);
  const [deleting, setDeleting] = useState(false);

  const confirmDelete = async () => {
    if (!pendingDelete) return;
    setDeleting(true);
    try {
      await store.deletePublished(pendingDelete.id);
      toast.success("Post deleted from Postly");
      setPendingDelete(null);
    } catch (error) {
      toast.error(errorMessage(error, "Couldn't delete that post."));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <PageContainer>
      <h1 className="sr-only">Published</h1>
      {!ready ? null : !published.length ? (
        <EmptyState
          icon={Send}
          title="Nothing published yet"
          description="When you publish a post from the editor, it'll show up here with its status."
          action={
            <Button size="sm" asChild>
              <Link href="/create">Create a post</Link>
            </Button>
          }
        />
      ) : (
        <Panel className="app-enter">
          <ul className="divide-y">
            {published.map((post) => (
              <PostRow key={post.id} post={post} onDelete={setPendingDelete} />
            ))}
          </ul>
        </Panel>
      )}

      <AlertDialog open={pendingDelete !== null} onOpenChange={(open) => !open && !deleting && setPendingDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this post from Postly?</AlertDialogTitle>
            <AlertDialogDescription>
              {pendingDelete?.status === "published"
                ? "It's removed from your history here, along with its draft. It stays on LinkedIn; delete it there if you want it gone. This can't be undone."
                : "It's removed from your history here. This can't be undone."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              disabled={deleting}
              onClick={(e) => {
                e.preventDefault();
                void confirmDelete();
              }}
            >
              {deleting ? "Deleting…" : "Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </PageContainer>
  );
}
