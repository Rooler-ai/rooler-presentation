import type { ReactNode } from "react";

/**
 * What an employer's form left behind (Figma 5602:84782): a 16px-radius strip
 * on the card surface, a cell per fact — the label (12/18 secondary) over the
 * value (14/20) — side by side from 512px, stacked below.
 */
export function PevResultStrip({ cells }: { cells: { label: string; value: ReactNode }[] }) {
  return (
    <dl className="flex flex-col divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface-card @lg:flex-row @lg:divide-x @lg:divide-y-0">
      {cells.map((cell) => (
        <div key={cell.label} className="flex min-w-0 flex-1 flex-col justify-center gap-0.5 p-3">
          <dt className="text-xs/4.5 font-medium text-label-secondary">{cell.label}</dt>
          <dd className="text-sm/5 font-medium break-words text-label">{cell.value || "—"}</dd>
        </div>
      ))}
    </dl>
  );
}
