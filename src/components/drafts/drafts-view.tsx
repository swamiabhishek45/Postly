"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { FileText, PenLine, Search } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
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
import { useApp } from "@/components/providers/app-provider";
import { PageContainer, PageHeader } from "@/components/layout/page-header";
import { EmptyState, ErrorState } from "@/components/shared/empty-state";
import { useResource } from "@/hooks/use-resource";
import { errorMessage } from "@/lib/api/client";
import type { DraftSummary } from "@/types";
import { DraftCard } from "./draft-card";

const FILTERS = [
  { value: "all", label: "All" },
  { value: "draft", label: "In progress" },
  { value: "scheduled", label: "Scheduled" },
] as const;

export function DraftsView() {
  const { store, config } = useApp();
  const router = useRouter();
  const drafts = useResource(() => store.listDrafts(), [store]);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<(typeof FILTERS)[number]["value"]>("all");
  const [pendingDelete, setPendingDelete] = useState<DraftSummary | null>(null);
  const [deleting, setDeleting] = useState(false);

  // Published posts leave the drafts list; they live on the Published Posts page.
  const unpublished = useMemo(() => (drafts.data ?? []).filter((d) => d.status !== "published"), [drafts.data]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return unpublished.filter((d) => {
      if (filter === "scheduled" ? d.status !== "scheduled" && d.status !== "publishing" : filter !== "all" && d.status !== filter) return false;
      if (!q) return true;
      return [d.title, d.eventName, d.finalContent, d.formData.experience.whatHappened].some((v) => v.toLowerCase().includes(q));
    });
  }, [unpublished, query, filter]);

  const duplicate = async (draft: DraftSummary) => {
    try {
      const copy = await store.duplicateDraft(draft.id);
      const { images, ...summary } = copy;
      drafts.setData((list) => [{ ...summary, imageCount: images.length }, ...(list ?? [])]);
      toast.success("Draft duplicated", {
        action: { label: "Open", onClick: () => router.push(`/create?draft=${copy.id}`) },
      });
    } catch (error) {
      toast.error(errorMessage(error));
    }
  };

  const confirmDelete = async () => {
    if (!pendingDelete) return;
    setDeleting(true);
    try {
      await store.deleteDraft(pendingDelete.id);
      drafts.setData((list) => list?.filter((d) => d.id !== pendingDelete.id));
      toast.success("Draft deleted");
      setPendingDelete(null);
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <PageContainer>
      <PageHeader
        title="My drafts"
        description={
          config.storage === "local"
            ? "Everything you've saved or generated. Stored in this browser (local mode)."
            : "Everything you've saved or generated, synced to your account."
        }
        actions={
          <Button asChild>
            <Link href="/create">
              <PenLine /> New post
            </Link>
          </Button>
        }
      />

      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1 sm:max-w-xs">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search drafts" className="pl-8" aria-label="Search drafts" />
        </div>
        <div role="radiogroup" aria-label="Filter by status" className="flex w-full rounded-lg border bg-muted/50 p-0.5 sm:w-auto">
          {FILTERS.map((f) => (
            <button
              key={f.value}
              type="button"
              role="radio"
              aria-checked={filter === f.value}
              onClick={() => setFilter(f.value)}
              className={cn(
                "h-8 min-w-0 flex-1 truncate rounded-md px-1.5 text-[13px] transition-colors sm:h-7 sm:flex-none sm:px-3",
                filter === f.value ? "bg-background font-medium shadow-sm" : "text-muted-foreground hover:text-foreground",
              )}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {drafts.loading ? (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-44 rounded-xl" />
          ))}
        </div>
      ) : drafts.error ? (
        <ErrorState message={drafts.error} onRetry={drafts.reload} />
      ) : unpublished.length === 0 ? (
        <EmptyState
          icon={FileText}
          title="No drafts yet"
          description="Start a post and save it, or generate variations. They're saved automatically."
          action={
            <Button size="sm" asChild>
              <Link href="/create">Create a post</Link>
            </Button>
          }
        />
      ) : visible.length === 0 ? (
        <EmptyState icon={Search} title="No matching drafts" description="Try a different search or filter." />
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {visible.map((draft) => (
            <DraftCard key={draft.id} draft={draft} onDuplicate={duplicate} onDelete={setPendingDelete} />
          ))}
        </div>
      )}

      <AlertDialog open={pendingDelete !== null} onOpenChange={(open) => !open && !deleting && setPendingDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete “{pendingDelete?.title}”?</AlertDialogTitle>
            <AlertDialogDescription>
              The draft, its generated variations and photos will be removed. Published posts on LinkedIn aren&apos;t affected.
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
              {deleting ? "Deleting…" : "Delete draft"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </PageContainer>
  );
}
