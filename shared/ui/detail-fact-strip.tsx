import type { ReactNode } from "react";

import { cn } from "@/shared/lib/cn";

export interface DetailFact {
  label: string;
  value: ReactNode;
}

export interface DetailFactStripProps {
  items: DetailFact[];
  /**
   * `nowrap` (default) keeps every value on one line and truncates it — the
   * facts row. `wrap` lets a value run to several lines — the one-cell
   * Description strip.
   */
  mode?: "nowrap" | "wrap";
  className?: string;
}

/**
 * The design-refresh "Tapcard" (Figma 3377:75977): one bordered strip on the
 * secondary background, split into equal cells by vertical rules, each a
 * 14px/20 medium tertiary label over a 14px/22 semibold value. Sits under a detail page's
 * header as the record's at-a-glance facts (status, priority, owner, dates…).
 * Below `lg` the cells wrap two per row instead of squeezing.
 */
export function DetailFactStrip({ items, mode = "nowrap", className }: DetailFactStripProps) {
  return (
    <dl
      className={cn(
        "grid grid-cols-2 overflow-hidden rounded-xl border border-line bg-surface-secondary text-sm",
        "lg:flex lg:items-stretch",
        className,
      )}
    >
      {items.map(({ label, value }) => (
        <div
          key={label}
          className={cn(
            "flex min-w-px flex-col gap-0.5 border-line px-4 py-3",
            // Rules between cells: every cell but the row's last on the grid,
            // every cell but the strip's last once it is one flex row.
            "border-r odd:border-r even:border-r-0 lg:flex-1 lg:border-r lg:last:border-r-0",
            "[&:nth-last-child(-n+2)]:border-b-0 border-b lg:border-b-0",
          )}
        >
          <dt className="text-sm/5 font-medium text-label-tertiary">{label}</dt>
          <dd
            className={cn(
              "text-sm/[22px] font-semibold text-label",
              mode === "nowrap" ? "truncate" : "whitespace-pre-wrap",
            )}
          >
            {value}
          </dd>
        </div>
      ))}
    </dl>
  );
}
