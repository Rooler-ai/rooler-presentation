import { Skeleton } from "@/shared/ui/components/skeleton";

/** Shared loading placeholder for `/edi` and the tabbed workspace — shown before we know which screen to render. */
export function EdiLoadingSkeleton() {
  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-6 py-12">
      <div className="flex flex-col items-center gap-2">
        <Skeleton className="h-6 w-64" />
        <Skeleton className="h-4 w-80" />
      </div>
      <div className="flex flex-col gap-4 rounded-xl border border-line p-6">
        <Skeleton className="h-9 w-full" />
        <Skeleton className="h-9 w-full" />
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-9 w-32" />
      </div>
    </div>
  );
}
