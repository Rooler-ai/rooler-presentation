"use client";

import { useEffect, useState } from "react";
import { CircleAlert, Loader2 } from "lucide-react";

import { cn } from "@/shared/lib/cn";
import { showErrorToast, showSuccessToast } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/shared/ui/components/dialog";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { getErrorMessage } from "@/shared/lib/errors";

import { useDriverPayrollLinesQuery } from "../hooks/use-driver-payroll-lines-query";
import { usePayReferralRewardMutation } from "../hooks/use-pay-referral-reward-mutation";
import { formatBonusAmount } from "../lib/format";
import type { DriverPayrollLineDetail, ReferralRewardRead } from "../model/types";

export interface PayRewardDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  reward: ReferralRewardRead;
}

/**
 * Pay a referral bonus by attaching it to one of the referrer's open (unsettled)
 * payroll lines. The picker is the whole flow: pick a line → confirm → POST.
 */
export function PayRewardDialog({ open, onOpenChange, reward }: PayRewardDialogProps) {
  const driverUuid = reward.referrer_driver?.uuid;
  const driverName =
    reward.referrer_driver?.full_name?.trim() || reward.referrer?.full_name?.trim();

  const { data, isLoading, isError } = useDriverPayrollLinesQuery(driverUuid, open);
  const payMutation = usePayReferralRewardMutation();

  const [selected, setSelected] = useState<string | null>(null);

  // Reset the selection each time the dialog reopens.
  useEffect(() => {
    if (open) setSelected(null);
  }, [open]);

  const lines = data?.items ?? [];

  const handlePay = () => {
    if (!selected) return;
    payMutation.mutate(
      { uuid: reward.uuid, payrollLineUuid: selected },
      {
        onSuccess: () => {
          showSuccessToast("Referral bonus marked as paid.");
          onOpenChange(false);
        },
        onError: (err) => showErrorToast(getErrorMessage(err)),
      },
    );
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="!max-w-lg">
        <DialogHeader>
          <DialogTitle>Pay referral bonus</DialogTitle>
          <DialogDescription>
            Attach the {formatBonusAmount(reward.bonus_amount)} bonus to an open payroll line
            {driverName ? ` for ${driverName}` : ""}.
          </DialogDescription>
        </DialogHeader>

        {!driverUuid ? (
          <Notice>
            The referrer isn’t linked to a driver, so there’s no payroll line to attach this bonus
            to.
          </Notice>
        ) : isLoading ? (
          <div className="grid gap-2 py-1">
            <Skeleton className="h-16 w-full rounded-lg" />
            <Skeleton className="h-16 w-full rounded-lg" />
          </div>
        ) : isError ? (
          <Notice>Payroll lines could not be loaded. Try again.</Notice>
        ) : lines.length === 0 ? (
          <Notice>
            {driverName ?? "This driver"} has no open payroll lines. Create or recall one in Drivers
            Payable first.
          </Notice>
        ) : (
          <div className="grid max-h-[320px] gap-2 overflow-y-auto py-1">
            {lines.map((line) => (
              <PayrollLineOption
                key={line.uuid}
                line={line}
                selected={selected === line.uuid}
                onSelect={() => setSelected(line.uuid)}
              />
            ))}
          </div>
        )}

        <DialogFooter>
          <Button type="button" variant="ghost" size="sm" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            type="button"
            size="sm"
            disabled={!selected || payMutation.isPending}
            onClick={handlePay}
          >
            {payMutation.isPending ? (
              <>
                <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> Paying…
              </>
            ) : (
              "Pay bonus"
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function PayrollLineOption({
  line,
  selected,
  onSelect,
}: {
  line: DriverPayrollLineDetail;
  selected: boolean;
  onSelect: () => void;
}) {
  const label = line.statement_number?.trim() || line.payroll_run?.settlement_number?.trim();
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={selected}
      className={cn(
        "flex items-center justify-between gap-3 rounded-lg border p-3 text-left transition-colors",
        selected
          ? "border-primary bg-primary/5 ring-1 ring-primary"
          : "hover:border-foreground/20 hover:bg-muted/40",
      )}
    >
      <div className="min-w-0">
        <p className="truncate text-sm font-medium">{label || "Payroll line"}</p>
        <p className="text-xs text-muted-foreground">
          {line.total_trips} {line.total_trips === 1 ? "trip" : "trips"} · Net{" "}
          {formatBonusAmount(line.total_net)}
        </p>
      </div>
      <span
        aria-hidden
        className={cn(
          "flex h-4 w-4 shrink-0 items-center justify-center rounded-full border-2",
          selected ? "border-primary" : "border-muted-foreground/40",
        )}
      >
        {selected ? <span className="h-1.5 w-1.5 rounded-full bg-primary" /> : null}
      </span>
    </button>
  );
}

function Notice({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex gap-2.5 rounded-lg border border-dashed p-4 text-sm text-muted-foreground">
      <CircleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
      <p>{children}</p>
    </div>
  );
}
