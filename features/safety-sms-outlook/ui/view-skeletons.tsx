import { safetyCardClassName } from "@/entities/safety";
import { cn } from "@/shared/lib/cn";
import { Skeleton } from "@/shared/ui/components/skeleton";

/**
 * Each view's loading shape, drawn in the view's own frame (white panels 4px
 * apart on the secondary background) with its sections at their real sizes,
 * so nothing moves when the data arrives. Used while a view's chunk loads and
 * while its first request is in flight.
 */
const Frame = ({ children }: { children: React.ReactNode }) => (
  <div
    aria-busy
    aria-label="Loading"
    className="flex min-h-0 flex-1 flex-col gap-1 bg-surface-secondary pt-1"
  >
    {children}
  </div>
);

const Panel = ({ className, children }: { className?: string; children: React.ReactNode }) => (
  <div className={cn("shrink-0 bg-surface p-3", className)}>{children}</div>
);

/** The scenario row: a label and two stepper pills. */
const ScenarioRow = () => (
  <div className="flex items-center gap-2">
    <Skeleton className="h-4 w-16" />
    <Skeleton className="h-10 w-[230px] rounded-lg" />
    <Skeleton className="h-10 w-[250px] rounded-lg" />
  </div>
);

/** A row of figures in one bordered strip (the 24-month counts, the crash counts). */
const FigureStrip = ({ cells }: { cells: number }) => (
  <div className="flex rounded-xl border border-line">
    {Array.from({ length: cells }, (_, i) => (
      <div key={i} className="flex flex-1 flex-col gap-1.5 border-line px-4 py-2.5 [&+&]:border-l">
        <Skeleton className="h-3 w-24" />
        <Skeleton className="h-5 w-12" />
        <Skeleton className="h-3 w-28" />
      </div>
    ))}
  </div>
);

/** One BASIC card: name + status, the percentile and its bar, the direction line. */
const BasicCardSkeleton = () => (
  <div className={cn(safetyCardClassName, "flex flex-col gap-3 px-4 py-3.5")}>
    <div className="flex items-center justify-between">
      <Skeleton className="h-4 w-32" />
      <Skeleton className="h-[22px] w-24 rounded-full" />
    </div>
    <Skeleton className="h-8 w-28" />
    <Skeleton className="h-1.5 w-full rounded-full" />
    <Skeleton className="h-4 w-44" />
  </div>
);

export function OverviewSkeleton() {
  return (
    <Frame>
      <Panel className="flex flex-col gap-3">
        <Skeleton className="h-[62px] w-full rounded-xl" />
        <Skeleton className="h-4 w-[560px] max-w-full" />
        <FigureStrip cells={5} />
      </Panel>
      <Panel className="flex flex-1 flex-col gap-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex flex-col gap-1.5">
            <Skeleton className="h-5 w-40" />
            <Skeleton className="h-4 w-[520px] max-w-full" />
          </div>
          <ScenarioRow />
        </div>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {Array.from({ length: 7 }, (_, i) => (
            <BasicCardSkeleton key={i} />
          ))}
        </div>
      </Panel>
    </Frame>
  );
}

/** The grid's own look: toolbar, header row, body rows. */
export const TableSkeleton = ({ rows = 8 }: { rows?: number }) => (
  <div className="flex flex-col gap-2">
    <div className="flex items-center justify-between">
      <Skeleton className="h-9 w-32 rounded-[10px]" />
      <Skeleton className="h-9 w-36 rounded-[10px]" />
    </div>
    <div className="overflow-hidden rounded-xl border border-line">
      <div className="flex gap-6 border-b border-line bg-surface-secondary px-3 py-3">
        {[80, 110, 50, 70, 160, 80, 90].map((w, i) => (
          <Skeleton key={i} className="h-4" style={{ width: w }} />
        ))}
      </div>
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex gap-6 border-b border-line px-3 py-3 last:border-b-0">
          {[80, 110, 50, 70, 160, 80, 90].map((w, j) => (
            <Skeleton key={j} className="h-4" style={{ width: w }} />
          ))}
        </div>
      ))}
    </div>
  </div>
);

export function RecordsSkeleton() {
  return (
    <Frame>
      <Panel className="flex flex-1 flex-col gap-3">
        <Skeleton className="h-10 w-[530px] max-w-full rounded-[14px]" />
        <TableSkeleton />
      </Panel>
    </Frame>
  );
}

export function MonthlySkeleton() {
  return (
    <Frame>
      <Panel className="flex flex-wrap items-center justify-between gap-3">
        <Skeleton className="h-4 w-[460px] max-w-full" />
        <ScenarioRow />
      </Panel>
      <Panel className="flex flex-col gap-2.5">
        <div className="flex justify-between">
          <Skeleton className="h-5 w-40" />
          <Skeleton className="h-4 w-[420px] max-w-full" />
        </div>
        <Skeleton className="h-[290px] w-full rounded-xl" />
      </Panel>
      <Panel className="flex flex-1 flex-col gap-4 xl:flex-row xl:items-start">
        <div className="flex min-w-0 flex-1 flex-col gap-3">
          <Skeleton className="h-5 w-48" />
          <div className="flex flex-col divide-y divide-line rounded-xl border border-line">
            {Array.from({ length: 6 }, (_, i) => (
              <div key={i} className="flex items-center gap-3 px-4 py-3">
                <Skeleton className="h-4 w-20" />
                <Skeleton className="h-[22px] w-32 rounded-full" />
                <Skeleton className="h-[22px] w-24 rounded-full" />
                <Skeleton className="h-[22px] w-20 rounded-full" />
              </div>
            ))}
          </div>
        </div>
        <Skeleton className="h-[360px] w-full rounded-xl xl:w-[320px]" />
      </Panel>
    </Frame>
  );
}
