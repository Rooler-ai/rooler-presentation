import type * as React from "react";

/**
 * Totals-row cells for the settlement line-item grids.
 *
 * Every figure comes from `GET /driver-payroll-lines/{uuid}/totals` rather than
 * a sum of the loaded rows: the line lists fetch a single page (`limit: 100`),
 * so a client-side sum would quietly under-report a large settlement — and this
 * is a statement people reconcile against.
 */

/** Leading cell of a totals row — e.g. "Total" or "3 trips". */
export const FooterLabel = ({ children }: { children: React.ReactNode }) => (
  <span className="text-label-secondary">{children}</span>
);

/** A figure in the totals row, aligned with the money cells above it. */
export const FooterValue = ({ children }: { children: React.ReactNode }) => (
  <span className="font-semibold tabular-nums text-label">{children}</span>
);
