"use client";

import { useCallback, useMemo } from "react";
import { ArrowLeft, Banknote, Hash, Link2, Route, User } from "lucide-react";
import type { ColumnDef } from "@/shared/ui/data-grid-table";

import { Badge } from "@/shared/ui/components/badge";
import { Button } from "@/shared/ui/components/button";
import { DataGridTable } from "@/shared/ui/data-grid-table";
import { BulkActionButton } from "@/shared/ui/table-toolbar";
import { showErrorToast, showSuccessToast, useScopedRouter } from "@/shared/ui";
import { useScopedHref } from "@/shared/tenancy";
import { getApiErrorMessage } from "@/shared/lib/errors";
import { useInfiniteDriverPayrollLinesQuery } from "@/features/accounting/ap";

import { useCreateBillStatementLinkMutation } from "../../hooks/use-bill-statement-links";
import { formatBillMoney } from "../../lib/formatters";
import { ColumnHeader } from "../column-header";

export interface StatementLinkPanelProps {
  billUuid: string;
  batchUuid: string;
  /** DPL uuids already linked to this bill (excluded from the picker). */
  linkedDplUuids: Set<string>;
  /** Fired after a successful link (e.g. to switch back to the linked view). */
  onLinked?: () => void;
  /** Renders a "Back" button in the toolbar that returns to the linked view. */
  onBack?: () => void;
}

interface StatementRow {
  dplUuid: string;
  runUuid: string;
  statement: string;
  driver: string;
  status: string;
  trips: number;
  net: string;
}

/** Embedded picker of driver payroll lines (settlements) available to link to
 * this bill. Lives in the "Link statement" sub-view of the Statements section. */
export function StatementLinkPanel({
  billUuid,
  batchUuid,
  linkedDplUuids,
  onLinked,
  onBack,
}: StatementLinkPanelProps) {
  const scopedHref = useScopedHref();
  const router = useScopedRouter();
  const {
    rows: dplRows,
    isLoading,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
  } = useInfiniteDriverPayrollLinesQuery({});

  const rows = useMemo<StatementRow[]>(
    () =>
      dplRows
        .filter((r) => !linkedDplUuids.has(r.uuid))
        .map((r) => ({
          dplUuid: r.uuid,
          runUuid: r.run_uuid,
          statement: r.statement_number ?? "Draft settlement",
          driver: r.driver_name,
          status: r.status,
          trips: r.total_trips,
          net: formatBillMoney(r.total_net),
        })),
    [dplRows, linkedDplUuids],
  );

  // Come back to this bill (not the run) when leaving the settlement — a full
  // scoped href, since the settlement page navigates to it as given.
  const openSettlement = useCallback(
    (runUuid: string, dplUuid: string) => {
      if (!runUuid) return;
      const returnTo = scopedHref(`/accounting/bills/${batchUuid}/${billUuid}`);
      const qs = new URLSearchParams({ returnTo, backLabel: "Back to bill" });
      router.push(
        `/accounting/accounts-payable/runs/${runUuid}/settlements/${dplUuid}?${qs.toString()}`,
      );
    },
    [scopedHref, router, batchUuid, billUuid],
  );

  const createMutation = useCreateBillStatementLinkMutation();

  const link = async (dplUuids: string[]) => {
    if (!dplUuids.length) return;
    try {
      for (const driver_payroll_line_uuid of dplUuids) {
        await createMutation.mutateAsync({
          billUuid,
          batchUuid,
          data: { driver_payroll_line_uuid },
        });
      }
      showSuccessToast(`Linked ${dplUuids.length} statement${dplUuids.length === 1 ? "" : "s"}.`);
      onLinked?.();
    } catch (error) {
      // No longer a pure drilldown — linking now recomputes the owner's share
      // and can refuse outright (no owner contract covering the vehicle, the
      // settlement's run isn't committed yet, or it falls outside the bill's
      // period). The backend already names which one; only the fallback here
      // is generic.
      showErrorToast(getApiErrorMessage(error, "Could not link this statement to the bill."));
    }
  };

  const columns = useMemo<ColumnDef<StatementRow>[]>(
    () => [
      {
        id: "statement",
        header: () => <ColumnHeader icon={Hash} label="Statement" />,
        accessorKey: "statement",
        cell: ({ row }) => (
          <Button
            variant="link"
            className="h-auto justify-start p-0 text-sm font-medium"
            disabled={!row.original.runUuid}
            onClick={(e) => {
              e.stopPropagation();
              openSettlement(row.original.runUuid, row.original.dplUuid);
            }}
          >
            {row.original.statement}
          </Button>
        ),
        size: 160,
        minSize: 120,
      },
      {
        id: "driver",
        header: () => <ColumnHeader icon={User} label="Driver" />,
        cell: ({ row }) => (
          <span className="truncate text-muted-foreground">{row.original.driver}</span>
        ),
        size: 200,
        minSize: 140,
        enableSorting: false,
      },
      {
        id: "status",
        header: "Status",
        cell: ({ row }) => (
          <Badge variant="outline" className="font-normal capitalize">
            {row.original.status.replace(/_/g, " ")}
          </Badge>
        ),
        size: 120,
        minSize: 100,
        enableSorting: false,
      },
      {
        id: "trips",
        header: () => <ColumnHeader icon={Route} label="Trips" />,
        cell: ({ row }) => <span className="tabular-nums">{row.original.trips}</span>,
        size: 90,
        minSize: 70,
      },
      {
        id: "net",
        header: () => <ColumnHeader icon={Banknote} label="Net" />,
        cell: ({ row }) => <span className="font-medium tabular-nums">{row.original.net}</span>,
        size: 130,
        minSize: 100,
      },
    ],
    [openSettlement],
  );

  const backButton = onBack ? (
    <Button size="sm" variant="ghost" onClick={onBack}>
      <ArrowLeft className="mr-1.5 h-3.5 w-3.5" /> Back
    </Button>
  ) : null;

  return (
    <div className="flex max-h-[min(420px,45vh)] min-h-[140px] flex-col">
      <DataGridTable<StatementRow, unknown>
        tableId={`bill-statement-link-${billUuid}`}
        columns={columns}
        data={rows}
        getRowId={(row) => row.dplUuid}
        isLoading={isLoading}
        fetchNextPage={fetchNextPage}
        hasNextPage={hasNextPage}
        isFetchingNextPage={isFetchingNextPage}
        renderToolbarLeft={backButton ? () => backButton : undefined}
        renderBeforeBody={
          <div className="flex items-baseline gap-2">
            <span className="text-sm font-medium text-foreground">Link a settlement</span>
            <span className="text-xs text-muted-foreground">
              Driver payroll lines not yet linked to this bill
            </span>
          </div>
        }
        enableSelection
        renderBulkActions={(selected, _table, { clearSelection }) => (
          <div className="flex items-center gap-2">
            {backButton}
            <BulkActionButton
              tone="success"
              selectedCount={selected.length}
              onClearSelection={clearSelection}
              label={createMutation.isPending ? "Linking…" : "Link"}
              icon={<Link2 className="h-4 w-4" />}
              disabled={createMutation.isPending}
              onClick={() => void link(selected.map((r) => r.dplUuid))}
            />
          </div>
        )}
        compactLayout
        flushToolbar
        unclippedToolbar
        virtualized={false}
        estimatedRowHeight={40}
        enableUserColumnPinLeft={false}
        enableUserColumnPinRight={false}
      />
    </div>
  );
}
