import type { ColumnDef } from "@/shared/ui/data-grid-table";

import type { ArInvoiceRead, WaypointBrief } from "@/shared/api/generated/models";
import {
  BrokerPageLink,
  DispatcherPageLink,
  DriverPageLink,
  FilesCell,
  OutlineStatusBadge,
  StopCell,
  HoverPrefetchLink,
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
import {
  AR_LOAD_DELIVERY_CONFIG,
  AR_LOAD_INVOICE_STATUS_CONFIG,
} from "../model/load-invoice-status-config";
import { AR_LOAD_STATUS_CONFIG } from "../model/load-status-config";

const formatOptionalMoney = (value: string | null | undefined) =>
  value ? formatArMoney(value) : "—";

const moneyCell = (value: string | null | undefined) => (
  <span className="tabular-nums">{formatOptionalMoney(value)}</span>
);

/** `WaypointBrief` → the primitives `StopCell` renders. */
const stopProps = (waypoint: WaypointBrief | null | undefined) => {
  const address = formatArWaypointPlace(waypoint);
  return {
    order: waypoint?.order ?? null,
    address: address === "—" ? null : address,
    date: formatArDate(waypoint?.scheduled_start_date ?? null),
  };
};

export type ArBatchLoadsColumnsActions = {
  onOpenLoad?: (loadUuid: string) => void;
  /**
   * URL of the invoice's detail page, `?from=` included — build it with
   * `invoicePageHref` so the page's back arrow returns to this exact
   * table state. Omit to render the invoice number as plain text.
   */
  invoiceHref?: (invoiceUuid: string) => string;
  /** Opens the load's invoice PDF in the viewer sheet — drives the `Invoice` column. */
  onViewInvoicePdf?: (load: ArInvoiceRead) => void;
};

/**
 * Loads inside an AR batch.
 *
 * Reads like the completed-loads picker (`getArAvailableLoadColumns`) — same
 * plain-text headers, stacked load-number/internal-id cell, numbered pickup and
 * delivery stops, outline status pill — but carries the batch's own fields:
 * the invoice number and the money that hangs off the batch line (rate,
 * invoice, received, short paid) instead of the picker's files and tags, which
 * `ArInvoiceRead` does not include.
 *
 * The full ~30-field view of the same row lives in `getArInvoiceColumns`.
 */
export const getArBatchLoadsColumns = (
  actions?: ArBatchLoadsColumnsActions,
): ColumnDef<ArInvoiceRead>[] => [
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
      const openLoad = actions?.onOpenLoad;

      return (
        <div className="flex min-w-0 flex-col leading-tight">
          {openLoad && loadUuid ? (
            // The load number itself is the link (project convention), rather
            // than a separate hover "Open" button.
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                openLoad(loadUuid);
              }}
              className="truncate text-left font-medium text-primary hover:underline"
            >
              {loadNumber}
            </button>
          ) : (
            <span className="truncate font-medium">{loadNumber}</span>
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
    accessorKey: "invoice_number",
    header: "Invoice Number",
    // The invoice number itself is the link to the invoice's page — styled
    // exactly like the load number beside it (underline on hover, no arrow, no
    // hover "Open" button). A real anchor, so the target shows in the status
    // bar and middle-click opens it in a new tab.
    cell: ({ row }) => {
      const href = actions?.invoiceHref;
      const label = row.original.invoice_number?.trim() || "—";

      if (!href || label === "—") {
        return <span className="block truncate text-sm tabular-nums">{label}</span>;
      }

      return (
        <HoverPrefetchLink
          href={href(row.original.uuid)}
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
    // Not just "Invoice" — `invoice_amount` already owns that header.
    header: "Invoice PDF",
    // The invoice document, on its own column. Rendered live server-side, so
    // the button is offered for every line — including one that has not been
    // assigned an invoice number yet.
    cell: ({ row }) => {
      const viewInvoicePdf = actions?.onViewInvoicePdf;
      const loadUuid = row.original.load.uuid;
      if (!viewInvoicePdf || !loadUuid) return <span className="text-muted-foreground">—</span>;

      return (
        <button
          type="button"
          title="View invoice PDF"
          aria-label="View invoice PDF"
          onClick={(e) => {
            e.stopPropagation();
            viewInvoicePdf(row.original);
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
    accessorFn: (row) =>
      (row.drivers ?? [])
        .map((driver) => driver.name?.trim())
        .filter(Boolean)
        .join(", "),
    header: "Drivers",
    // Each driver is its own link — a team load names two people, and either
    // one is who you meant to open.
    cell: ({ row }) => {
      const drivers = (row.original.drivers ?? []).filter((driver) => driver.name?.trim());
      if (!drivers.length) return <span className="block truncate text-label-secondary">—</span>;

      return (
        <span className="flex min-w-0 items-center gap-1">
          {drivers.map((driver, index) => (
            <span key={driver.uuid} className="min-w-0 truncate">
              <DriverPageLink driverUuid={driver.uuid} name={driver.name} className="truncate" />
              {index < drivers.length - 1 ? "," : null}
            </span>
          ))}
        </span>
      );
    },
    size: 170,
    minSize: 120,
    enableSorting: false,
  },
  {
    id: "broker",
    accessorFn: (row) => row.load_broker?.name ?? "—",
    header: "Broker",
    // The name is the link (project convention), as in the Dispatcher and
    // Drivers cells beside it.
    cell: ({ row }) => {
      const broker = row.original.load_broker;
      if (!broker?.name?.trim()) return <span className="block truncate text-sm">—</span>;

      return <BrokerPageLink brokerUuid={broker.uuid} name={broker.name} className="truncate" />;
    },
    size: 200,
    minSize: 150,
  },
  {
    id: "line_amount",
    accessorKey: "line_amount",
    header: "Rate",
    cell: ({ row }) => (
      <span className="tabular-nums font-medium">
        {formatOptionalMoney(row.original.line_amount)}
      </span>
    ),
    size: 130,
    minSize: 110,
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
    id: "invoice_amount",
    accessorKey: "invoice_amount",
    header: "Invoice",
    cell: ({ row }) => moneyCell(row.original.invoice_amount),
    size: 130,
    minSize: 110,
  },
  {
    id: "amount_received",
    accessorKey: "amount_received",
    header: "Received",
    cell: ({ row }) => moneyCell(row.original.amount_received),
    size: 130,
    minSize: 110,
  },
  {
    id: "short_paid",
    accessorKey: "short_paid",
    header: "Short Paid",
    cell: ({ row }) => moneyCell(row.original.short_paid),
    size: 130,
    minSize: 110,
  },
  {
    id: "factoring",
    header: "Factoring",
    // The factor this line bills through, over the rate actually charged on it.
    // `factoring_fee_rate` is frozen at attach time (a fraction); `factoring.fee_pct`
    // is the factor's current setting and will differ once the fee is edited.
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
    id: "dispatcher",
    accessorFn: (row) => row.dispatcher?.user?.full_name ?? "—",
    header: "Dispatcher",
    cell: ({ row }) =>
      row.original.dispatcher?.user?.full_name?.trim() ? (
        <DispatcherPageLink
          dispatcherUuid={row.original.dispatcher.uuid}
          name={row.original.dispatcher.user.full_name}
          className="truncate"
        />
      ) : (
        <span className="block truncate text-label-secondary">—</span>
      ),
    size: 160,
    minSize: 120,
    enableSorting: false,
  },
  {
    id: "load_invoice_status",
    accessorKey: "load_invoice_status",
    header: "Invoice Status",
    // Display-only, matching the load-status pill. Invoice status changes
    // through the table's bulk actions (Mark as Invoiced / Mark as paid) or a
    // partial payment — never by editing the cell.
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
    minSize: 130,
  },
  {
    id: "is_delivered",
    accessorKey: "is_delivered",
    header: "Delivered",
    // Only meaningful once the batch has been sent: a pending batch has shipped
    // nothing, so an "undelivered" pill on every line would be noise. Undelivered
    // lines on a posted / delivery_failed batch are what Resend and Mark delivered
    // act on, so this is how you find them.
    cell: ({ row }) => {
      const config = row.original.is_delivered
        ? AR_LOAD_DELIVERY_CONFIG.delivered
        : AR_LOAD_DELIVERY_CONFIG.undelivered;
      return (
        <OutlineStatusBadge
          label={config.label}
          className={config.textClassName}
          icon={config.icon}
        />
      );
    },
    size: 140,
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
    size: 140,
    minSize: 120,
  },
  {
    id: "created_at",
    accessorKey: "created_at",
    header: "Created",
    cell: ({ row }) => (
      <span className="text-sm text-muted-foreground">
        {formatArDateTime(row.original.created_at)}
      </span>
    ),
    size: 190,
    minSize: 170,
  },
];
