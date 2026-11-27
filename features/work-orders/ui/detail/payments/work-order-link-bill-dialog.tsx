"use client";

import { useEffect, useMemo, useState } from "react";

import { useDebouncedValue } from "@/shared/hooks";
import { logger } from "@/shared/lib";
import { cn } from "@/shared/lib/cn";
import {
  DataGridTable,
  FormModal,
  FormModalFooter,
  SearchField,
  StatusBadge,
  TruncatedText,
  showApiErrorToast,
  showSuccessToast,
} from "@/shared/ui";
import { Switch } from "@/shared/ui/components/switch";
import type { ColumnDef } from "@/shared/ui/data-grid-table";

import {
  useBillOptionsQuery,
  useLinkWorkOrderBillMutation,
  useWorkOrderBillsQuery,
} from "../../../hooks/use-work-order-bills";
import { formatWoDate, formatWoMoney } from "../../../lib/formatters";
import { billStatusPresentation } from "../../../model/payments";
import {
  WorkOrderBillReadLink,
  type WorkOrderBillOption,
  type WorkOrderRead,
} from "../../../model/types";

/** A blank cell, the way the app's other tables draw it. */
const BLANK = <span className="text-muted-foreground">—</span>;

export interface WorkOrderLinkBillDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  workOrder: Pick<WorkOrderRead, "uuid" | "vendor">;
}

/**
 * Link a shop bill to the work order (BAC-522 Q4): the shop's invoice is a bill
 * entered by hand in Accounting › Bills, picked here from `GET /accounting/bills`
 * (needs `bills:read`) and linked with `POST …/bills`. A work order can carry
 * several (backend c95d9301 — a supplemental invoice, a statement covering
 * several work orders); the ones already linked show as such and can't be picked
 * again. The search starts on the work order's vendor — the shop — and can widen
 * to every vendor.
 */
