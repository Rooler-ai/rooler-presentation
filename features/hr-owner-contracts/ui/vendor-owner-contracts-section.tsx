"use client";

import type { ColumnDef } from "@/shared/ui/data-grid-table";

import type { OwnerContractRead } from "@/shared/api/generated/models";
import { cn } from "@/shared/lib/cn";
import { formatDate } from "@/shared/lib/format";
import { DataGridTable } from "@/shared/ui/data-grid-table";

import { useVendorOwnerContractsQuery } from "../hooks/use-vendor-owner-contracts-query";
import {
  OWNER_CONTRACT_STATUS_ACCENTS,
  OWNER_CONTRACT_STATUS_LABELS,
  PAY_BASE_LABELS,
} from "../model/labels";

const dash = (value: string | null | undefined): string =>
  value && value.trim() !== "" ? value : "—";

const dateOrDash = (value: string | null | undefined) => (value ? formatDate(value) : "—");

const columns: ColumnDef<OwnerContractRead>[] = [
  {
    id: "no",
    header: () => <span>No</span>,
    cell: ({ row }) => <span className="text-label-secondary">{row.index + 1}</span>,
    size: 56,
    minSize: 48,
    enableSorting: false,
    enableHiding: false,
  },
  {
    id: "contract_number",
    header: () => <span>Contract #</span>,
    cell: ({ row }) => <span className="font-medium">{dash(row.original.contract_number)}</span>,
    size: 150,
    minSize: 110,
    enableSorting: false,
  },
  {
    id: "vehicles",
    header: () => <span>Vehicles</span>,
    cell: ({ row }) => (
      <span className="block truncate">
        {row.original.vehicles.map((vehicle) => vehicle.number).join(", ") || "—"}
      </span>
    ),
    size: 180,
    minSize: 120,
    enableSorting: false,
  },
  {
    id: "share",
    header: () => <span>Owner share</span>,
    cell: ({ row }) => (
      <span className="tabular-nums">
        {Number(row.original.share_percentage).toLocaleString("en-US", {
          maximumFractionDigits: 2,
        })}
        %
      </span>
    ),
    size: 120,
    minSize: 100,
    enableSorting: false,
  },
  {
    id: "pay_base",
    header: () => <span>Driver pay base</span>,
    cell: ({ row }) => <span>{PAY_BASE_LABELS[row.original.driver_pay_base]}</span>,
    size: 150,
    minSize: 120,
    enableSorting: false,
  },
  {
    id: "status",
    header: () => <span>Status</span>,
    cell: ({ row }) => (
      <span
        className={cn(
          "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium",
          OWNER_CONTRACT_STATUS_ACCENTS[row.original.status],
        )}
      >
        {OWNER_CONTRACT_STATUS_LABELS[row.original.status]}
      </span>
    ),
    size: 120,
    minSize: 100,
    enableSorting: false,
  },
  {
    id: "start",
    header: () => <span>Start</span>,
    cell: ({ row }) => <span>{dateOrDash(row.original.contract_start_date)}</span>,
    size: 130,
    minSize: 110,
    enableSorting: false,
  },
  {
    id: "end",
    header: () => <span>End</span>,
    cell: ({ row }) => <span>{dateOrDash(row.original.contract_end_date)}</span>,
    size: 130,
    minSize: 110,
    enableSorting: false,
  },
];

/**
 * "Contract history" section of the vendor HR tab (Figma 4081:91224): every
 * owner contract of this vendor. The Figma table carries placeholder
 * settlement columns; the real ones come from `OwnerContractRead`, same call
 * the driver HR tab made for its contracts.
 */
export function VendorOwnerContractsSection({ vendorUuid }: { vendorUuid: string }) {
  const { data = [], isLoading, isUnsupported } = useVendorOwnerContractsQuery(vendorUuid);

  return (
    <section className="bg-surface p-3">
      {/* Same cap as the driver HR tables: toolbar + header + 3 rows, then the
          body scrolls inside the section. */}
      <div className="flex max-h-[224px] min-h-0 flex-col">
        <DataGridTable
          tableId="vendor-hr-owner-contracts"
          columns={columns}
          data={data}
          getRowId={(row) => row.uuid}
          isLoading={isLoading}
          renderToolbarLeft={() => (
            <h3 className="text-lg/6 font-semibold text-label">Contract history</h3>
          )}
          emptyState={
            isUnsupported
              ? "Contracts cannot be listed per vendor yet."
              : "No owner contracts for this vendor."
          }
          compactLayout
          flushToolbar
          unclippedToolbar
          autoHeight
          virtualized={false}
          estimatedRowHeight={44}
          enableUserColumnPinLeft={false}
          enableUserColumnPinRight={false}
        />
      </div>
    </section>
  );
}
