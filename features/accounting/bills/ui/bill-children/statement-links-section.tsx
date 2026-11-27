"use client";

import { useState } from "react";
import { useQueries } from "@tanstack/react-query";
import type { ColumnDef } from "@/shared/ui/data-grid-table";
import { AnimatePresence, motion } from "motion/react";
import { Plus, Trash2 } from "lucide-react";

import { Badge } from "@/shared/ui/components/badge";
import { Button } from "@/shared/ui/components/button";
import { DataGridTable } from "@/shared/ui/data-grid-table";
import { BulkActionButton } from "@/shared/ui/table-toolbar";
import { ConfirmDialog, showErrorToast, showSuccessToast, useScopedRouter } from "@/shared/ui";
import { useScopedHref, useScopeKey } from "@/shared/tenancy";
import { getErrorMessage } from "@/shared/lib/errors";
import { apDriverPayrollLinesApi, apDriverPayrollLinesKeys } from "@/features/accounting/ap";

import {
  useBillStatementLinksQuery,
  useDeleteBillStatementLinkMutation,
} from "../../hooks/use-bill-statement-links";
import { formatBillMoney } from "../../lib/formatters";
import { StatementLinkPanel } from "./statement-link-panel";

interface StatementLinksSectionProps {
  billUuid: string;
  batchUuid: string;
  editable: boolean;
}

/** A linked statement enriched with its settlement (driver payroll line) detail. */
interface LinkedStatementRow {
  linkUuid: string;
  dplUuid: string;
  runUuid: string | null;
  statementNumber: string | null;
  driver: string;
  status: string | null;
  trips: number | null;
  net: string | null;
}

/** Sequential swap (mode="wait"): the current view slides down & out, then the
 * next view rises in from the same spot. */
const VIEW_TRANSITION = { duration: 0.16, ease: "easeOut" } as const;
const VIEW_OFFSET = { opacity: 0, y: 16 } as const;
const VIEW_CENTER = { opacity: 1, y: 0 } as const;

/** Statement links on a bill. Toggles between the linked-settlements table
 * (remove via bulk action) and an embedded picker of driver payroll lines. The
 * picker is only reachable while the bill is editable (draft). Each link is
 * enriched with its settlement detail so the row shows driver/status/net and the
 * statement number links through to the AP settlement (like the AP table). */
