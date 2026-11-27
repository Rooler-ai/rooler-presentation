"use client";

import { LoadLinesSection } from "./load-lines-section";
import { ChargeLinesSection } from "./charge-lines-section";
import { PayLinesSection } from "./pay-lines-section";
import { DriverBalancesSection } from "./driver-balances-section";
import type { SettlementLineSectionProps } from "./types";

/** The section's name as the left part of its toolbar — 18px, with the row count. */
function SummaryHeading({ title, count }: { title: string; count: number }) {
  return (
    <h2 className="flex shrink-0 items-center gap-2 text-lg/6 font-semibold text-label">
      {title}
      <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-surface-card px-1.5 text-xs font-semibold text-label tabular-nums">
        {count}
      </span>
    </h2>
  );
}

export interface SettlementSummaryTabProps extends SettlementLineSectionProps {
  /** Row counts, as the tab strip shows them — same cached queries, no extra requests. */
  counts: { trips: number; charges: number; pays: number; balances: number };
}

/**
 * The settlement's default tab: the four money tables one under another —
 * Trips, Charges, Pay, Balances — each named at the left of its own toolbar, so the whole
 * settlement reads on one screen without switching tabs. The blocks ARE the
 * per-tab sections (same components, same queries, same add / edit / delete),
 * not copies: a change made here is the change the tab would make.
 */
export function SettlementSummaryTab({ counts, ...props }: SettlementSummaryTabProps) {
  return (
    <div className="flex flex-col gap-6 pt-3">
      <LoadLinesSection
        {...props}
        uncapped
        heading={<SummaryHeading title="Trips" count={counts.trips} />}
      />
      <ChargeLinesSection
        {...props}
        uncapped
        heading={<SummaryHeading title="Charges" count={counts.charges} />}
      />
      <PayLinesSection
        {...props}
        uncapped
        heading={<SummaryHeading title="Pay" count={counts.pays} />}
      />
      <DriverBalancesSection
        {...props}
        uncapped
        heading={<SummaryHeading title="Balances" count={counts.balances} />}
      />
    </div>
  );
}
