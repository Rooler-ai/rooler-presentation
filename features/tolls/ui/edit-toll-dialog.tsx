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
import type { TollTransactionRead } from "@/shared/api/generated/models";

import { useResolveTollMutation, useTollBillableMutation } from "../hooks/use-toll-mutations";
import {
  TOLL_OVERRIDE_LABELS,
  isTollUnassigned,
  overrideToValue,
  valueToOverride,
  type TollOverrideValue,
} from "../model/labels";

const OVERRIDE_ORDER: TollOverrideValue[] = ["contract", "bill", "waive"];

export interface EditTollDialogProps {
  toll: TollTransactionRead | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/**
 * The two things an operator can change on a posted toll, behind one Edit
 * affordance. The crossing's own fields are a provider statement line and have
 * no update endpoint — each of these has its own verb instead:
 *
 * - **Truck** → `POST .../resolve` — whose crossing is this. Matching is
 *   tag-first (the transponder) and falls back to the photographed plate, so it
 *   needs a human when neither identifies exactly one truck. The driver follows
 *   from whoever held that truck at the crossing.
 * - **Who pays** → `PATCH .../billable` — the operator's override on top of the
 *   driver's contract.
 *
 * Order matters when both change: re-attributing re-derives the driver, and the
 * contract that seeds `billable` hangs off that driver — so `resolve` runs first
 * or it would discard the override set in the same submit.
 *
 * The override is refused once the toll is charged; there is no un-charge
 * endpoint, so the operator has to delete the charge line first. `resolve` is
 * also refused (409) while the toll has no company — a truck belongs to a
 * company, so the row has to be assigned first; the override still works.
 */
export function EditTollDialog({ toll, open, onOpenChange }: EditTollDialogProps) {
  const resolveMutation = useResolveTollMutation();
  const billableMutation = useTollBillableMutation();

  const [truckUuid, setTruckUuid] = useState<string | null>(null);
  const [override, setOverride] = useState<TollOverrideValue>("contract");

  // The dialog instance is reused across rows — without this it would show the
  // previously staged toll's truck.
  useEffect(() => {
    if (!open || !toll) return;
    setTruckUuid(toll.truck?.uuid ?? null);
    setOverride(overrideToValue(toll.billable_override));
  }, [open, toll]);

  const isCharged = Boolean(toll?.charged);
  const isUnassigned = toll ? isTollUnassigned(toll) : false;
  const isPending = resolveMutation.isPending || billableMutation.isPending;

  // Clearing the select is not a change: there is no un-attribute endpoint, so
  // an empty value has nothing to submit — without the `Boolean` guard, Save
  // would enable, skip the request and still report success.
  const truckChanged =
    !isUnassigned && Boolean(truckUuid) && truckUuid !== (toll?.truck?.uuid ?? null);
  const overrideChanged = override !== overrideToValue(toll?.billable_override);
  const canSave = !isCharged && !isPending && (truckChanged || overrideChanged);

  const onSave = async () => {
    if (!toll) return;
    try {
      // Resolve first — it re-derives the driver the contract hangs off.
      if (truckChanged && truckUuid) {
        await resolveMutation.mutateAsync({
          tollUuid: toll.uuid,
          data: { truck_uuid: truckUuid },
        });
      }
      if (overrideChanged) {
        await billableMutation.mutateAsync({
          tollUuid: toll.uuid,
          data: { override: valueToOverride(override) },
        });
      }
      toast.success("Toll updated");
      onOpenChange(false);
    } catch (error) {
      showErrorToast(getApiErrorMessage(error, "Failed to update the toll"));
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Edit toll</DialogTitle>
          <DialogDescription>
            A posted toll is a provider statement line — its amount, plazas and times stay as
            imported. What you can change is which truck it belongs to and who pays for it.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="edit-toll-truck">Truck</Label>
            <EntitySelect
              entityType="truck"
              value={truckUuid}
              onChange={setTruckUuid}
              placeholder="Pick a truck"
              triggerId="edit-toll-truck"
              disabled={isCharged || isUnassigned || isPending}
              // Only the toll's company's trucks: `resolve` refuses another
              // company's (or a pool) truck.
              params={{ allowUnavailable: true, companyUuid: toll?.company?.uuid ?? null }}
            />
            <p className="text-xs text-label-tertiary">
              The toll goes to this truck, and to whoever was driving it at the crossing.
            </p>
          </div>

          {isUnassigned && !isCharged ? (
            <p className="rounded-md bg-surface-secondary px-3 py-2 text-xs text-label-secondary">
              Not assigned to a company — assign it first. A truck belongs to a company, so the toll
              has to be filed under one before it can be attributed. Who pays can still be set.
            </p>
          ) : null}

          <div className="space-y-2">
            <Label htmlFor="edit-toll-override">Who pays</Label>
            <Select
              value={override}
              onValueChange={(value) => setOverride(value as TollOverrideValue)}
              disabled={isCharged || isPending}
            >
              <SelectTrigger id="edit-toll-override" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {OVERRIDE_ORDER.map((value) => (
                  <SelectItem key={value} value={value}>
                    {TOLL_OVERRIDE_LABELS[value]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="text-xs text-label-tertiary">
              Currently billed to {toll?.billable ? "the driver" : "the company"}.
            </p>
          </div>

          {isCharged ? (
            <p className="rounded-md bg-surface-secondary px-3 py-2 text-xs text-label-secondary">
              Already charged to the driver&apos;s balance. Delete its charge line to un-charge it —
              the toll goes back to Pending and these become editable again.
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
