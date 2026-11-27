"use client";

import { HoverPrefetchLink } from "./hover-prefetch-link";

import { cn } from "@/shared/lib/cn";
import type { StatementRef } from "@/shared/api/generated/models";

import { Badge } from "./components/badge";

export interface StatementCellProps {
  /** Whether the row has been charged to a driver at all. */
  charged?: boolean;
  statement?: StatementRef | null;
  className?: string;
}

/**
 * Where a charged fuel purchase / toll ended up, in the states the backend
 * defines:
 *
 * - not charged — nothing to show;
 * - charged with no statement yet — the charge line exists but payroll hasn't
 *   swept it into a settlement, so a "Pending settlement" badge and no link;
 * - charged with a statement — a link to that settlement.
 *
 * The settlement route needs both ids and `StatementRef` now carries the run
 * (`payroll_run`) alongside the statement's own uuid, so the href is built
 * directly — no lookup. `payroll_run` is still optional in the schema, so a
 * statement without one degrades to plain text rather than a dead link. The
 * href is app-relative: `HoverPrefetchLink` scopes it to the page's
 * organization and company selection.
 */
export const StatementCell = ({ charged, statement, className }: StatementCellProps) => {
  if (!charged) return <span className="text-label-tertiary">—</span>;

  if (!statement) {
    return (
      <Badge variant="outline" className="border-amber-500/40 text-amber-700 dark:text-amber-400">
        Pending settlement
      </Badge>
    );
  }

  const label = statement.statement_number?.trim() || "Unnumbered";
  const runUuid = statement.payroll_run?.uuid;

  if (!runUuid) {
    return <span className={cn("min-w-0 truncate", className)}>{label}</span>;
  }

  const runNumber = statement.payroll_run?.settlement_number?.trim();

  return (
    <HoverPrefetchLink
      href={`/accounting/accounts-payable/runs/${runUuid}/settlements/${statement.uuid}`}
      // The row itself opens a detail modal.
      onClick={(event) => event.stopPropagation()}
      className={cn("min-w-0 truncate text-primary hover:underline", className)}
      title={runNumber ? `Open ${label} in run ${runNumber}` : `Open ${label}`}
    >
      {label}
    </HoverPrefetchLink>
  );
};
