"use client";

import { useMemo } from "react";

import { getDisplayStatusInfo } from "../model/display-status-config";
import { formatMiles, formatMilesUntilDue } from "../lib/formatters";
import type { MaintenanceListRead } from "../model/types";

function unitLabel(m: MaintenanceListRead): string {
  if (m.truck) return `Truck ${m.truck.truck_number ?? ""}`.trim();
  if (m.trailer) return `Trailer ${m.trailer.trailer_number ?? ""}`.trim();
  return "—";
}

/** 0–100 progress through the odometer interval (clamped); null when unknown. */
function intervalProgress(m: MaintenanceListRead): number | null {
  const remaining = m.miles_until_due != null ? Number(m.miles_until_due) : null;
  const interval = m.odometer_interval_miles ? Number(m.odometer_interval_miles) : null;
  if (remaining == null || !interval || interval <= 0 || !Number.isFinite(remaining)) return null;
  return Math.max(0, Math.min(100, ((interval - remaining) / interval) * 100));
}

export interface MaintenanceMileageListProps {
  items: MaintenanceListRead[];
  onSelect: (id: string) => void;
  /** The board's filters are narrowing the list — the empty state says so. */
  isFiltered?: boolean;
}

/**
 * "By mileage" rail of the Calendar view (Figma 4425:69125): meter-based
 * maintenance has no due date, so it can't live on the calendar. Listed here as
 * cards — most urgent first (by miles remaining), with the distance left, an
 * odometer progress bar and the Now / Due readings, coloured by display status.
 */
export function MaintenanceMileageList({
  items,
  onSelect,
  isFiltered = false,
}: MaintenanceMileageListProps) {
  const rows = useMemo(
    () =>
      [...items].sort((a, b) => {
        const av = a.miles_until_due != null ? Number(a.miles_until_due) : Infinity;
        const bv = b.miles_until_due != null ? Number(b.miles_until_due) : Infinity;
        return av - bv;
      }),
    [items],
  );

  return (
    <aside className="flex max-h-full min-h-0 w-full shrink-0 flex-col gap-3 bg-surface px-4 pt-3 pb-4 lg:w-[412px]">
      <h2 className="shrink-0 text-lg/6 font-semibold text-label">By mileage</h2>

      {rows.length === 0 ? (
        <p className="py-6 text-center text-sm/5 text-label-secondary">
          {isFiltered
            ? "No mileage-based maintenance matches the filters."
            : "No mileage-based maintenance."}
        </p>
      ) : (
        <ul className="-mr-2 flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto pr-2">
          {rows.map((m) => {
            const info = getDisplayStatusInfo(m.display_status);
            const pct = intervalProgress(m);
            // The status palette is data (one colour per display status), so it
            // is applied inline; everything else comes from the design tokens.
            const accent = info ? { color: info.color } : undefined;
            return (
              <li key={m.uuid}>
                <button
                  type="button"
                  onClick={() => onSelect(m.uuid)}
                  className="flex w-full cursor-pointer flex-col gap-2 rounded-xl border border-line bg-surface p-3 text-left outline-none transition hover:bg-surface-secondary focus-visible:ring-[3px] focus-visible:ring-ring/50"
                >
                  <div className="flex min-w-0 flex-col gap-0.5">
                    <span className="truncate text-base/5 font-medium text-label">
                      {unitLabel(m)}
                    </span>
                    <span className="truncate text-sm/5 text-label-secondary">
                      {m.procedure?.name ?? m.procedure_category?.name ?? m.title ?? "—"}
                    </span>
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <span
                      className="text-base/5 font-medium tabular-nums text-label"
                      style={accent}
                    >
                      {formatMilesUntilDue(m.miles_until_due)}
                    </span>
                    {pct != null ? (
                      <div className="h-2.5 w-full overflow-hidden rounded-xl bg-surface-tertiary">
                        <div
                          className="h-full rounded-r-xl bg-label-tertiary"
                          style={{
                            width: `${pct}%`,
                            ...(info ? { backgroundColor: info.color } : {}),
                          }}
                        />
                      </div>
                    ) : null}
                    <div className="flex justify-between text-xs/4 font-medium text-label-tertiary">
                      <span>Now {formatMiles(m.current_odometer)}</span>
                      <span>Due {formatMiles(m.next_due_miles)}</span>
                    </div>
                  </div>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </aside>
  );
}
