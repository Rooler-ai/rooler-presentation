"use client";

import { useEffect, useState } from "react";
import type { ColumnDef } from "@/shared/ui/data-grid-table";
import { Loader2 } from "lucide-react";

import { Badge } from "@/shared/ui/components/badge";
import { Button } from "@/shared/ui/components/button";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { Dialog, DialogContent, DialogTitle } from "@/shared/ui/components/dialog";
import { DataGridTable } from "@/shared/ui/data-grid-table";
import { DateField } from "@/shared/ui/date-field";
import { showErrorToast, showSuccessToast } from "@/shared/ui";
import { getErrorMessage } from "@/shared/lib/errors";
import { formatMoney, titleCase } from "@/shared/lib/format";
import { CONTRACT_TYPE_LABELS } from "@/shared/schemas";
import type { EnrollCandidate, ReapplyChange } from "@/shared/api/generated/models";

import {
  useChargeTariffCandidatesQuery,
  useChargeTariffDetailQuery,
  useChargeTariffReapplyPreviewQuery,
} from "../hooks/use-charge-tariffs-query";
import {
  useEnrollChargeTariffMutation,
  useReapplyChargeTariffMutation,
} from "../hooks/use-charge-tariff-mutations";

export interface ChargeTariffDetailDialogProps {
  tariffUuid: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const candidateColumns: ColumnDef<EnrollCandidate>[] = [
  { id: "driver_name", accessorKey: "driver_name", header: "Driver", size: 220, minSize: 160 },
  {
    id: "contract_type",
    header: "Contract",
    cell: ({ row }) => CONTRACT_TYPE_LABELS[row.original.contract_type],
    size: 180,
  },
  {
    id: "amount",
    header: "Amount",
    cell: ({ row }) => <span className="tabular-nums">{formatMoney(row.original.amount)}</span>,
    size: 120,
  },
  {
    id: "driver_bears",
    header: "Who pays",
    cell: ({ row }) => (row.original.driver_bears ? "Driver" : "Company"),
    size: 120,
  },
];

const reapplyColumns: ColumnDef<ReapplyChange>[] = [
  {
    id: "driver_name",
    header: "Driver",
    cell: ({ row }) => (
      <span className={row.original.skipped_reason ? "text-label-tertiary" : undefined}>
        {row.original.driver_name}
      </span>
    ),
    size: 200,
    minSize: 150,
  },
  {
    id: "amount",
    header: "Amount",
    cell: ({ row }) => (
      <span className="tabular-nums">
        {formatMoney(row.original.from_amount)} → {formatMoney(row.original.to_amount)}
      </span>
    ),
    size: 180,
  },
  {
    id: "driver_bears",
    header: "Who pays",
    cell: ({ row }) => {
      const from = row.original.from_driver_bears ? "Driver" : "Company";
      const to = row.original.to_driver_bears ? "Driver" : "Company";
      return from === to ? from : `${from} → ${to}`;
    },
    size: 160,
  },
  {
    id: "status",
    header: "Status",
    cell: ({ row }) =>
      row.original.skipped_reason ? (
        <span className="text-xs text-label-tertiary">{row.original.skipped_reason}</span>
      ) : (
        <Badge>Will update</Badge>
      ),
    size: 220,
    minSize: 160,
  },
];

/**
 * A tariff's detail: its terms recap, drivers it would cover but hasn't
 * enrolled yet (with a bulk enroll action), and a re-apply preview/confirm.
 *
 * Known gap (backend, not fixable here): `RecurringChargeRead` has no
 * `charge_tariff_id` yet, so there is no way to list the drivers ALREADY
 * enrolled — only `enrollment_count` (a number) and the candidates NOT yet
 * enrolled. Said explicitly below rather than faked with a client join.
 */
export function ChargeTariffDetailDialog({
  tariffUuid,
  open,
  onOpenChange,
}: ChargeTariffDetailDialogProps) {
  const { data: tariff, isLoading } = useChargeTariffDetailQuery(open ? tariffUuid : null);
  const { data: candidates, isLoading: isLoadingCandidates } = useChargeTariffCandidatesQuery(
    tariffUuid,
    open,
  );

  const [effectiveFrom, setEffectiveFrom] = useState<string>("");
  const [previewOpen, setPreviewOpen] = useState(false);
  const previewQuery = useChargeTariffReapplyPreviewQuery(tariffUuid, open && previewOpen);

  const enrollMutation = useEnrollChargeTariffMutation();
  const reapplyMutation = useReapplyChargeTariffMutation();
  // Enroll and re-apply both write contracts on the tariff's behalf.
  const canEnroll = useCan(PERMISSIONS.CHARGE_TARIFF_ENROLL);

  // Reset the re-apply preview and the effective-from draft every time a
  // different tariff opens, so neither carries over from the last one.
  useEffect(() => {
    if (!open) return;
    setEffectiveFrom("");
    setPreviewOpen(false);
  }, [open, tariffUuid]);

  const handleEnroll = async (selected: EnrollCandidate[], clearSelection: () => void) => {
    if (!tariffUuid || selected.length === 0) return;
    try {
      const result = await enrollMutation.mutateAsync({
        tariffUuid,
        data: {
          driver_uuids: selected.map((c) => c.driver_uuid),
          effective_from: effectiveFrom || null,
        },
      });
      showSuccessToast(`Enrolled ${result.enrolled} driver${result.enrolled === 1 ? "" : "s"}.`);
      clearSelection();
    } catch (error: unknown) {
      showErrorToast(getErrorMessage(error));
    }
  };

  const handleApplyReapply = async () => {
    if (!tariffUuid) return;
    try {
      const result = await reapplyMutation.mutateAsync(tariffUuid);
      showSuccessToast(`Updated ${result.changed} enrollment${result.changed === 1 ? "" : "s"}.`);
      setPreviewOpen(false);
    } catch (error: unknown) {
      showErrorToast(getErrorMessage(error));
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[85vh] w-full max-w-[calc(100%-2rem)] flex-col gap-0 overflow-hidden p-0 sm:max-w-[820px]">
        {isLoading || !tariff ? (
          <>
            <DialogTitle className="sr-only">Charge tariff</DialogTitle>
            <div className="flex items-center gap-2 p-8 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" /> Loading tariff…
            </div>
          </>
        ) : (
          <>
            <div className="flex flex-col gap-1 border-b border-line px-6 py-4">
              <div className="flex items-center gap-2">
                <DialogTitle className="text-lg font-semibold">
                  {tariff.financial_type.name}
                </DialogTitle>
                <Badge variant={tariff.is_active ? "default" : "outline"}>
                  {tariff.is_active ? "Active" : "Inactive"}
                </Badge>
              </div>
              <p className="text-sm text-muted-foreground">
                {titleCase(tariff.period)} · {formatMoney(tariff.amount)} default ·{" "}
                {tariff.enrollment_count ?? 0} enrolled
              </p>
            </div>

            <div className="flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto px-6 py-4">
              <section className="flex flex-col gap-2">
                <h3 className="text-sm font-semibold text-label-secondary">Terms</h3>
                <div className="flex flex-col divide-y divide-line rounded-lg border border-line">
                  {tariff.terms.map((term) => (
                    <div
                      key={term.uuid}
                      className="flex items-center justify-between px-3 py-2 text-sm"
                    >
                      <span>{CONTRACT_TYPE_LABELS[term.contract_type]}</span>
                      <span className="tabular-nums text-muted-foreground">
                        {term.amount ? formatMoney(term.amount) : "Uses default"} ·{" "}
                        {term.driver_bears ? "Driver pays" : "Company pays"}
                      </span>
                    </div>
                  ))}
                </div>
              </section>

              <section className="flex flex-col gap-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-label-secondary">
                    Candidates — not yet enrolled
                  </h3>
                  <p className="text-xs text-label-tertiary">
                    Already-enrolled drivers aren&apos;t individually listed here yet — only the
                    count above. Select drivers below to add them.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <DateField
                    value={effectiveFrom}
                    onChange={setEffectiveFrom}
                    placeholder="Effective from (optional)"
                    className="h-9 w-56"
                  />
                </div>
                <DataGridTable
                  tableId="charge-tariff-candidates"
                  autoHeight
                  enableSelection={canEnroll}
                  columns={candidateColumns}
                  data={candidates ?? []}
                  getRowId={(row) => row.driver_uuid}
                  isLoading={isLoadingCandidates}
                  emptyState="No uncovered drivers — everyone this tariff matches is already enrolled."
                  compactLayout
                  renderBulkActions={
                    canEnroll
                      ? (selected, _table, { clearSelection }) => (
                          <Button
                            type="button"
                            disabled={enrollMutation.isPending}
                            onClick={() => void handleEnroll(selected, clearSelection)}
                          >
                            {enrollMutation.isPending ? (
                              <Loader2 className="mr-1.5 size-4 animate-spin" aria-hidden />
                            ) : null}
                            Enroll {selected.length} driver{selected.length === 1 ? "" : "s"}
                          </Button>
                        )
                      : undefined
                  }
                />
              </section>

              <section className="flex flex-col gap-2">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-label-secondary">Re-apply</h3>
                  {canEnroll && !previewOpen ? (
                    <Button type="button" variant="outline" onClick={() => setPreviewOpen(true)}>
                      Preview re-apply
                    </Button>
                  ) : null}
                </div>
                <p className="text-xs text-label-tertiary">
                  Writes this tariff&apos;s current terms onto its existing enrollments. Hand-edited
                  enrollments are shown but skipped.
                </p>

                {previewOpen ? (
                  previewQuery.isLoading ? (
                    <div className="flex items-center gap-2 p-4 text-sm text-muted-foreground">
                      <Loader2 className="h-4 w-4 animate-spin" /> Loading preview…
                    </div>
                  ) : previewQuery.data ? (
                    <div className="flex flex-col gap-2">
                      <DataGridTable
                        tableId="charge-tariff-reapply-preview"
                        autoHeight
                        columns={reapplyColumns}
                        data={previewQuery.data.changes}
                        getRowId={(row) => row.driver_uuid}
                        compactLayout
                        emptyState="No enrollments to compare — nobody is on this tariff yet."
                      />
                      <div className="flex items-center justify-between">
                        <p className="text-xs text-label-tertiary">
                          {previewQuery.data.would_change} would change ·{" "}
                          {previewQuery.data.skipped} skipped
                        </p>
                        <div className="flex gap-2">
                          <Button
                            type="button"
                            variant="outline"
                            onClick={() => setPreviewOpen(false)}
                          >
                            Cancel
                          </Button>
                          {canEnroll ? (
                            <Button
                              type="button"
                              disabled={
                                reapplyMutation.isPending || previewQuery.data.would_change === 0
                              }
                              onClick={() => void handleApplyReapply()}
                            >
                              {reapplyMutation.isPending ? (
                                <Loader2 className="mr-1.5 size-4 animate-spin" aria-hidden />
                              ) : null}
                              Apply changes
                            </Button>
                          ) : null}
                        </div>
                      </div>
                    </div>
                  ) : null
                ) : null}
              </section>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