export function StatementLinksSection({
  billUuid,
  batchUuid,
  editable,
}: StatementLinksSectionProps) {
  const { rows: links, isLoading: linksLoading } = useBillStatementLinksQuery(billUuid);
  const [mode, setMode] = useState<"linked" | "link">("linked");
  const [confirm, setConfirm] = useState<{
    items: LinkedStatementRow[];
    clear: () => void;
  } | null>(null);
  const deleteMutation = useDeleteBillStatementLinkMutation();
  const scopedHref = useScopedHref();
  const router = useScopedRouter();
  const scopeKey = useScopeKey();

  const linkedDplUuids = new Set(links.map((r) => r.driver_payroll_line_uuid));

  // Pull each linked settlement's detail (driver/status/totals + run uuid for the
  // link target). The linked list is small, so per-row detail fetches are fine.
  const dplQueries = useQueries({
    queries: links.map((l) => ({
      queryKey: apDriverPayrollLinesKeys.detail(scopeKey, l.driver_payroll_line_uuid),
      queryFn: () => apDriverPayrollLinesApi.get(l.driver_payroll_line_uuid),
      enabled: Boolean(l.driver_payroll_line_uuid),
      staleTime: 60_000,
    })),
  });

  const rows: LinkedStatementRow[] = links.map((l, i) => {
    const dpl = dplQueries[i]?.data;
    return {
      linkUuid: l.uuid,
      dplUuid: l.driver_payroll_line_uuid,
      runUuid: dpl?.payroll_run.uuid ?? null,
      statementNumber: l.statement_number ?? dpl?.statement_number ?? null,
      driver: dpl?.driver.full_name ?? "—",
      status: dpl?.status ?? null,
      trips: dpl?.total_trips ?? null,
      net: l.driver_payroll_line_total_net ?? dpl?.total_net ?? null,
    };
  });

  const isEnriching = dplQueries.some((q) => q.isLoading);

  const openSettlement = (runUuid: string | null, dplUuid: string) => {
    if (!runUuid) return;
    // Come back to this bill (not the run) when leaving the settlement — a
    // full scoped href, since the settlement page navigates to it as given.
    const returnTo = scopedHref(`/accounting/bills/${batchUuid}/${billUuid}`);
    const qs = new URLSearchParams({ returnTo, backLabel: "Back to bill" });
    router.push(
      `/accounting/accounts-payable/runs/${runUuid}/settlements/${dplUuid}?${qs.toString()}`,
    );
  };

  const handleRemove = async () => {
    if (!confirm) return;
    try {
      for (const row of confirm.items) {
        await deleteMutation.mutateAsync({ billUuid, batchUuid, linkUuid: row.linkUuid });
      }
      showSuccessToast(
        `Removed ${confirm.items.length} link${confirm.items.length === 1 ? "" : "s"}.`,
      );
      confirm.clear();
      setConfirm(null);
    } catch (error) {
      showErrorToast(getErrorMessage(error));
    }
  };

  const columns: ColumnDef<LinkedStatementRow>[] = [
    {
      id: "statement_number",
      header: "Statement",
      cell: ({ row }) => (
        <Button
          variant="link"
          className="h-auto justify-start p-0 text-sm font-medium"
          disabled={!row.original.runUuid}
          onClick={() => openSettlement(row.original.runUuid, row.original.dplUuid)}
        >
          {row.original.statementNumber ?? "Open"}
        </Button>
      ),
      size: 150,
      minSize: 120,
    },
    {
      id: "driver",
      header: "Driver",
      cell: ({ row }) => (
        <span className="truncate text-muted-foreground">{row.original.driver}</span>
      ),
      size: 180,
      minSize: 130,
      enableSorting: false,
    },
    {
      id: "status",
      header: "Status",
      cell: ({ row }) =>
        row.original.status ? (
          <Badge variant="outline" className="font-normal capitalize">
            {row.original.status.replace(/_/g, " ")}
          </Badge>
        ) : (
          <span className="text-muted-foreground">—</span>
        ),
      size: 120,
      minSize: 100,
      enableSorting: false,
    },
    {
      id: "trips",
      header: "Trips",
      cell: ({ row }) => <span className="tabular-nums">{row.original.trips ?? "—"}</span>,
      size: 90,
      minSize: 70,
    },
    {
      id: "net",
      header: "Net",
      cell: ({ row }) => (
        <span className="font-medium tabular-nums">{formatBillMoney(row.original.net)}</span>
      ),
      size: 120,
      minSize: 100,
    },
  ];

  const showLink = editable && mode === "link";

  return (
    <>
      <AnimatePresence mode="wait" initial={false}>
        {showLink ? (
          <motion.div
            key="link"
            initial={VIEW_OFFSET}
            animate={VIEW_CENTER}
            exit={VIEW_OFFSET}
            transition={VIEW_TRANSITION}
          >
            <StatementLinkPanel
              billUuid={billUuid}
              batchUuid={batchUuid}
              linkedDplUuids={linkedDplUuids}
              onLinked={() => setMode("linked")}
              onBack={() => setMode("linked")}
            />
          </motion.div>
        ) : (
          <motion.div
            key="linked"
            initial={VIEW_OFFSET}
            animate={VIEW_CENTER}
            exit={VIEW_OFFSET}
            transition={VIEW_TRANSITION}
            className="flex h-full min-h-0 flex-1 flex-col"
          >
            <DataGridTable<LinkedStatementRow, unknown>
              tableId={`bill-statement-links-${billUuid}`}
              columns={columns}
              data={rows}
              getRowId={(row) => row.linkUuid}
              isLoading={linksLoading || isEnriching}
              enableSelection={editable}
              toolbarVariant="bar"
              renderToolbarAfterSettings={
                editable ? (
                  <Button
                    className="h-9 cursor-pointer rounded-[10px] px-4 shadow-none"
                    onClick={() => setMode("link")}
                  >
                    <Plus className="mr-1.5 size-4" />
                    Link statement
                  </Button>
                ) : undefined
              }
              renderBulkActions={
                editable
                  ? (selected, _table, { clearSelection }) => (
                      <BulkActionButton
                        tone="destructive"
                        selectedCount={selected.length}
                        onClearSelection={clearSelection}
                        label={deleteMutation.isPending ? "Removing…" : "Remove"}
                        icon={<Trash2 className="h-4 w-4" />}
                        disabled={deleteMutation.isPending}
                        onClick={() => setConfirm({ items: selected, clear: clearSelection })}
                      />
                    )
                  : undefined
              }
              compactLayout
              flushToolbar
              unclippedToolbar
              virtualized={false}
              estimatedRowHeight={40}
              enableUserColumnPinLeft={false}
              enableUserColumnPinRight={false}
            />
          </motion.div>
        )}
      </AnimatePresence>

      <ConfirmDialog
        open={confirm !== null}
        onOpenChange={(open) => !open && setConfirm(null)}
        contentClassName="sm:max-w-sm"
        title={
          <>
            Remove {confirm?.items.length ?? 0} statement link
            {confirm?.items.length === 1 ? "" : "s"}?
          </>
        }
        description="This unlinks the selected driver payroll lines from this bill."
        confirmLabel="Remove"
        isPending={deleteMutation.isPending}
        onConfirm={handleRemove}
      />
    </>
  );
}
