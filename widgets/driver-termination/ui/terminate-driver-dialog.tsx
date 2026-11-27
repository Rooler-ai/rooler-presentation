"use client";

import { useQueryClient } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import {
  driversKeys,
  useDriverActiveContractQuery,
  useDriverDetailQuery,
} from "@/features/drivers";
import { useUpdateDriverContractMutation } from "@/features/hr-driver-contracts";
import { getApiErrorMessage } from "@/shared/lib/errors";
import { formatDate } from "@/shared/lib/format";
import { CONTRACT_TYPE_LABELS } from "@/shared/schemas";
import { ConfirmDialog, showErrorToast, showSuccessToast } from "@/shared/ui";

export interface TerminateDriverDialogProps {
  driverUuid: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/**
 * Confirmation for the ⋮ menu's "Terminate driver", then
 * `PATCH /settings/hr/driver-contracts/{uuid}` with `{ status: "terminated" }`.
 *
 * The copy names the contract being ended, because a driver can have several in
 * their history and only the active one is touched here.
 *
 * What it deliberately does NOT promise: the PATCH records no reason, actor or
 * effective date, and it does not release the truck, trailer, fuel card or
 * dispatcher — those stay attached until someone detaches them. That is the
 * whole substance of BAC-334, still open, so the dialog says what actually
 * happens rather than what an "end employment" action ought to do. It is also
 * why the wording avoids "offboard": the exit checklist is the other action.
 */
export function TerminateDriverDialog({
  driverUuid,
  open,
  onOpenChange,
}: TerminateDriverDialogProps) {
  // Both read the same query keys the detail page already populated.
  const { data: driver } = useDriverDetailQuery(driverUuid);
  const { data: contract } = useDriverActiveContractQuery(driverUuid);
  const { mutateAsync, isPending } = useUpdateDriverContractMutation();
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();

  const activeContract = contract?.is_active ? contract : null;
  const driverName = driver?.full_name?.trim() || "this driver";

  const handleConfirm = async () => {
    if (!activeContract) return;
    try {
      await mutateAsync({
        contractUuid: activeContract.uuid,
        data: { status: "terminated" },
      });
      // The mutation invalidates the CONTRACTS cache; the driver's own record
      // changes too (`has_active_contract`, and `employment_status` is derived
      // from the contract) — so the whole drivers root is invalidated here, in
      // the widget where the two domains actually meet (the detail key sits
      // under it).
      void queryClient.invalidateQueries({ queryKey: driversKeys.all(scopeKey) });
      onOpenChange(false);
      showSuccessToast(`${driverName}'s contract was terminated`);
    } catch (error) {
      showErrorToast(getApiErrorMessage(error, "Failed to terminate the contract"));
    }
  };

  const contractLabel = activeContract
    ? [
        activeContract.contract_number,
        CONTRACT_TYPE_LABELS[activeContract.contract_type],
        activeContract.contract_start_date
          ? `started ${formatDate(activeContract.contract_start_date)}`
          : null,
      ]
        .filter(Boolean)
        .join(" · ")
    : null;

  return (
    <ConfirmDialog
      open={open}
      onOpenChange={onOpenChange}
      title={`Terminate ${driverName}?`}
      description={
        <>
          {contractLabel ? (
            <>
              <span className="font-medium text-foreground">{contractLabel}</span> is set to
              terminated.{" "}
            </>
          ) : (
            "The driver's active contract is set to terminated. "
          )}
          Their employment status becomes inactive and they stop counting as contracted in driver
          pickers. Their truck, trailer, fuel card and dispatcher stay assigned — detach those
          separately, or use Offboard driver to run the full exit checklist.
        </>
      }
      confirmLabel="Terminate contract"
      pendingLabel="Terminating…"
      isPending={isPending}
      onConfirm={() => {
        void handleConfirm();
      }}
    />
  );
}
