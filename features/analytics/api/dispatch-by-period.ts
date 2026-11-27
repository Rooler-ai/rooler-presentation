/**
 * Dispatcher performance bucketed by pay period (BAC-331 §2) — the pivot
 * behind the Dispatch tab's "by period" card: one row per dispatcher×period,
 * regrouped here into dispatcher rows with a gross figure per period column.
 */

import { analyticsDispatcherPerformanceByPeriodEndpoint } from "@/shared/api/generated/analytics/analytics";

/** Decimal wire string (money arrives as JSON strings) → number, missing → 0. */
const num = (value: string | null | undefined): number => {
  const parsed = Number(value);
  return value != null && value !== "" && Number.isFinite(parsed) ? parsed : 0;
};

export interface DispatchPeriodColumn {
  key: string;
  label: string;
  isComplete: boolean;
}

export interface DispatcherPeriodRow {
  dispatcher: string;
  /** The member's user uuid (BAC-429) — the name links to the dispatcher page; null for a team / unassigned row. */
  dispatcherUuid: string | null;
  /** Gross per period column key; missing = the dispatcher had nothing there. */
  grossByPeriod: Record<string, number>;
  totalGross: number;
}

export interface DispatcherByPeriodPivot {
  columns: DispatchPeriodColumn[];
  rows: DispatcherPeriodRow[];
  effectiveStart: string | null;
  effectiveEnd: string | null;
  periodCount: number | null;
}

export const getDispatcherByPeriodPivot = async (params: {
  rangeStart: string;
  rangeEnd: string;
}): Promise<DispatcherByPeriodPivot> => {
  const raw = await analyticsDispatcherPerformanceByPeriodEndpoint({
    start_date: params.rangeStart,
    end_date: params.rangeEnd,
  });

  const columns = new Map<string, DispatchPeriodColumn>();
  const rows = new Map<string, DispatcherPeriodRow>();
  for (const row of raw) {
    // period_start is the unique key; the label may repeat.
    const key = row.period_start;
    if (!columns.has(key)) {
      columns.set(key, {
        key,
        label: row.period_label,
        isComplete: row.is_complete,
      });
    }
    const name = row.dispatcher_name;
    // Grouped by the member when the row names one (two members can share a name), else by name.
    const rowKey = row.dispatcher_uuid ?? name;
    const entry = rows.get(rowKey) ?? {
      dispatcher: name,
      dispatcherUuid: row.dispatcher_uuid ?? null,
      grossByPeriod: {},
      totalGross: 0,
    };
    const gross = num(row.gross);
    entry.grossByPeriod[key] = (entry.grossByPeriod[key] ?? 0) + gross;
    entry.totalGross += gross;
    rows.set(rowKey, entry);
  }

  const meta = raw[0];
  return {
    columns: [...columns.values()].sort((a, b) => a.key.localeCompare(b.key)),
    rows: [...rows.values()].sort((a, b) => b.totalGross - a.totalGross),
    effectiveStart: meta?.effective_start ?? null,
    effectiveEnd: meta?.effective_end ?? null,
    periodCount: meta?.period_count ?? null,
  };
};
