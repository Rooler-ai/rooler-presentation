"use client";

import type * as React from "react";
import { useMemo, useState } from "react";
import type { ColumnDef, RowData } from "@/shared/ui/data-grid-table";
import { CalendarRange, Loader2 } from "lucide-react";

import { getErrorMessage } from "@/shared/lib/errors";
import { Button } from "@/shared/ui/components/button";
import { Calendar } from "@/shared/ui/components/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/shared/ui/components/popover";
import { DataGridTable } from "@/shared/ui/data-grid-table";
import { showErrorToast, showSuccessToast } from "@/shared/ui";
import type {
  BulkChargeResult,
  ChargeRefusal,
  ChargeRefusalRow,
} from "@/shared/api/generated/models";

import { BULK_CHARGE_MAX } from "../../api/ap-settlement-transactions";
import { formatApDate } from "../../lib/formatters";

/** `YYYY-MM-DD` in local time — the API compares dates, not instants. */
const toIsoDate = (date: Date): string =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

/**
 * Operator wording per refusal. Typed on the enum so a reason the backend adds
 * fails the build here instead of reaching the toast as its raw key.
 */
const REFUSAL_LABELS: Record<ChargeRefusal, string> = {
  not_billable: "not billable",
  already_charged: "already charged",
  no_driver: "no driver resolved",
  zero_amount: "zero amount",
  not_found: "not found",
  // A purchase / toll still in the organization's pool — assign it to a company first.
  unassigned: "not assigned to a company",
  // A charge that names its settlement (`driver_payroll_line_uuid`, BAC-566) and
  // can't land there: another driver's or company's, or not found…
  wrong_statement: "not for this settlement",
  // …or settled, locked, or on a payroll run past pending.
  statement_locked: "settlement closed",
};

const refusalLabel = (reason: string): string =>
  (REFUSAL_LABELS as Record<string, string | undefined>)[reason] ?? reason;

/**
 * A refusal summary the operator can act on. The API decides `not_billable`
 * server-side against the driver's live contract at charge time, so refusals are
 * normal traffic — reporting only the successes would leave someone believing a
 * settlement is complete when it is not.
 */
const summarizeRefusals = (refused: ChargeRefusalRow[]): string => {
  const counts = new Map<string, number>();
  for (const row of refused) {
    const reason = String(row.reason ?? "refused");
    counts.set(reason, (counts.get(reason) ?? 0) + 1);
  }
  const summary = [...counts.entries()]
    .map(([reason, count]) => `${count} ${refusalLabel(reason)}`)
    .join(", ");
  // One refused row: the backend's own sentence says exactly which and why.
  const detail = refused.length === 1 ? refused[0]?.detail?.trim() : undefined;
  return detail ? `${summary}: ${detail.replace(/\.$/, "")}` : summary;
};

export interface ChargeTransactionsSectionProps<TRow extends RowData> {
  /** "Fuel" / "Toll" — used in the empty state and the charge button. */
  label: string;
  tableId: string;
  columns: ColumnDef<TRow, unknown>[];
  rows: TRow[];
  getRowId: (row: TRow) => string;
  isLoading: boolean;
  fetchNextPage: () => void;
  hasNextPage: boolean;
  isFetchingNextPage: boolean;
  /** Hidden when the endpoint can't filter `post_date` — see `supportsPostDateRange`. */
  showDateRange: boolean;
  range: { from: string | null; to: string | null };
  onRangeChange: (range: { from: string | null; to: string | null }) => void;
  onCharge: (uuids: string[]) => Promise<BulkChargeResult>;
  isCharging: boolean;
  /** False while the settlement is settled — charging then would move a closed run. */
  editable: boolean;
  /** The bucket switcher, rendered above the date range. */
  tabs?: React.ReactNode;
  /** False on the charged bucket — those rows are already on a settlement. */
  canCharge?: boolean;
  /**
   * The endpoint can't filter by driver, so the list is held rather than shown
   * unscoped — every driver's transactions in one settlement's tab would invite
   * charging the wrong person's fuel.
   */
  driverFilterUnavailable?: boolean;
}

/**
 * One driver's un-charged fuel purchases or tolls for a window, with a bulk
 * charge action.
 *
 * Fuel and toll differ only in their columns and wording, so the date range,
 * selection, chunking and refusal reporting live here once.
 */
