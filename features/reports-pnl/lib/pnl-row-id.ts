import type { PnlRow } from "@/shared/api/generated/models";

/**
 * A P&L row's grid id. Rows are per (company, driver / dispatcher / truck):
 * over several companies the same `key` — a driver who worked for both, or the
 * all-zero "Unattributed" key — comes back once per company, so `key` alone
 * collides and the grid's row state (sorting, sizing) jumps between them.
 */
export const pnlRowId = (row: Pick<PnlRow, "company" | "key">): string =>
  `${row.company?.uuid ?? "org"}:${row.key}`;
