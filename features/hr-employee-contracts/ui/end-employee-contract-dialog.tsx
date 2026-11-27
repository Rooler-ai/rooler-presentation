"use client";

import { useEffect, useState } from "react";

import { EmployeeContractStatus } from "@/shared/api/generated/models";
import type { EmployeeContractRead } from "@/shared/api/generated/models";
import { formatDate, toIsoDate } from "@/shared/lib/format";
import { DateField, showApiErrorToast, showSuccessToast } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/shared/ui/components/dialog";
import { Spinner } from "@/shared/ui/components/spinner";

import { useEndEmployeeContractMutation } from "../hooks/use-employee-contracts-mutations";

/**
 * End an active contract on a day (the person's last month is prorated to it),
 * or withdraw a pending one — a pending contract never paid anything, so it
 * takes no date.
 */
export function EndEmployeeContractDialog({
  contract,
  onClose,
}: {
  /** The contract to end; `null` keeps the dialog closed. */
  contract: EmployeeContractRead | null;
  onClose: () => void;
}) {
  const endMutation = useEndEmployeeContractMutation();
  const [endDate, setEndDate] = useState("");
  const isPending = contract?.status === EmployeeContractStatus.pending;

  useEffect(() => {
    if (contract) setEndDate(toIsoDate(new Date()));
  }, [contract]);

  const tooEarly = Boolean(contract && endDate && endDate < contract.start_date);

  const confirm = () => {
    if (!contract) return;
    endMutation.mutate(
      { uuid: contract.uuid, data: isPending ? {} : { end_date: endDate || null } },
      {
        onSuccess: () => {
          showSuccessToast(isPending ? "Contract withdrawn." : "Contract ended.");
          onClose();
        },
        onError: (error) => showApiErrorToast(error),
      },
    );
  };

  return (
    <Dialog
      open={contract !== null}
      onOpenChange={(open) => {
        if (!open && !endMutation.isPending) onClose();
      }}
    >
      <DialogContent className="sm:max-w-[440px]">
        <DialogHeader>
          <DialogTitle>
            {isPending ? "Withdraw" : "End"} contract {contract?.contract_number}?
          </DialogTitle>
          <DialogDescription>
            {isPending
              ? `The pending contract of ${contract?.employee.full_name ?? "this person"} is closed without ever starting.`
              : `${contract?.employee.full_name ?? "This person"} is paid up to the day you pick; that month's salary is prorated. Earlier months stay as they are.`}
          </DialogDescription>
        </DialogHeader>

        {isPending ? null : (
          <div className="flex flex-col gap-1.5">
            <label htmlFor="employee-contract-end-date" className="text-sm font-medium text-label">
              Last day
            </label>
            <DateField
              id="employee-contract-end-date"
              value={endDate}
              onChange={setEndDate}
              min={contract?.start_date}
              disabled={endMutation.isPending}
              aria-invalid={tooEarly}
            />
            {tooEarly && contract ? (
              <p className="text-sm text-destructive">
                The contract started on {formatDate(contract.start_date)} — pick that day or later.
              </p>
            ) : null}
          </div>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={endMutation.isPending}>
            Cancel
          </Button>
          <Button
            variant="destructive"
            onClick={confirm}
            disabled={endMutation.isPending || (!isPending && (!endDate || tooEarly))}
          >
            {endMutation.isPending ? <Spinner className="me-2 size-4" aria-hidden /> : null}
            {isPending ? "Withdraw contract" : "End contract"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
