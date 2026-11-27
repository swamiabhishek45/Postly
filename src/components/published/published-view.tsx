"use client";

import Link from "next/link";
import { useState } from "react";
import { Check, Copy, ExternalLink, FileText, Send } from "lucide-react";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { usePublished } from "@/components/providers/app-provider";
import { AppTitle, TitleTile } from "@/components/layout/app-title";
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

function PostRow({ post }: { post: PublishedPost }) {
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
  const live = published.filter((p) => p.status === "published").length;

  return (
    <PageContainer>
      <AppTitle
        lead={
          <>
            {ready && live ? `${live} post${live === 1 ? "" : "s"}` : "Nothing"} out there <TitleTile icon={Send} color="#6dae4f" />
          </>
        }
        rest="Everything you've sent, simulated or tried."
      />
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
              <PostRow key={post.id} post={post} />
            ))}
          </ul>
        </Panel>
      )}
    </PageContainer>
  );
}
