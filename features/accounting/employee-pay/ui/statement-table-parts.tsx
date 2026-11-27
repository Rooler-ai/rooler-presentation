import type { ReactNode } from "react";

/**
 * Small parts the tables of a statement's page share — the same ones a
 * driver's statement puts around its tables.
 */

/** Leading cell of the totals row: "Total", "3 loads". */
export const FooterLabel = ({ children }: { children: ReactNode }) => (
  <span className="text-label-secondary">{children}</span>
);

/** A figure in the totals row, aligned with the money cells above it. */
export const FooterValue = ({ children }: { children: ReactNode }) => (
  <span className="font-semibold text-label tabular-nums">{children}</span>
);

/**
 * A table's name at the left of its toolbar, with the row count — on the
 * Summary tab, where the tables stand one under another and each needs its
 * name. On its own tab a table is named by the tab.
 */
export function SectionHeading({ title, count }: { title: string; count: number }) {
  return (
    <h2 className="flex shrink-0 items-center gap-2 text-lg/6 font-semibold text-label">
      {title}
      <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-surface-card px-1.5 text-xs font-semibold text-label tabular-nums">
        {count}
      </span>
    </h2>
  );
}
