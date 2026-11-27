"use client";

import { ScopedLink } from "@/shared/ui";
import { IconCheckCircle } from "@/shared/ui/icons";
import { cn } from "@/shared/lib/cn";

import { useTripSettlementQuery } from "../../hooks";
import type { TripSettlementRead } from "../../api/trip";
import type { Load, LoadTrip } from "../../model/types";
import { capitalize } from "./formatters";

/** Terminal AP states — the money is with the driver (green + check); anything
 * else is still in flight (blue, no check), mirroring the Invoice status pill. */
const FINAL_STATUSES = new Set(["settled", "paid"]);

function StatusPill({ status }: { status: string }) {
  const isFinal = FINAL_STATUSES.has(status.toLowerCase());
  return (
    <span
      className={cn(
        "flex h-6 items-center gap-1 rounded-[8px] border border-line bg-surface px-1.5 text-xs font-medium",
        isFinal ? "text-accent-green" : "text-accent-blue",
      )}
    >
      {capitalize(status)}
      {isFinal ? <IconCheckCircle className="h-3.5 w-3.5" /> : null}
    </span>
  );
}

function NumberCell({ label, value, href }: { label: string; value: string | null; href: string }) {
  return (
    <div className="min-w-0 flex-1 px-3 py-3">
      <div className="text-sm font-medium text-label-secondary">{label}</div>
      {value ? (
        <ScopedLink
          href={href}
          className="mt-0.5 block truncate font-medium text-primary hover:underline"
        >
          {value}
        </ScopedLink>
      ) : (
        <div className="mt-0.5 truncate font-medium text-label">—</div>
      )}
    </div>
  );
}

/**
 * "Payroll" card (Figma 986:53544, "AP" there): the driver payroll line(s)
 * this trip's money landed in, from `GET /trips/{uuid}/settlement`. Empty
 * until payroll picks the trip up; a team/relay trip yields one row per
 * driver. Both numbers link into Accounts Payable.
 */
export function ApSummaryCard({
  load,
  trip = load.trip,
}: {
  load: Load;
  /** Trip whose settlement to show; defaults to the load's current trip. */
  trip?: LoadTrip | null;
}) {
  const { data: settlements } = useTripSettlementQuery(trip?.uuid);
  const entries: TripSettlementRead[] = settlements ?? [];
  const first = entries[0];

  // App-relative: `ScopedLink` adds the organization and the selection.
  const runHref = (entry: TripSettlementRead) =>
    `/accounting/accounts-payable/runs/${entry.settlement_uuid}`;

  return (
    <div className="overflow-hidden rounded-xl border border-line">
      <div className="flex h-[52px] items-center justify-between border-b border-line bg-surface-secondary px-3">
        <span className="text-xl/8 font-semibold text-label">Payroll</span>
        {first ? <StatusPill status={first.status} /> : null}
      </div>
      {entries.length === 0 ? (
        <div className="flex divide-x divide-line">
          <NumberCell label="Settlement number" value={null} href="" />
          <NumberCell label="Statement number" value={null} href="" />
        </div>
      ) : (
        entries.map((entry) => (
          <div
            key={entry.statement_uuid}
            className="flex divide-x divide-line border-b border-line last:border-b-0"
          >
            <NumberCell
              label="Settlement number"
              value={entry.settlement_number ?? null}
              href={runHref(entry)}
            />
            <NumberCell
              label="Statement number"
              value={entry.statement_number ?? null}
              href={`${runHref(entry)}/settlements/${entry.statement_uuid}`}
            />
          </div>
        ))
      )}
    </div>
  );
}
