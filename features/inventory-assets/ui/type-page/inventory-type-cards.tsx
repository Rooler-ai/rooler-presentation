import { formatMoney } from "@/shared/lib/format";
import { Skeleton } from "@/shared/ui/components/skeleton";

import type { InventoryTypeSummary } from "../../model/summary";

/**
 * The strip under the type page's header (Figma 6614:147401): four 232×70
 * cards on the secondary background — the frame's "Text / 11" are placeholders;
 * these read the type's figures: every piece, how many are out, how many sit
 * in stock, and what they are worth.
 */
export function InventoryTypeCards({
  summary,
  isLoading = false,
  isError = false,
}: {
  summary: InventoryTypeSummary | null;
  isLoading?: boolean;
  /** The figures could not be read: the cards say so with a dash, never a zero. */
  isError?: boolean;
}) {
  const figure = (value: string) => (isError ? "—" : value);
  const cards = [
    { label: "Total", value: figure(summary ? String(summary.total) : "0") },
    { label: "Assigned", value: figure(summary ? String(summary.inUse) : "0") },
    { label: "In stock", value: figure(summary ? String(summary.inStock) : "0") },
    { label: "Value", value: figure(formatMoney(summary?.value ?? 0)) },
  ];
  return (
    <div className="flex flex-wrap items-center gap-2 border-b border-line bg-surface px-4 py-3">
      {cards.map((card) => (
        <div
          key={card.label}
          className="flex h-[70px] w-[232px] flex-col rounded-xl border border-line bg-surface-secondary p-3"
        >
          <span className="text-base/6 font-semibold text-label">{card.label}</span>
          {isLoading ? (
            <Skeleton className="mt-1 h-4 w-12" />
          ) : (
            <span className="text-sm/[22px] font-medium text-label-secondary tabular-nums">
              {card.value}
            </span>
          )}
        </div>
      ))}
    </div>
  );
}
