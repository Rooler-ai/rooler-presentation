"use client";

import type { InventoryAssetReportRead } from "@/shared/api/generated/models";
import { formatDateTime } from "@/shared/lib/format";
import { companyColumn, OutlineStatusBadge, ScopedLink, TruncatedText } from "@/shared/ui";
import type { ColumnDef } from "@/shared/ui/data-grid-table";
import { IconCheck } from "@/shared/ui/icons";

import { reportAssetHref, reportKindLabel, reportStatusPresentation } from "../../model/reports";
import { InventoryReportPhotos } from "./inventory-report-photos";

const Empty = () => <span className="text-label-tertiary">—</span>;

const pillClass =
  "inline-flex h-[30px] shrink-0 cursor-pointer items-center justify-center gap-2 rounded-full border border-line bg-surface-secondary px-3 text-sm font-medium text-label outline-none hover:bg-surface-tertiary focus-visible:ring-2 focus-visible:ring-ring";

export interface InventoryReportColumnOptions {
  /** The Company column — only while several companies are selected. */
  showCompany: boolean;
  /** The Resolution column — off while the list shows open reports only. */
  showResolution: boolean;
  /** The row's Resolve pill on an open report; absent without `inventory_asset:update`. */
  onResolve?: (report: InventoryAssetReportRead) => void;
}

const ItemCell = ({ report }: { report: InventoryAssetReportRead }) => {
  const href = reportAssetHref(report.asset);
  const name = (
    <TruncatedText className="text-sm/5 font-medium text-label">{report.asset.name}</TruncatedText>
  );
  return (
    <span className="flex min-w-0 flex-col gap-0.5">
      {href ? (
        <ScopedLink
          href={href}
          className="min-w-0 hover:underline"
          onClick={(event) => event.stopPropagation()}
        >
          {name}
        </ScopedLink>
      ) : (
        name
      )}
      {report.asset.reference ? (
        <TruncatedText className="text-xs/4 font-medium text-label-tertiary">
          {report.asset.reference}
        </TruncatedText>
      ) : null}
    </span>
  );
};

/**
 * Fleet › Inventory › Reports: Item (name over its reference, linking to the
 * asset page) · Kind · Driver · Note · Photos · Reported · Status ·
 * [Resolution] · [Company] · [Resolve].
 */
export function getInventoryReportColumns({
  showCompany,
  showResolution,
  onResolve,
}: InventoryReportColumnOptions): ColumnDef<InventoryAssetReportRead>[] {
  return [
    {
      id: "asset",
      accessorFn: (report) => report.asset.name,
      header: "Item",
      cell: ({ row }) => <ItemCell report={row.original} />,
      size: 240,
      minSize: 180,
      enableSorting: false,
    },
    {
      id: "kind",
      accessorKey: "kind",
      header: "Kind",
      cell: ({ row }) => <span className="truncate">{reportKindLabel(row.original.kind)}</span>,
      size: 120,
      minSize: 100,
    },
    {
      id: "driver",
      accessorFn: (report) => report.driver?.name ?? "",
      header: "Driver",
      cell: ({ row }) =>
        row.original.driver?.name ? (
          <TruncatedText>{row.original.driver.name}</TruncatedText>
        ) : (
          <Empty />
        ),
      size: 180,
      minSize: 140,
      enableSorting: false,
    },
    {
      id: "note",
      accessorKey: "note",
      header: "Note",
      cell: ({ row }) =>
        row.original.note ? <TruncatedText>{row.original.note}</TruncatedText> : <Empty />,
      size: 260,
      minSize: 160,
      enableSorting: false,
      meta: { grow: true },
    },
    {
      id: "photos",
      accessorFn: (report) => report.photos?.length ?? 0,
      header: "Photos",
      cell: ({ row }) => <InventoryReportPhotos photos={row.original.photos ?? []} />,
      size: 110,
      minSize: 90,
      enableSorting: false,
    },
    {
      id: "created_at",
      accessorKey: "created_at",
      header: "Reported",
      cell: ({ row }) => (
        <span className="truncate tabular-nums">{formatDateTime(row.original.created_at)}</span>
      ),
      size: 170,
      minSize: 130,
    },
    {
      id: "status",
      accessorKey: "status",
      header: "Status",
      cell: ({ row }) => {
        const { label, color } = reportStatusPresentation(row.original.status);
        return <OutlineStatusBadge wide label={<span style={{ color }}>{label}</span>} />;
      },
      size: 130,
      minSize: 110,
    },
    ...(showResolution
      ? [
          {
            id: "resolution_note",
            accessorKey: "resolution_note",
            header: "Resolution",
            cell: ({ row }) =>
              row.original.status === "resolved" && row.original.resolution_note ? (
                <TruncatedText>{row.original.resolution_note}</TruncatedText>
              ) : (
                <Empty />
              ),
            size: 240,
            minSize: 160,
            enableSorting: false,
          } satisfies ColumnDef<InventoryAssetReportRead>,
        ]
      : []),
    ...(showCompany ? [companyColumn<InventoryAssetReportRead>((report) => report.company)] : []),
    ...(onResolve
      ? [
          {
            id: "actions",
            header: "Actions",
            cell: ({ row }) =>
              row.original.status === "open" ? (
                <div className="flex w-full items-center justify-end">
                  <button
                    type="button"
                    className={pillClass}
                    onClick={(event) => {
                      event.stopPropagation();
                      onResolve(row.original);
                    }}
                  >
                    Resolve
                    <IconCheck className="size-4" aria-hidden />
                  </button>
                </div>
              ) : null,
            size: 140,
            minSize: 140,
            enableResizing: false,
            enableHiding: false,
            enableSorting: false,
            meta: { pinRight: true, disableUserPinLeft: true },
          } satisfies ColumnDef<InventoryAssetReportRead>,
        ]
      : []),
  ];
}
