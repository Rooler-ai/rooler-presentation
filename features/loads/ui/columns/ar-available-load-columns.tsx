"use client";

import type { ColumnDef } from "@/shared/ui/data-grid-table";
import { Folder } from "lucide-react";

import { TagBadgeList } from "@/entities/tag";
import { cn } from "@/shared/lib/cn";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/shared/ui/components/dropdown-menu";
import { IconFile06 } from "@/shared/ui/icons";
import { OutlineStatusBadge } from "@/shared/ui/outline-status-badge";
import { StopCell } from "@/shared/ui/stop-cell";

import {
  folderAccentClass,
  type ArAvailableLoadRow,
  type ArLoadFolderSummary,
  type ArLoadFileSummary,
  type ArLoadStop,
} from "../../model/ar-available-load";
import { AR_AVAILABLE_LOAD_STATUS_CONFIG } from "../../model/status-config";
import { DispatcherPageLink, HoverPrefetchLink } from "@/shared/ui";

const usdFormatter = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });

const dateFormatter = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "2-digit",
  year: "numeric",
});

const formatStopDate = (value: string | null | undefined): string => {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : dateFormatter.format(date);
};

const dash = (value: string): string => (value.trim() === "" ? "—" : value);

/** `ArLoadStop` → the primitives the shared {@link StopCell} renders. */
const stopProps = (stop: ArLoadStop | null) => ({
  order: stop?.order ?? null,
  address: stop?.address ?? null,
  date: formatStopDate(stop?.scheduledDate),
});

/**
 * One chip per folder holding a file: coloured folder icon + folder name, with
 * the filenames on hover. Clicking opens the folder's files; picking one
 * downloads it through its storage path — the same mechanism the shared
 * files panels use.
 */
