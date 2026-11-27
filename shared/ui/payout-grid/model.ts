import { toCents } from "@/shared/lib/money-cents";

/**
 * A payout grid: one row per person per company, one column per pay date —
 * what went out that day — then what is still owed. The drivers' grid
 * (`/reports/payroll/salary-payout-grid`) and the office employees'
 * (`/accounting/employee-pay/reports/salary-payout-grid`) answer the same
 * shape with the same field names; only who the row is about differs.
 */
export interface PayoutGridSourceRow {
  /** Pay date → what was paid that day. A date that is missing is an empty cell. */
  payouts?: Record<string, string> | null;
  total_paid?: string;
  /** What is still owed when the range closes. */
  due?: string;
  /** Open balances (what the person still owes the company), as of now. */
  balance_total?: string;
}

export interface PayoutGridSource<Row extends PayoutGridSourceRow> {
  /** The pay dates in the range, ascending — the columns. */
  dates?: string[];
  rows?: Row[];
  totals_by_date?: Record<string, string> | null;
  total_paid?: string;
  total_due?: string;
}

/** One grid row with its cells laid out along the grid's dates, in cents. */
export interface PayoutGridLine<Row> {
  /** A person has one row per company. */
  id: string;
  /** What the row is sorted and searched by. */
  name: string;
  row: Row;
  /** One cell per date of the grid, in order; `null` = nothing was paid that day. */
  cells: (number | null)[];
  totalPaid: number;
  due: number;
  balance: number;
}

export interface PayoutGridModel<Row> {
  /** The pay dates — the columns. */
  dates: string[];
  lines: PayoutGridLine<Row>[];
  totals: {
    /** Under each date; `null` when the response has no total for it. */
    byDate: (number | null)[];
    totalPaid: number;
    totalDue: number;
  };
}

const cell = (amounts: Record<string, string> | null | undefined, date: string): number | null => {
  const value = amounts?.[date];
  // A date that is missing from the map is an empty cell, not a zero.
  return value === undefined || value === null || value === "" ? null : toCents(value);
};

/**
 * The grid as the table draws it: the columns come from `dates`, each row's
 * cells follow them, and the totals row is the backend's own
 * (`totals_by_date`, `total_paid`, `total_due`). `identify` names a row: its
 * id (unique per person and company) and the name it is sorted by.
 */
export const buildPayoutGrid = <Row extends PayoutGridSourceRow>(
  grid: PayoutGridSource<Row> | null | undefined,
  identify: (row: Row) => { id: string; name: string },
): PayoutGridModel<Row> => {
  const dates = grid?.dates ?? [];
  return {
    dates,
    lines: (grid?.rows ?? []).map((row) => ({
      ...identify(row),
      row,
      cells: dates.map((date) => cell(row.payouts, date)),
      totalPaid: toCents(row.total_paid),
      due: toCents(row.due),
      balance: toCents(row.balance_total),
    })),
    totals: {
      byDate: dates.map((date) => cell(grid?.totals_by_date, date)),
      totalPaid: toCents(grid?.total_paid),
      totalDue: toCents(grid?.total_due),
    },
  };
};

/** What the grid can be sorted by: a fixed column, or the pay date at `dateIndex`. */
export type PayoutGridSortKey = "name" | "totalPaid" | "due" | "balance" | number;

export interface PayoutGridSort {
  key: PayoutGridSortKey;
  direction: "asc" | "desc";
}

/** A header click: ascending, then descending, then back to the server's order. */
export const nextPayoutGridSort = (
  current: PayoutGridSort | null,
  key: PayoutGridSortKey,
): PayoutGridSort | null => {
  if (!current || current.key !== key) return { key, direction: "asc" };
  return current.direction === "asc" ? { key, direction: "desc" } : null;
};

const sortValue = <Row>(
  line: PayoutGridLine<Row>,
  key: PayoutGridSortKey,
): number | string | null => {
  if (typeof key === "number") return line.cells[key] ?? null;
  if (key === "name") return line.name.toLowerCase();
  return line[key];
};

/** The rows in the chosen order; empty cells stay at the bottom either way. `null` = the server's order. */
export const sortPayoutGridLines = <Row>(
  lines: readonly PayoutGridLine<Row>[],
  sort: PayoutGridSort | null,
): PayoutGridLine<Row>[] => {
  if (!sort) return [...lines];
  const sign = sort.direction === "asc" ? 1 : -1;
  return [...lines].sort((a, b) => {
    const left = sortValue(a, sort.key);
    const right = sortValue(b, sort.key);
    if (left === null || right === null) return left === right ? 0 : left === null ? 1 : -1;
    if (typeof left === "string" || typeof right === "string")
      return sign * String(left).localeCompare(String(right));
    return sign * (left - right);
  });
};

/**
 * The grid with a saved note written onto one row — matched by `matches`
 * (the person's row in that company); every other row is left as it was.
 */
export const applyPayoutNote = <
  Grid extends PayoutGridSource<PayoutGridSourceRow & { note?: string | null }>,
>(
  grid: Grid,
  matches: (row: NonNullable<Grid["rows"]>[number]) => boolean,
  note: string | null | undefined,
): Grid => ({
  ...grid,
  rows: grid.rows?.map((row) => (matches(row) ? { ...row, note: note ?? null } : row)),
});
