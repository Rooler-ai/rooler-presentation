"use client";

import type { ColumnDef } from "@/shared/ui/data-grid-table";
import type { ReactNode } from "react";

import type { PnlRow } from "@/shared/api/generated/models";
import { companyColumn, DispatcherPageLink } from "@/shared/ui";

import { formatMiles, formatMoney, formatRpm } from "../lib/formatters";

const Empty = () => <span className="text-label-tertiary">—</span>;

const FooterLabel = ({ children }: { children: ReactNode }) => (
  <span className="text-label-secondary">{children}</span>
);

const FooterValue = ({ children }: { children: ReactNode }) => (
  <span className="font-semibold tabular-nums text-label">{children}</span>
);

/** Sum a decimal-string field across every row — safe here since the endpoint
 * always returns the whole period's rows in one response (no page cap). */
const sum = (rows: PnlRow[], pick: (row: PnlRow) => string | undefined): number =>
  rows.reduce((total, row) => total + Number(pick(row) ?? 0), 0);

export function getPnlReportColumns(
  rows: PnlRow[],
  {
    showCompany = false,
  }: {
    /** Adds the Company column after "Name" — pass `useShowCompanyColumn()`. */
    showCompany?: boolean;
  } = {},
): ColumnDef<PnlRow>[] {
  const totalGross = sum(rows, (r) => r.gross);
  const totalSalary = sum(rows, (r) => r.salary);
  const totalFactoringFee = sum(rows, (r) => r.factoring_fee);
  const totalFuel = sum(rows, (r) => r.fuel);
  const totalToll = sum(rows, (r) => r.toll);
  const totalFleetMaintenance = sum(rows, (r) => r.fleet_maintenance);
  const totalExpenses = sum(rows, (r) => r.total_expenses);
  const totalPnl = sum(rows, (r) => r.pnl);

  const columns: ColumnDef<PnlRow>[] = [
    {
      id: "label",
      accessorKey: "label",
      header: "Name",
      footer: () => (rows.length ? <FooterLabel>Total</FooterLabel> : null),
      /* Grouped by dispatcher the row IS a dispatcher, so its name opens that
         page; the driver and truck groupings keep plain labels until their own
         links are swept in. */
      cell: ({ row }) =>
        row.original.group_by === "dispatcher" && row.original.key ? (
          <DispatcherPageLink
            dispatcherUuid={row.original.key}
            name={row.original.label}
            className="truncate"
          />
        ) : (
          <span className="truncate font-medium">{row.original.label}</span>
        ),
      size: 180,
      minSize: 130,
    },
    {
      id: "contract_type",
      accessorKey: "contract_type",
      header: "Role",
      cell: ({ row }) =>
        row.original.contract_type ? (
          <span className="truncate capitalize">
            {row.original.contract_type.replace(/_/g, " ")}
          </span>
        ) : (
          <Empty />
        ),
      size: 140,
      minSize: 100,
    },
    {
      id: "trips",
      accessorKey: "trips",
      header: "Trips",
      cell: ({ row }) => <span className="tabular-nums">{row.original.trips ?? "—"}</span>,
      size: 90,
      minSize: 70,
    },
    {
      id: "miles",
      accessorFn: (row) => Number(row.miles ?? 0),
      header: "Miles",
      cell: ({ row }) => <span className="tabular-nums">{formatMiles(row.original.miles)}</span>,
      size: 120,
      minSize: 90,
    },
    {
      id: "rpm",
      accessorKey: "rpm",
      header: "RPM",
      cell: ({ row }) => <span className="tabular-nums">{formatRpm(row.original.rpm)}</span>,
      size: 100,
      minSize: 80,
    },
    {
      id: "gross",
      accessorFn: (row) => Number(row.gross),
      header: "Gross",
      footer: () => <FooterValue>{formatMoney(String(totalGross))}</FooterValue>,
      cell: ({ row }) => <span className="tabular-nums">{formatMoney(row.original.gross)}</span>,
      size: 130,
      minSize: 100,
    },
    {
      id: "salary",
      accessorFn: (row) => Number(row.salary),
      header: "Salary",
      footer: () => <FooterValue>{formatMoney(String(totalSalary))}</FooterValue>,
      cell: ({ row }) => <span className="tabular-nums">{formatMoney(row.original.salary)}</span>,
      size: 130,
      minSize: 100,
    },
    {
      id: "factoring_fee",
      accessorFn: (row) => Number(row.factoring_fee ?? 0),
      header: "Factoring fee",
      footer: () => <FooterValue>{formatMoney(String(totalFactoringFee))}</FooterValue>,
      cell: ({ row }) => (
        <span className="tabular-nums">{formatMoney(row.original.factoring_fee)}</span>
      ),
      size: 130,
      minSize: 100,
    },
    {
      id: "fuel",
      accessorFn: (row) => Number(row.fuel ?? 0),
      header: "Fuel",
      footer: () => <FooterValue>{formatMoney(String(totalFuel))}</FooterValue>,
      cell: ({ row }) => <span className="tabular-nums">{formatMoney(row.original.fuel)}</span>,
      size: 120,
      minSize: 100,
    },
    {
      id: "toll",
      accessorFn: (row) => Number(row.toll ?? 0),
      header: "Toll",
      footer: () => <FooterValue>{formatMoney(String(totalToll))}</FooterValue>,
      cell: ({ row }) => <span className="tabular-nums">{formatMoney(row.original.toll)}</span>,
      size: 120,
      minSize: 100,
    },
    {
      id: "fleet_maintenance",
      accessorFn: (row) => Number(row.fleet_maintenance ?? 0),
      header: "Maintenance",
      footer: () => <FooterValue>{formatMoney(String(totalFleetMaintenance))}</FooterValue>,
      cell: ({ row }) => (
        <span className="tabular-nums">{formatMoney(row.original.fleet_maintenance)}</span>
      ),
      size: 130,
      minSize: 100,
    },
    {
      id: "total_expenses",
      accessorFn: (row) => Number(row.total_expenses),
      header: "Total expenses",
      footer: () => <FooterValue>{formatMoney(String(totalExpenses))}</FooterValue>,
      cell: ({ row }) => (
        <span className="tabular-nums">{formatMoney(row.original.total_expenses)}</span>
      ),
      size: 140,
      minSize: 110,
    },
    {
      id: "pnl",
      accessorFn: (row) => Number(row.pnl),
      header: "P&L",
      footer: () => <FooterValue>{formatMoney(String(totalPnl))}</FooterValue>,
      cell: ({ row }) => (
        <span
          className={
            row.original.pnl.startsWith("-") ? "tabular-nums text-status-red" : "tabular-nums"
          }
        >
          {formatMoney(row.original.pnl)}
        </span>
      ),
      size: 130,
      minSize: 100,
      meta: { grow: true },
    },
  ];
  // Several companies selected: one row per (company, target) — say whose books it is.
  if (showCompany)
    columns.splice(
      1,
      0,
      companyColumn<PnlRow>((row) => row.company),
    );
  return columns;
}