function FilesCell({
  folders,
  onDownloadFile,
}: {
  folders: ArLoadFolderSummary[];
  onDownloadFile: (file: ArLoadFileSummary) => void;
}) {
  if (!folders.length) return <span className="text-muted-foreground">—</span>;

  return (
    <div className="flex min-w-0 items-center gap-1.5">
      {folders.map((folder) => (
        <DropdownMenu key={folder.uuid}>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              onClick={(e) => e.stopPropagation()}
              title={folder.files.map((f) => f.name).join("\n")}
              aria-label={`${folder.name} — ${folder.files.length} file${folder.files.length > 1 ? "s" : ""}`}
              className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-md border border-line bg-surface px-1.5 py-0.5 text-xs font-medium text-label-secondary hover:bg-accent/50"
            >
              <Folder className={cn("size-3.5 shrink-0", folderAccentClass(folder.name))} />
              <span className="max-w-[7rem] truncate">{folder.name}</span>
              <span className="tabular-nums text-label-tertiary">{folder.files.length}</span>
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="w-64">
            <DropdownMenuLabel className="truncate">{folder.name}</DropdownMenuLabel>
            <DropdownMenuSeparator />
            {folder.files.map((file) => (
              <DropdownMenuItem
                key={file.uuid}
                title={file.name}
                onSelect={() => onDownloadFile(file)}
              >
                <span className="truncate">{file.name}</span>
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      ))}
    </div>
  );
}

export interface ArAvailableLoadColumnActions {
  onOpenLoad?: (loadUuid: string) => void;
  onDownloadFile: (file: ArLoadFileSummary) => void;
  /** Link target for the invoice number — the invoice's detail page. */
  invoiceHref?: (invoiceUuid: string) => string;
  /**
   * Show this row's invoice PDF. The document is rendered live server-side and
   * the fetch belongs to the AR feature, so the host owns both — this layer
   * only reports the click (`features/loads` may not reach into
   * `features/accounting`).
   */
  onViewInvoicePdf?: (row: ArAvailableLoadRow) => void;
}

/**
 * Columns for the AR "add loads to batch" picker.
 *
 * Plain-text headers and a read-only status badge — the picker never edits a
 * load, and eligibility is completed-only server-side, so the old status
 * *selector* had nothing to change. No truck / trailer / miles columns: the
 * endpoint's lean schema carries no trip.
 */
export function getArAvailableLoadColumns({
  onOpenLoad,
  onDownloadFile,
  invoiceHref,
  onViewInvoicePdf,
}: ArAvailableLoadColumnActions): ColumnDef<ArAvailableLoadRow>[] {
  return [
    {
      id: "load_number",
      accessorKey: "loadNumber",
      header: "Load Number",
      cell: ({ row }) => {
        const label = dash(row.original.loadNumber);
        const internalId = row.original.internalId;

        return (
          <div className="flex min-w-0 flex-col leading-tight">
            {onOpenLoad ? (
              // The load number itself is the link (project convention) — no
              // hover "Open" button. Mirrors the AP load-lines cell.
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onOpenLoad(row.original.uuid);
                }}
                className="truncate text-left font-medium text-primary hover:underline"
              >
                {label}
              </button>
            ) : (
              <span className="truncate font-medium">{label}</span>
            )}
            {internalId ? (
              <span className="truncate text-xs text-label-tertiary">{internalId}</span>
            ) : null}
          </div>
        );
      },
      size: 150,
      minSize: 120,
    },
    {
      id: "invoice_number",
      accessorKey: "invoiceNumber",
      header: "Invoice Number",
      // Same cell as the batch-loads table: the number itself is the link to
      // the invoice's page, as a real anchor so middle-click works.
      cell: ({ row }) => {
        const label = dash(row.original.invoiceNumber);
        if (!invoiceHref || !row.original.invoiceUuid || label === "—") {
          return <span className="block truncate text-sm tabular-nums">{label}</span>;
        }
        return (
          <HoverPrefetchLink
            href={invoiceHref(row.original.invoiceUuid)}
            onClick={(e) => e.stopPropagation()}
            className="block truncate text-sm font-medium tabular-nums text-primary hover:underline"
          >
            {label}
          </HoverPrefetchLink>
        );
      },
      size: 150,
      minSize: 120,
    },
    {
      id: "invoice_pdf",
      // Not just "Invoice" — "Rate" already owns the money column beside it.
      header: "Invoice PDF",
      // Rendered live by the API on every call, so it is offered for every row
      // regardless of how far along the line is.
      cell: ({ row }) => {
        if (!onViewInvoicePdf) return <span className="text-muted-foreground">—</span>;
        return (
          <button
            type="button"
            title="View invoice PDF"
            aria-label="View invoice PDF"
            onClick={(e) => {
              e.stopPropagation();
              onViewInvoicePdf(row.original);
            }}
            className="inline-flex cursor-pointer items-center justify-center rounded-md border border-line bg-surface p-1.5 text-label-secondary hover:bg-accent/50 hover:text-primary"
          >
            <IconFile06 className="size-4 shrink-0" aria-hidden />
          </button>
        );
      },
      size: 110,
      minSize: 90,
      enableSorting: false,
    },
    {
      id: "drivers",
      accessorKey: "driverNames",
      header: "Drivers",
      cell: ({ row }) => <span className="truncate">{dash(row.original.driverNames)}</span>,
      size: 170,
      minSize: 120,
      enableSorting: false,
    },
    {
      id: "broker",
      accessorKey: "brokerName",
      header: "Broker",
      cell: ({ row }) => <span className="truncate">{dash(row.original.brokerName)}</span>,
      size: 180,
      minSize: 130,
    },
    {
      id: "rate",
      accessorKey: "rate",
      header: "Rate",
      cell: ({ row }) => (
        <span className="tabular-nums font-medium">
          {row.original.rate === null ? "—" : usdFormatter.format(row.original.rate)}
        </span>
      ),
      size: 130,
      minSize: 100,
    },
    {
      id: "invoiced_fees",
      accessorKey: "invoicedFeesTotal",
      header: "Fees",
      // Fees flagged `include_on_invoice`, already attached before the load is
      // batched — what this line bills on top of its rate.
      cell: ({ row }) => (
        <span className="tabular-nums">
          {row.original.invoicedFeesTotal === null
            ? "—"
            : usdFormatter.format(row.original.invoicedFeesTotal)}
        </span>
      ),
      size: 120,
      minSize: 90,
    },
    {
      id: "pickup",
      header: "Pickup",
      cell: ({ row }) => <StopCell {...stopProps(row.original.pickup)} tone="pickup" />,
      size: 240,
      minSize: 180,
      enableSorting: false,
    },
    {
      id: "delivery",
      header: "Delivery",
      cell: ({ row }) => <StopCell {...stopProps(row.original.delivery)} tone="delivery" />,
      size: 240,
      minSize: 180,
      enableSorting: false,
    },
    {
      id: "files",
      header: "Files",
      cell: ({ row }) => (
        <FilesCell folders={row.original.folders} onDownloadFile={onDownloadFile} />
      ),
      size: 200,
      minSize: 140,
      enableSorting: false,
    },
    {
      id: "tags",
      header: "Tags",
      cell: ({ row }) => <TagBadgeList tags={row.original.tags} />,
      size: 190,
      minSize: 130,
      enableSorting: false,
    },
    {
      id: "dispatcher",
      accessorKey: "dispatcherName",
      header: "Dispatcher",
      cell: ({ row }) =>
        row.original.dispatcherName ? (
          <DispatcherPageLink
            dispatcherUuid={row.original.dispatcherId}
            name={row.original.dispatcherName}
            className="truncate"
          />
        ) : (
          <span className="truncate text-label-secondary">{dash(row.original.dispatcherName)}</span>
        ),
      size: 160,
      minSize: 120,
    },
    {
      id: "status",
      accessorKey: "status",
      header: "Status",
      cell: ({ row }) => {
        const config = AR_AVAILABLE_LOAD_STATUS_CONFIG[row.original.status];
        return (
          <OutlineStatusBadge
            label={config?.label ?? row.original.status}
            className={config?.textClassName}
            showCheck={config?.showCheck}
          />
        );
      },
      size: 130,
      minSize: 110,
    },
  ];
}
