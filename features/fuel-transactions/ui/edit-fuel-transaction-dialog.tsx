"use client";

import { showErrorToast } from "@/shared/ui/toast-helpers";

import { useEffect, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/shared/ui/components/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/shared/ui/components/dialog";
import { Label } from "@/shared/ui/components/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/components/select";
import { EntitySelect } from "@/shared/ui";
import { getApiErrorMessage } from "@/shared/lib";
import type { FuelTransactionRead } from "@/shared/api/generated/models";

import {
  useFuelTransactionBillableMutation,
  useResolveFuelTransactionMutation,
} from "../hooks/use-fuel-transaction-mutations";
import {
  FUEL_OVERRIDE_LABELS,
  isFuelTransactionUnassigned,
  overrideToValue,
  valueToOverride,
  type FuelOverrideValue,
} from "../model/labels";

const OVERRIDE_ORDER: FuelOverrideValue[] = ["contract", "bill", "waive"];

export interface EditFuelTransactionDialogProps {
  transaction: FuelTransactionRead | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/**
 * The two things an operator can change on a posted purchase, behind one Edit
 * affordance. The purchase's own fields are a statement line and have no update
 * endpoint — each of these has its own verb instead:
 *
 * - **Driver** → `POST .../resolve` — whose purchase is this. The matcher works
 *   off the card, not a person, so it needs a human when the card had no holder
 *   or the match was ambiguous.
 * - **Who pays** → `PATCH .../billable` — the operator's override on top of the
 *   driver's contract.
 *
 * Order matters when both change: `resolve` **re-seeds `billable` from the new
 * driver's contract**, so it has to run first or it would wipe the override set
 * in the same submit.
 *
 * Both are refused once the purchase is charged — there is no un-charge
 * endpoint, so the operator has to delete the charge line first. `resolve` is
 * also refused (409) while the purchase has no company — a driver belongs to a
 * company, so the row has to be assigned first; the override still works.
 */
export function EditFuelTransactionDialog({
  transaction,
  open,
  onOpenChange,
}: EditFuelTransactionDialogProps) {
  const resolveMutation = useResolveFuelTransactionMutation();
  const billableMutation = useFuelTransactionBillableMutation();

  const [driverUuid, setDriverUuid] = useState<string | null>(null);
  const [override, setOverride] = useState<FuelOverrideValue>("contract");

  // The dialog instance is reused across rows — without this it would show the
  // previously staged purchase's driver.
  useEffect(() => {
    if (!open || !transaction) return;
    setDriverUuid(transaction.driver?.uuid ?? null);
    setOverride(overrideToValue(transaction.billable_override));
  }, [open, transaction]);

  const isCharged = Boolean(transaction?.charged);
  const isUnassigned = transaction ? isFuelTransactionUnassigned(transaction) : false;
  const isPending = resolveMutation.isPending || billableMutation.isPending;

  // Clearing the select is not a change: there is no un-attribute endpoint, so
  // an empty value has nothing to submit — without the `Boolean` guard, Save
  // would enable, skip the request and still report success.
  const driverChanged =
    !isUnassigned && Boolean(driverUuid) && driverUuid !== (transaction?.driver?.uuid ?? null);
  const overrideChanged = override !== overrideToValue(transaction?.billable_override);
  const canSave = !isCharged && !isPending && (driverChanged || overrideChanged);

  const onSave = async () => {
    if (!transaction) return;
    try {
      // Resolve first — it re-seeds `billable` off the new driver's contract.
      if (driverChanged && driverUuid) {
        await resolveMutation.mutateAsync({
          txnUuid: transaction.uuid,
          data: { driver_uuid: driverUuid },
        });
      }
      if (overrideChanged) {
        await billableMutation.mutateAsync({
          txnUuid: transaction.uuid,
          data: { override: valueToOverride(override) },
        });
      }
      toast.success("Purchase updated");
      onOpenChange(false);
    } catch (error) {
      showErrorToast(getApiErrorMessage(error, "Failed to update the purchase"));
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Edit purchase</DialogTitle>
          <DialogDescription>
            A posted purchase is a statement line — its amounts and station stay as imported. What
            you can change is whose purchase it is and who pays for it.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="edit-txn-driver">Driver</Label>
            <EntitySelect
              entityType="driver"
              value={driverUuid}
              onChange={setDriverUuid}
              placeholder="Pick a driver"
              triggerId="edit-txn-driver"
              disabled={isCharged || isUnassigned || isPending}
              // Only the purchase's company's drivers: `resolve` refuses another
              // company's (or a pool) driver.
              params={{ companyUuid: transaction?.company?.uuid ?? null }}
            />
            <p className="text-xs text-label-tertiary">
              Re-attributing resets who pays to the new driver&apos;s contract.
            </p>
          </div>

          {isUnassigned && !isCharged ? (
            <p className="rounded-md bg-surface-secondary px-3 py-2 text-xs text-label-secondary">
              Not assigned to a company — assign it first. A driver belongs to a company, so the
              purchase has to be filed under one before it can be attributed. Who pays can still be
              set.
            </p>
          ) : null}

          <div className="space-y-2">
            <Label htmlFor="edit-txn-override">Who pays</Label>
            <Select
              value={override}
              onValueChange={(value) => setOverride(value as FuelOverrideValue)}
              disabled={isCharged || isPending}
            >
              <SelectTrigger id="edit-txn-override" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {OVERRIDE_ORDER.map((value) => (
                  <SelectItem key={value} value={value}>
                    {FUEL_OVERRIDE_LABELS[value]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="text-xs text-label-tertiary">
              Currently billed to {transaction?.billable ? "the driver" : "the company"}.
            </p>
          </div>

          {isCharged ? (
            <p className="rounded-md bg-surface-secondary px-3 py-2 text-xs text-label-secondary">
              Already charged to the driver&apos;s settlement. Delete its charge line to un-charge
              it — the purchase goes back to Pending and these become editable again.
            </p>
          ) : null}
        </div>

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={isPending}
          >
            Cancel
          </Button>
          <Button type="button" onClick={() => void onSave()} disabled={!canSave}>
            {isPending ? "Saving…" : "Save changes"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
