"use client";

import { useMemo, useState } from "react";
import type { ColumnDef } from "@/shared/ui/data-grid-table";
import { ArrowLeft, Loader2 } from "lucide-react";

import { Button } from "@/shared/ui/components/button";
import { Input } from "@/shared/ui/components/input";
import { DataGridTable } from "@/shared/ui/data-grid-table";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/shared/ui/components/dialog";
import { Badge } from "@/shared/ui/components/badge";
import { showErrorToast, showSuccessToast } from "@/shared/ui";
import { getErrorMessage } from "@/shared/lib/errors";
import type { VendorBalanceCandidate } from "@/shared/api/generated/models";

import { useBillTotalsQuery } from "../../hooks/use-bills-query";
import {
  useBillBalanceCandidatesQuery,
  useCreateBillBalanceLinkMutation,
} from "../../hooks/use-bill-balance-links";
import {
  isBalanceCoveredByOtherBillsError,
  isBalanceNoScheduleError,
} from "../../lib/balance-link-errors";
import { formatBillMoney } from "../../lib/formatters";

export interface ApplyBalancePanelProps {
  billUuid: string;
  batchUuid: string;
  onApplied?: () => void;
  onBack: () => void;
}

interface CandidateRow extends VendorBalanceCandidate {
  /** Joined from `GET /bills/{uuid}/totals` → `open_balances`, the only place
   * a candidate's account name lives — the candidates endpoint itself is a
   * pure numbers/schedule preview and doesn't carry one. */
  name: string | null;
}

/**
 * Pick one of this bill's vendor's open balances to apply.
 *
 * The picker is scoped server-side by `GET /balance-candidates` — unlike the
 * dialog it replaced, which listed every open balance company-wide (driver
 * and vendor) via an unscoped selector. Applying never sends a typed amount
 * up front: for a balance on an instalment schedule the server derives it
 * (same figure the automatic sweep would take), and sending one anyway is a
 * 400. Only when the server answers "this balance has no schedule at all" do
 * we prompt for an amount and resubmit — `VendorBalanceCandidate` can't tell
 * that case apart from "schedule exhausted" client-side, so guessing which
 * balances need a prompt up front would be wrong as often as right.
 */
