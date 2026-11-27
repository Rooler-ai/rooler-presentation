import type { ColumnDef } from "@/shared/ui/data-grid-table";

import type { ArInvoiceRead } from "@/shared/api/generated/models";
import {
  BrokerPageLink,
  DispatcherPageLink,
  DriverPageLink,
  FilesCell,
  HoverPrefetchLink,
  OutlineStatusBadge,
  StopCell,
  companyColumn,
} from "@/shared/ui";
import { IconFile06 } from "@/shared/ui/icons";

import {
  formatArDate,
  formatArDateTime,
  formatArMoney,
  formatArRate,
  formatArStatus,
  formatArWaypointPlace,
} from "../lib/formatters";
import { AR_LOAD_INVOICE_STATUS_CONFIG } from "../model/load-invoice-status-config";
import { AR_LOAD_STATUS_CONFIG } from "../model/load-status-config";

export interface ArInvoiceColumnsActions {
  onOpenLoad?: (loadUuid: string) => void;
  /**
   * URL of the invoice's detail page, `?from=` included — build it with
   * `invoicePageHref`, as the For Review tab does. Omit to render the
   * invoice number as plain text.
   */
  invoiceHref?: (invoiceUuid: string) => string;
  /** Opens the batch this invoice sits in — drives the `Batch` column. Omit to
   * render the batch number as plain text. */
  onOpenBatch?: (batchUuid: string) => void;
  /** Opens the load's invoice PDF in the viewer sheet — drives the `Invoice PDF` column. */
  onViewInvoicePdf?: (load: ArInvoiceRead) => void;
  /**
   * Add the invoice's Company column — only while the page spans several
   * companies (`useShowCompanyColumn()`); under one it would repeat one name.
   */
  showCompany?: boolean;
}

const joinNames = (names: (string | null | undefined)[]): string =>
  names
    .map((name) => name?.trim())
    .filter(Boolean)
    .join(", ");

const money = (value: string | null | undefined): string => (value ? formatArMoney(value) : "—");
const dateTime = (value: string | null | undefined): string =>
  value ? formatArDateTime(value) : "—";
const yesNo = (value: boolean | null | undefined): string =>
  value == null ? "—" : value ? "Yes" : "No";
const count = (value: number | null | undefined): string =>
  value == null ? "—" : value.toLocaleString("en-US");

/** `ArWaypointBrief` → the primitives `StopCell` renders. */
const stopProps = (waypoint: ArInvoiceRead["first_waypoint"]) => {
  const address = formatArWaypointPlace(waypoint);
  return {
    order: waypoint?.order ?? null,
    address: address === "—" ? null : address,
    date: formatArDate(waypoint?.scheduled_start_date ?? null),
  };
};

const textCell = (value: string) => <span className="block truncate text-sm">{value}</span>;
const moneyCell = (value: string) => <span className="text-sm tabular-nums">{value}</span>;

/**
 * Invoices tab columns — every field `ArInvoiceRead` carries, not just the Figma subset
 * (280:19703). The rows are the same shape the batch panel shows; this surfaces the load's
 * dispatch context *and* its billing figures. The `DataGridTable` (persisted per `tableId`)
 * lets users hide / reorder / pin the columns they don't need, so the default is everything.
 *
 * Nested collections (`payments`, `fees`) are intentionally left to the invoice-line detail.
 */
