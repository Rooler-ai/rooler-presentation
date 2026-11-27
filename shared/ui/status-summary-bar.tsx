import { cn } from "@/shared/lib/cn";

import { TableStatusDot } from "./table-cells";

export interface StatusSummaryChip {
  key: string;
  label: string;
  /** Dot colour — the status config's hex, as the grid's status cell. */
  color: string;
  /** `null` while the figure is still being counted. */
  value: number | null;
}

export interface StatusSummaryBarProps {
  /** Rows in the whole filtered set; `null` / `undefined` while unknown. */
  total: number | null | undefined;
  chips: StatusSummaryChip[];
  isLoading?: boolean;
  className?: string;
}

/**
 * Status roll-up under a list grid — "Total: 42 · ● Available: 30 · ● In use:
 * 12": the unboxed inline strip of the loads and trailers boards, lifted so
 * every board draws the same one. Every figure covers the whole filtered set,
 * never a tally of the loaded rows: feed it the board's `/summary` endpoint.
 */
export function StatusSummaryBar({
  total,
  chips,
  isLoading = false,
  className,
}: StatusSummaryBarProps) {
  return (
    <div
      className={cn(
        "flex w-full shrink-0 flex-wrap items-center gap-x-4 gap-y-2 text-sm text-label-secondary",
        className,
      )}
    >
      <div className="flex shrink-0 items-center gap-2">
        <span className="text-label-tertiary">Total:</span>
        {total == null ? (
          <Placeholder isLoading={isLoading} />
        ) : (
          <span className="font-semibold text-label">{total}</span>
        )}
      </div>

      {chips.map((chip) => (
        <div key={chip.key} className="flex shrink-0 items-center gap-2">
          <TableStatusDot color={chip.color} />
          <span className="text-label-tertiary">{chip.label}:</span>
          {chip.value == null ? (
            <Placeholder isLoading={isLoading} />
          ) : (
            <span className="font-semibold text-label">{chip.value}</span>
          )}
        </div>
      ))}
    </div>
  );
}

const Placeholder = ({ isLoading }: { isLoading: boolean }) => (
  <span
    aria-hidden="true"
    className={cn("h-4 w-8 rounded bg-line", isLoading && "animate-pulse")}
  />
);