export function WorkOrderLinkBillDialog({
  open,
  onOpenChange,
  workOrder,
}: WorkOrderLinkBillDialogProps) {
  const vendor = workOrder.vendor ?? null;
  const [search, setSearch] = useState("");
  const [onlyVendor, setOnlyVendor] = useState(true);
  const [selected, setSelected] = useState<string | null>(null);
  const debouncedSearch = useDebouncedValue(search);
  const linkBill = useLinkWorkOrderBillMutation(workOrder.uuid);
  // The Bills table's own query (same cache): which shop bills are linked already.
  const { data: workOrderBills } = useWorkOrderBillsQuery(workOrder.uuid);
  const linkedUuids = useMemo(
    () =>
      new Set(
        (workOrderBills ?? [])
          .filter((bill) => bill.link === WorkOrderBillReadLink.work_order)
          .map((bill) => bill.uuid),
      ),
    [workOrderBills],
  );

  useEffect(() => {
    if (!open) return;
    setSearch("");
    setOnlyVendor(true);
    setSelected(null);
  }, [open]);

  const vendorUuid = vendor && onlyVendor ? vendor.uuid : null;
  const { data, isLoading, isFetching, isError } = useBillOptionsQuery({
    search: debouncedSearch,
    vendorUuid,
    enabled: open,
  });
  const bills = useMemo(() => data?.items ?? [], [data]);
  // A pick the search or the vendor switch has since hidden is not linked blind.
  const selectedVisible =
    selected !== null && !linkedUuids.has(selected) && bills.some((bill) => bill.uuid === selected);

  const columns = useMemo<ColumnDef<WorkOrderBillOption>[]>(
    () => [
      {
        id: "bill",
        accessorKey: "reference_number",
        header: () => <span>Bill</span>,
        cell: ({ row }) => (
          <span className="flex min-w-0 items-center gap-2">
            <span className="truncate font-medium">
              {row.original.reference_number?.trim() || "Bill"}
            </span>
            {linkedUuids.has(row.original.uuid) ? (
              <span className="shrink-0 text-xs text-muted-foreground">Linked</span>
            ) : null}
          </span>
        ),
        size: 160,
        minSize: 120,
      },
      {
        id: "vendor",
        header: () => <span>Vendor</span>,
        cell: ({ row }) =>
          row.original.vendor?.name ? (
            <TruncatedText>{row.original.vendor.name}</TruncatedText>
          ) : (
            BLANK
          ),
        size: 180,
        minSize: 120,
        meta: { grow: true },
      },
      {
        id: "status",
        accessorKey: "status",
        header: () => <span>Status</span>,
        cell: ({ row }) => {
          const status = billStatusPresentation(row.original.status);
          return <StatusBadge label={status.label} color={status.color} />;
        },
        size: 110,
        minSize: 100,
      },
      {
        id: "bill_date",
        accessorKey: "bill_date",
        header: () => <span>Bill date</span>,
        cell: ({ row }) => <span>{formatWoDate(row.original.bill_date)}</span>,
        size: 120,
        minSize: 110,
      },
      {
        id: "total",
        accessorKey: "total_net",
        header: () => <span>Total</span>,
        cell: ({ row }) => (
          <span className="tabular-nums">{formatWoMoney(row.original.total_net)}</span>
        ),
        size: 120,
        minSize: 100,
      },
    ],
    [linkedUuids],
  );

  const close = () => {
    if (!linkBill.isPending) onOpenChange(false);
  };

  const handleLink = async () => {
    if (!selected || !selectedVisible) return;
    try {
      await linkBill.mutateAsync(selected);
      showSuccessToast("Bill linked.");
      onOpenChange(false);
    } catch (error) {
      logger.captureException(error, { source: "work-orders/bills/link" });
      showApiErrorToast(error, "Couldn't link the bill.");
    }
  };

  const emptyText = debouncedSearch.trim()
    ? "No bills match the search."
    : vendorUuid
      ? `No bills for ${vendor?.name ?? "this vendor"} yet.`
      : "No bills yet.";

  return (
    <FormModal
      open={open}
      onOpenChange={(next) => {
        if (!next) close();
      }}
      title="Link a bill"
      size="lg"
      keepOnOutsidePress
      footer={
        <FormModalFooter
          onSubmit={() => void handleLink()}
          onCancel={close}
          submitLabel="Link bill"
          pendingLabel="Linking…"
          isPending={linkBill.isPending}
          submitDisabled={!selectedVisible}
        />
      }
    >
      <div className="flex flex-col gap-3">
        <p className="text-sm/5 text-label-secondary">
          Pick the shop&apos;s invoice — a bill entered in Accounting › Bills. A work order can
          carry several.
        </p>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <SearchField
            aria-label="Search bills"
            value={search}
            onChange={setSearch}
            placeholder="Search bills"
            className="min-w-0 flex-1"
          />
          {vendor ? (
            <label className="flex shrink-0 items-center gap-2 text-sm/5 text-label">
              <Switch checked={onlyVendor} onCheckedChange={setOnlyVendor} />
              <span className="max-w-60 truncate">Only {vendor.name ?? "this vendor"}</span>
            </label>
          ) : null}
        </div>
        {isError ? (
          <p className="rounded-xl border border-line p-6 text-center text-sm text-muted-foreground">
            Couldn&apos;t load the bills.
          </p>
        ) : (
          <DataGridTable
            tableId="work-order-link-bill"
            columns={columns}
            data={bills}
            getRowId={(row) => row.uuid}
            isLoading={isLoading || (isFetching && bills.length === 0)}
            renderToolbar={() => null}
            compactLayout
            autoHeight
            virtualized={false}
            estimatedRowHeight={44}
            enableUserColumnPinLeft={false}
            enableUserColumnPinRight={false}
            emptyState={emptyText}
            onRowClick={(row) => {
              if (!linkedUuids.has(row.uuid)) setSelected(row.uuid);
            }}
            getRowClassName={(row) =>
              linkedUuids.has(row.uuid)
                ? "cursor-default opacity-60"
                : cn("cursor-pointer", row.uuid === selected && "bg-primary/10 hover:bg-primary/10")
            }
          />
        )}
      </div>
    </FormModal>
  );
}
