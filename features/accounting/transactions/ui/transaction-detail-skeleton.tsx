import { Skeleton } from "@/shared/ui/components/skeleton";

/**
 * Placeholder for `TransactionDetailView` while the detail request is in flight.
 * It mirrors that view's chrome — 54px header, the 3-up info grid, the two
 * Note/Files columns and the footer — so the dialog keeps its size and nothing
 * shifts when the data lands.
 */
export function TransactionDetailSkeleton() {
  return (
    <div className="flex max-h-[calc(100vh-4rem)] w-full flex-col" aria-busy="true" role="status">
      <span className="sr-only">Loading transaction…</span>

      <div className="flex h-[54px] shrink-0 items-center justify-between border-b border-line px-4">
        <Skeleton className="h-6 w-40" />
        <Skeleton className="h-5 w-14" />
      </div>

      <div className="flex min-h-0 flex-1 flex-col">
        <div className="flex flex-col gap-2 border-b border-line p-4">
          <div className="grid grid-cols-1 gap-2 md:grid-cols-3">
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="flex flex-col gap-3 rounded-[12px] border border-line p-3">
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-4 w-2/3" />
              </div>
            ))}
          </div>
          <div className="grid grid-cols-1 gap-2 md:grid-cols-[277px_1fr]">
            <Skeleton className="h-12 w-full rounded-[12px]" />
            <Skeleton className="h-12 w-full rounded-[12px]" />
          </div>
        </div>

        <div className="flex flex-col md:h-[466px] md:flex-row">
          {["Note", "Files"].map((column, i) => (
            <div
              key={column}
              className={`flex min-w-0 flex-1 flex-col gap-2 border-b border-line p-4 ${
                i === 1 ? "md:border-l" : ""
              }`}
            >
              <Skeleton className="h-7 w-20" />
              <Skeleton className="min-h-[280px] flex-1 rounded-[12px] md:min-h-0" />
            </div>
          ))}
        </div>
      </div>

      <div className="flex shrink-0 items-center justify-end p-4">
        <Skeleton className="h-9 w-[100px] rounded-[12px]" />
      </div>
    </div>
  );
}
