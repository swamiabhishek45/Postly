import { Skeleton } from "@/components/ui/skeleton";
import { Logo } from "./logo";

export function AppShellSkeleton() {
  return (
    <div className="flex min-h-dvh" aria-busy="true">
      <aside className="hidden w-60 shrink-0 flex-col gap-2 border-r bg-sidebar px-3 py-4 lg:flex">
        <div className="mb-6 px-1.5">
          <Logo />
        </div>
        {Array.from({ length: 6 }, (_, i) => (
          <Skeleton key={i} className="h-7 w-full" />
        ))}
      </aside>
      <div className="flex-1 space-y-4 px-4 py-10 sm:px-6 lg:px-10">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-4 w-96 max-w-full" />
        <Skeleton className="h-48 w-full max-w-4xl" />
      </div>
    </div>
  );
}
