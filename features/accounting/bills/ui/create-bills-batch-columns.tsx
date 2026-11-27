import type { ColumnDef } from "@/shared/ui/data-grid-table";

import type { VendorBillPreview } from "@/shared/api/generated/models";

import { formatBillMoney } from "../lib/formatters";

const MutedCell = ({ value }: { value: string | null | undefined }) => (
  <span className="min-w-0 truncate text-muted-foreground">{value || "—"}</span>
);

/**
 * Candidate owner-operators for a bills batch, from
 * `GET /accounting/bills/batches/vendors` — the vendor twin of
 * `getCreateRunDriverColumns`. `VendorBillPreview`'s own docstring calls it
 * "the vendor-side twin of `DriverPayrollPreview`, field for field", so these
 * columns follow that driver picker's shape.
 */
export function getCreateBillsBatchColumns(): ColumnDef<VendorBillPreview>[] {
  return [
    {
      id: "vendor",
      accessorFn: (row) => row.name,
      header: "Owner",
      cell: ({ row }) => (
        <span className="min-w-0 truncate font-medium">{row.original.name || "Unnamed owner"}</span>
      ),
      size: 220,
      minSize: 160,
      enableHiding: false,
    },
    {
      id: "vehicle",
      accessorFn: (row) => row.vehicle_number ?? "",
      header: "Vehicle",
      cell: ({ row }) => {
        const kind = row.original.vehicle_kind === "trailer" ? "Trailer" : "Truck";
        const number = row.original.vehicle_number;
        return <MutedCell value={number ? `${kind} ${number}` : kind} />;
      },
      size: 140,
      minSize: 110,
    },
    {
      id: "contract",
      accessorFn: (row) => row.contract_number ?? "",
      header: "Contract",
      // No active contract means generation raises nothing for them — worth
      // seeing before you pick them, not after.
      cell: ({ row }) =>
        row.original.has_active_contract ? (
          <MutedCell value={row.original.contract_number} />
        ) : (
          <span className="text-accent-orange">No active contract</span>
        ),
      size: 150,
      minSize: 120,
    },
    {
      id: "settlement_count",
      accessorFn: (row) => row.settlement_count ?? 0,
      header: "Settlements",
      cell: ({ row }) => <span className="tabular-nums">{row.original.settlement_count ?? 0}</span>,
      size: 110,
      minSize: 90,
    },
    {
      id: "gross_total",
      accessorFn: (row) => row.gross_total ?? "0",
      header: "Gross",
      cell: ({ row }) => (
        <span className="tabular-nums">{formatBillMoney(row.original.gross_total ?? "0")}</span>
      ),
      size: 120,
      minSize: 100,
    },
    {
      id: "driver_pay_total",
      accessorFn: (row) => row.driver_pay_total ?? "0",
      header: "Driver pay",
      cell: ({ row }) => (
        <span className="tabular-nums">
          {formatBillMoney(row.original.driver_pay_total ?? "0")}
        </span>
      ),
      size: 120,
      minSize: 100,
    },
    {
      id: "vehicle_costs_total",
      accessorFn: (row) => row.vehicle_costs_total ?? "0",
      header: "Vehicle costs",
      cell: ({ row }) => (
        <span className="tabular-nums">
          {formatBillMoney(row.original.vehicle_costs_total ?? "0")}
        </span>
      ),
      size: 130,
      minSize: 110,
    },
    {
      id: "owner_share",
      accessorFn: (row) => row.owner_share ?? "0",
      header: "Owner share",
      cell: ({ row }) => (
        <span className="font-medium tabular-nums">
          {formatBillMoney(row.original.owner_share ?? "0")}
        </span>
      ),
      size: 130,
      minSize: 110,
    },
    {
      id: "availability",
      accessorFn: (row) => (row.is_available === false ? 0 : 1),
      header: "Availability",
      cell: ({ row }) =>
        row.original.is_available === false ? (
          <span className="truncate text-accent-orange">
            On{" "}
            {row.original.existing_bill?.reference_number ??
              row.original.existing_bill?.uuid.slice(0, 8) ??
              "another bill"}
          </span>
        ) : (
          <MutedCell value="Available" />
        ),
      size: 170,
      minSize: 140,
      enableSorting: false,
    },
  ];
}