export function getArInvoiceColumns({
  onOpenLoad,
  invoiceHref,
  onOpenBatch,
  onViewInvoicePdf,
  showCompany = false,
}: ArInvoiceColumnsActions = {}): ColumnDef<ArInvoiceRead>[] {
  return [
    {
      id: "invoice_number",
      accessorKey: "invoice_number",
      header: "Invoice Number",
      // The invoice number is the link to the invoice's detail page, as in the
      // For Review tab's batch loads. A real anchor, so the target shows in
      // the status bar and middle-click opens it in a new tab.
      cell: ({ row }) => {
        const label = row.original.invoice_number?.trim() || "—";

        if (!invoiceHref || label === "—") return textCell(label);

        return (
          <HoverPrefetchLink
            href={invoiceHref(row.original.uuid)}
            onClick={(e) => e.stopPropagation()}
            className="block truncate text-sm font-medium tabular-nums text-primary hover:underline"
          >
            {label}
          </HoverPrefetchLink>
        );
      },
      size: 150,
      minSize: 110,
      enableSorting: false,
    },
    ...(showCompany
      ? [
          companyColumn<ArInvoiceRead>((invoice) => invoice.company, {
            enableSorting: false,
          }),
        ]
      : []),
    {
      id: "batch",
      accessorFn: (row) => row.batch?.reference_number ?? "",
      header: "Batch",
      // No batch means the invoice exists but no batch has swept it up yet —
      // a real state, not missing data.
      cell: ({ row }) => {
        const batch = row.original.batch;
        const label = batch?.reference_number?.trim();
        if (!batch || !label) return textCell("—");
        if (!onOpenBatch) return textCell(label);

        return (
          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation();
              onOpenBatch(batch.uuid);
            }}
            className="block max-w-full truncate text-left text-sm font-medium tabular-nums text-primary hover:underline"
          >
            {label}
          </button>
        );
      },
      size: 150,
      minSize: 120,
    },
    {
      id: "load_number",
      // The number lives on the nested `load` since the AR contract change
      // (2026-09); an accessor keeps client sort and copy-as-text working.
      accessorFn: (row) => row.load.load_number ?? row.load.internal_id ?? "",
      header: "Load Number",
      cell: ({ row }) => {
        const loadUuid = row.original.load.uuid;
        const loadNumber = row.original.load.load_number?.trim() || "—";
        const internalId = row.original.load.internal_id?.trim();

        return (
          <div className="flex min-w-0 flex-col leading-tight">
            {onOpenLoad && loadUuid ? (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onOpenLoad(loadUuid);
                }}
                className="truncate text-left text-sm font-medium text-primary hover:underline"
              >
                {loadNumber}
              </button>
            ) : (
              <span className="truncate text-sm font-medium">{loadNumber}</span>
            )}
            {internalId ? (
              <span className="truncate text-xs text-label-tertiary">{internalId}</span>
            ) : null}
          </div>
        );
      },
      size: 150,
      minSize: 120,
      enableSorting: false,
    },
    {
      id: "invoice_pdf",
      // Not just "Invoice" — `invoice_amount` already owns that header.
      header: "Invoice PDF",
      // The invoice document, rendered live server-side, so the button is
      // offered for every line — including one with no invoice number yet.
      cell: ({ row }) => {
        const loadUuid = row.original.load.uuid;
        if (!onViewInvoicePdf || !loadUuid) return <span className="text-muted-foreground">—</span>;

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
      id: "load_invoice_status",
      header: "Invoice Status",
      accessorKey: "load_invoice_status",
      cell: ({ row }) => {
        const status = row.original.load_invoice_status;
        const config = AR_LOAD_INVOICE_STATUS_CONFIG[status];
        return (
          <OutlineStatusBadge
            label={config?.label ?? formatArStatus(status)}
            className={config?.textClassName}
            icon={config?.icon}
          />
        );
      },
      size: 150,
      minSize: 120,
      enableSorting: false,
    },
    {
      id: "load_status",
      accessorKey: "load_status",
      header: "Load Status",
      cell: ({ row }) => {
        const status = row.original.load_status;
        if (!status) return <span className="text-muted-foreground">—</span>;
        const config = AR_LOAD_STATUS_CONFIG[status];
        return (
          <OutlineStatusBadge
            label={config?.label ?? formatArStatus(status)}
            className={config?.textClassName}
            showCheck={config?.showCheck}
          />
        );
      },
      size: 150,
      minSize: 120,
      enableSorting: false,
    },
    {
      id: "broker",
      accessorFn: (row) => row.load_broker?.name ?? "",
      header: "Broker",
      // The name is the link (project convention), as the Dispatcher and
      // Drivers cells beside it are.
      cell: ({ row }) => {
        const broker = row.original.load_broker;
        if (!broker?.name?.trim()) return textCell("—");

        return <BrokerPageLink brokerUuid={broker.uuid} name={broker.name} className="truncate" />;
      },
      size: 176,
      minSize: 140,
      enableSorting: false,
    },
    {
      id: "dispatcher",
      header: "Dispatcher",
      cell: ({ row }) =>
        row.original.dispatcher?.user?.full_name?.trim() ? (
          <DispatcherPageLink
            dispatcherUuid={row.original.dispatcher.uuid}
            name={row.original.dispatcher.user.full_name}
            className="truncate"
          />
        ) : (
          textCell("—")
        ),
      size: 176,
      minSize: 140,
      enableSorting: false,
    },
    {
      id: "drivers",
      accessorFn: (row) => joinNames((row.drivers ?? []).map((driver) => driver.name)),
      header: "Drivers",
      // Each driver is its own link — a team load names two people, and either
      // one is who you meant to open.
      cell: ({ row }) => {
        const drivers = (row.original.drivers ?? []).filter((driver) => driver.name?.trim());
        if (!drivers.length) return textCell("—");

        return (
          <span className="flex min-w-0 items-center gap-1 text-sm">
            {drivers.map((driver, index) => (
              <span key={driver.uuid} className="min-w-0 truncate">
                <DriverPageLink driverUuid={driver.uuid} name={driver.name} className="truncate" />
                {index < drivers.length - 1 ? "," : null}
              </span>
            ))}
          </span>
        );
      },
      size: 176,
      minSize: 140,
      enableSorting: false,
    },
    {
      id: "pickup",
      header: "Pickup",
      cell: ({ row }) => <StopCell {...stopProps(row.original.first_waypoint)} tone="pickup" />,
      size: 240,
      minSize: 180,
      enableSorting: false,
    },
    {
      id: "delivery",
      header: "Delivery",
      cell: ({ row }) => <StopCell {...stopProps(row.original.last_waypoint)} tone="delivery" />,
      size: 240,
      minSize: 180,
      enableSorting: false,
    },
    {
      id: "files",
      header: "Files",
      // `ArInvoiceRead.folders` — the load's document tree, same source the
      // completed-loads picker uses. Chips download through the storage path.
      cell: ({ row }) => <FilesCell folders={row.original.folders} />,
      size: 200,
      minSize: 140,
      enableSorting: false,
    },
    {
      id: "line_amount",
      header: "Rate",
      accessorKey: "line_amount",
      cell: ({ row }) => moneyCell(money(row.original.line_amount)),
      size: 130,
      minSize: 110,
      enableSorting: false,
    },
    {
      id: "invoice_amount",
      header: "Invoice",
      accessorKey: "invoice_amount",
      cell: ({ row }) => moneyCell(money(row.original.invoice_amount)),
      size: 130,
      minSize: 110,
      enableSorting: false,
    },
    {
      id: "invoiced_fees_total",
      header: "Fees",
      accessorKey: "invoiced_fees_total",
      cell: ({ row }) => moneyCell(money(row.original.invoiced_fees_total)),
      size: 120,
      minSize: 100,
      enableSorting: false,
    },
    {
      id: "billed_total",
      header: "Billed",
      accessorKey: "billed_total",
      cell: ({ row }) => moneyCell(money(row.original.billed_total)),
      size: 130,
      minSize: 110,
      enableSorting: false,
    },
    {
      id: "amount_received",
      header: "Received",
      accessorKey: "amount_received",
      cell: ({ row }) => moneyCell(money(row.original.amount_received)),
      size: 130,
      minSize: 110,
      enableSorting: false,
    },
    {
      id: "short_paid",
      header: "Short Paid",
      accessorKey: "short_paid",
      cell: ({ row }) => moneyCell(money(row.original.short_paid)),
      size: 130,
      minSize: 110,
      enableSorting: false,
    },
    {
      id: "advance_rate",
      header: "Advance %",
      cell: ({ row }) => moneyCell(formatArRate(row.original.advance_rate)),
      size: 120,
      minSize: 100,
      enableSorting: false,
    },
    {
      id: "advance_amount",
      header: "Advance",
      accessorKey: "advance_amount",
      cell: ({ row }) => moneyCell(money(row.original.advance_amount)),
      size: 130,
      minSize: 110,
      enableSorting: false,
    },
    {
      id: "reserve_amount",
      header: "Reserve",
      accessorKey: "reserve_amount",
      cell: ({ row }) => moneyCell(money(row.original.reserve_amount)),
      size: 130,
      minSize: 110,
      enableSorting: false,
    },
    {
      id: "factoring",
      header: "Factoring",
      // One column, not two: `factoring_fee_amount` is gone from the payload, and
      // the factor's identity now rides along on `factoring`. Name over the rate
      // actually charged on this line (frozen at attach time).
      cell: ({ row }) => {
        const name = row.original.factoring?.name?.trim();
        const rate = formatArRate(row.original.factoring_fee_rate);
        if (!name && rate === "—") return <span className="text-muted-foreground">—</span>;
        return (
          <div className="flex min-w-0 flex-col leading-tight">
            <span className="truncate text-sm">{name || "—"}</span>
            {rate === "—" ? null : (
              <span className="truncate text-xs tabular-nums text-label-tertiary">{rate}</span>
            )}
          </div>
        );
      },
      size: 180,
      minSize: 140,
      enableSorting: false,
    },
    {
      id: "is_recourse",
      header: "Recourse",
      cell: ({ row }) => <span className="text-sm">{yesNo(row.original.is_recourse)}</span>,
      size: 110,
      minSize: 90,
      enableSorting: false,
    },
    {
      id: "is_delivered",
      header: "Delivered",
      cell: ({ row }) => <span className="text-sm">{yesNo(row.original.is_delivered)}</span>,
      size: 110,
      minSize: 90,
      enableSorting: false,
    },
    {
      id: "broker_terms_days",
      header: "Broker Terms",
      cell: ({ row }) => moneyCell(count(row.original.broker_terms_days)),
      size: 140,
      minSize: 110,
      enableSorting: false,
    },
    {
      id: "invoice_terms_days",
      header: "Invoice Terms",
      cell: ({ row }) => moneyCell(count(row.original.invoice_terms_days)),
      size: 140,
      minSize: 110,
      enableSorting: false,
    },
    {
      id: "invoice_terms_statement",
      header: "Terms",
      cell: ({ row }) => textCell(row.original.invoice_terms_statement?.trim() || "—"),
      size: 180,
      minSize: 120,
      enableSorting: false,
    },
    {
      id: "funded_at",
      header: "Funded",
      cell: ({ row }) => (
        <span className="text-sm text-muted-foreground">{dateTime(row.original.funded_at)}</span>
      ),
      size: 190,
      minSize: 160,
      enableSorting: false,
    },
    {
      id: "reserve_released_at",
      header: "Reserve Released",
      cell: ({ row }) => (
        <span className="text-sm text-muted-foreground">
          {dateTime(row.original.reserve_released_at)}
        </span>
      ),
      size: 200,
      minSize: 170,
      enableSorting: false,
    },
    {
      id: "created_at",
      header: "Created",
      accessorKey: "created_at",
      cell: ({ row }) => (
        <span className="text-sm text-muted-foreground">{dateTime(row.original.created_at)}</span>
      ),
      size: 190,
      minSize: 160,
      enableSorting: false,
    },
    {
      id: "updated_at",
      header: "Updated",
      accessorKey: "updated_at",
      cell: ({ row }) => (
        <span className="text-sm text-muted-foreground">{dateTime(row.original.updated_at)}</span>
      ),
      size: 190,
      minSize: 160,
      enableSorting: false,
    },
  ];
}