export function ChargeTransactionsSection<TRow extends RowData>({
  label,
  tableId,
  columns,
  rows,
  getRowId,
  isLoading,
  fetchNextPage,
  hasNextPage,
  isFetchingNextPage,
  showDateRange,
  range,
  onRangeChange,
  onCharge,
  isCharging,
  editable,
  tabs,
  canCharge = true,
  driverFilterUnavailable = false,
}: ChargeTransactionsSectionProps<TRow>) {
  const [calendarOpen, setCalendarOpen] = useState(false);

  const selectedRange = useMemo(
    () => ({
      from: range.from ? new Date(`${range.from}T00:00:00`) : undefined,
      to: range.to ? new Date(`${range.to}T00:00:00`) : undefined,
    }),
    [range.from, range.to],
  );

  const rangeLabel =
    range.from || range.to
      ? `${range.from ? formatApDate(range.from) : "…"} — ${range.to ? formatApDate(range.to) : "…"}`
      : "All dates";

  const charge = async (uuids: string[], clearSelection: () => void) => {
    if (!uuids.length) return;
    if (uuids.length > BULK_CHARGE_MAX) {
      showErrorToast(
        `Select at most ${BULK_CHARGE_MAX} at a time — ${uuids.length} were selected.`,
      );
      return;
    }
    try {
      const result = await onCharge(uuids);
      const charged = result.charged?.length ?? 0;
      const refused = result.refused ?? [];
      if (!refused.length) {
        showSuccessToast(`${charged} ${label.toLowerCase()} charged.`);
      } else if (charged === 0) {
        showErrorToast(`Nothing charged — ${summarizeRefusals(refused)}.`);
      } else {
        // Partial success: both halves reported, because the refused rows still
        // need a decision and the run is not complete without them.
        showSuccessToast(
          `${charged} charged · ${refused.length} refused (${summarizeRefusals(refused)}).`,
        );
      }
      clearSelection();
    } catch (error: unknown) {
      showErrorToast(getErrorMessage(error));
    }
  };

  if (driverFilterUnavailable) {
    return (
      <div className="mt-4 rounded-xl border border-dashed border-line py-16 text-center">
        <p className="text-sm font-medium text-label">{label} isn’t available yet</p>
        <p className="mt-1 text-sm text-label-secondary">
          The transactions list can’t be scoped to one driver, so this tab can’t show only theirs.
        </p>
      </div>
    );
  }

  // Lives in the toolbar beside the table settings rather than on its own row —
  // it scopes the table, so it belongs with the table's other controls.
  const rangeControl = showDateRange ? (
    <div className="flex shrink-0 items-center gap-1.5">
      <Popover open={calendarOpen} onOpenChange={setCalendarOpen}>
        <PopoverTrigger asChild>
          <Button type="button" variant="outline" size="sm" className="h-9 gap-2">
            <CalendarRange className="size-4" aria-hidden />
            {rangeLabel}
          </Button>
        </PopoverTrigger>
        <PopoverContent align="end" className="w-auto p-0">
          <Calendar
            mode="range"
            numberOfMonths={2}
            defaultMonth={selectedRange.from}
            selected={selectedRange}
            onSelect={(next) =>
              onRangeChange({
                from: next?.from ? toIsoDate(next.from) : null,
                to: next?.to ? toIsoDate(next.to) : null,
              })
            }
          />
        </PopoverContent>
      </Popover>
      {range.from || range.to ? (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="h-9"
          onClick={() => onRangeChange({ from: null, to: null })}
        >
          Clear
        </Button>
      ) : null}
    </div>
  ) : null;

  return (
    <div className="mt-4 flex flex-col gap-3">
      {tabs}
      <DataGridTable<TRow, unknown>
        tableId={tableId}
        columns={columns}
        data={rows}
        getRowId={getRowId}
        isLoading={isLoading}
        fetchNextPage={fetchNextPage}
        hasNextPage={hasNextPage}
        isFetchingNextPage={isFetchingNextPage}
        enableSelection={canCharge && editable}
        renderToolbarEnd={rangeControl}
        renderBulkActions={(selectedRows, _table, { clearSelection }) => (
          <Button
            type="button"
            variant="outline"
            className="shrink-0"
            disabled={!editable || isCharging}
            onClick={() => void charge(selectedRows.map(getRowId), clearSelection)}
          >
            {isCharging ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
            Charge to driver ({selectedRows.length})
          </Button>
        )}
        toolbarVariant="bar"
        compactLayout
      />
    </div>
  );
}