export function ApplyBalancePanel({
  billUuid,
  batchUuid,
  onApplied,
  onBack,
}: ApplyBalancePanelProps) {
  const { rows: candidates, isLoading } = useBillBalanceCandidatesQuery(billUuid);
  const { data: totals } = useBillTotalsQuery(billUuid);
  const createMutation = useCreateBillBalanceLinkMutation();
  const [amountPrompt, setAmountPrompt] = useState<CandidateRow | null>(null);
  const [amountInput, setAmountInput] = useState("");

  const rows = useMemo<CandidateRow[]>(() => {
    const names = new Map(totals?.open_balances?.map((b) => [b.uuid, b.name]) ?? []);
    return candidates.map((c) => ({ ...c, name: names.get(c.balance_uuid) ?? null }));
  }, [candidates, totals]);

  const apply = async (row: CandidateRow, amountApplied?: string) => {
    try {
      await createMutation.mutateAsync({
        billUuid,
        batchUuid,
        data: {
          balance_uuid: row.balance_uuid,
          ...(amountApplied ? { amount_applied: amountApplied } : {}),
        },
      });
      showSuccessToast("Balance applied.");
      setAmountPrompt(null);
      setAmountInput("");
      onApplied?.();
    } catch (error) {
      if (!amountApplied && isBalanceNoScheduleError(error)) {
        setAmountPrompt(row);
        return;
      }
      if (isBalanceCoveredByOtherBillsError(error)) {
        showErrorToast(
          "Another un-posted bill already claims what is left of this account. Post or discard that bill first.",
        );
        return;
      }
      showErrorToast(getErrorMessage(error));
    }
  };

  const columns = useMemo<ColumnDef<CandidateRow>[]>(
    () => [
      {
        id: "account",
        accessorFn: (row) => row.name ?? "",
        header: "Account",
        cell: ({ row }) => (
          <span className="font-medium">
            {row.original.name ?? `Balance ${row.original.balance_uuid.slice(0, 8)}`}
          </span>
        ),
        size: 200,
        minSize: 150,
      },
      {
        id: "outstanding",
        header: "Outstanding",
        // `outstanding` is signed — negative means the company owes it back. The
        // figure reads positive either way and the direction is said in words,
        // since a minus sign alone does not tell you which way the bill moves.
        cell: ({ row }) => (
          <div className="flex min-w-0 flex-col leading-tight">
            <span className="tabular-nums text-label-secondary">
              {formatBillMoney(row.original.outstanding.replace(/^-/, ""))}
            </span>
            <span className="truncate text-xs text-label-tertiary">
              {row.original.is_returning ? "Owed back to the vendor" : "To collect"}
            </span>
          </div>
        ),
        size: 150,
        minSize: 120,
      },
      {
        id: "next_installment",
        header: "Next installment",
        cell: ({ row }) =>
          row.original.next_installment_number != null ? (
            <span className="tabular-nums">
              #{row.original.next_installment_number} —{" "}
              {formatBillMoney(row.original.next_installment_amount)}
            </span>
          ) : (
            <span className="text-muted-foreground">No pending installment</span>
          ),
        size: 200,
        minSize: 150,
        enableSorting: false,
      },
      {
        id: "would_sweep",
        header: "Status",
        // The sweep runs in both directions now: a return adds to the payout
        // instead of deducting from it.
        cell: ({ row }) =>
          row.original.would_sweep ? (
            <Badge variant="outline" className="font-normal">
              {row.original.is_returning ? "Ready to return" : "Ready to collect"}
            </Badge>
          ) : (
            <span className="text-muted-foreground">Nothing left to move</span>
          ),
        size: 150,
        minSize: 120,
        enableSorting: false,
      },
      {
        id: "apply",
        header: "",
        cell: ({ row }) => (
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={createMutation.isPending}
            onClick={() => void apply(row.original)}
          >
            {createMutation.isPending ? (
              <Loader2 className="mr-1.5 size-3.5 animate-spin" aria-hidden />
            ) : null}
            Apply
          </Button>
        ),
        size: 100,
        minSize: 90,
        enableSorting: false,
      },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [createMutation.isPending],
  );

  return (
    <div className="mt-4">
      <DataGridTable<CandidateRow, unknown>
        tableId={`bill-apply-balance-${billUuid}`}
        columns={columns}
        data={rows}
        getRowId={(row) => row.balance_uuid}
        isLoading={isLoading}
        renderToolbarLeft={() => (
          <Button type="button" variant="outline" size="sm" className="h-9" onClick={onBack}>
            <ArrowLeft className="mr-1.5 size-4" aria-hidden />
            Back to balances
          </Button>
        )}
        toolbarVariant="bar"
        compactLayout
      />

      <Dialog
        open={amountPrompt !== null}
        onOpenChange={(open) => {
          if (!open) {
            setAmountPrompt(null);
            setAmountInput("");
          }
        }}
      >
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Amount to apply</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            {amountPrompt?.name ?? "This balance"} has no installment schedule, so there&apos;s
            nothing to derive a figure from — enter how much of it to apply.
          </p>
          <Input
            autoFocus
            inputMode="decimal"
            placeholder="0.00"
            value={amountInput}
            onChange={(e) => setAmountInput(e.target.value)}
          />
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setAmountPrompt(null);
                setAmountInput("");
              }}
              disabled={createMutation.isPending}
            >
              Cancel
            </Button>
            <Button
              type="button"
              disabled={createMutation.isPending || !amountInput.trim()}
              onClick={() => amountPrompt && void apply(amountPrompt, amountInput.trim())}
            >
              {createMutation.isPending ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden />
              ) : null}
              Apply
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
