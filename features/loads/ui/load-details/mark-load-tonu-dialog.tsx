"use client";

import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";

import { Button } from "@/shared/ui/components/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/shared/ui/components/dialog";
import { Input } from "@/shared/ui/components/input";
import { Label } from "@/shared/ui/components/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/components/select";
import type { LoadMarkTonuRequest } from "@/shared/api/generated/models";

import { useMarkLoadTonuMutation } from "../../hooks/use-mark-load-tonu-mutation";
import type { Load } from "../../model/types";

/** How the driver's cut is decided — the three states `driver_amount` has. */
type DriverPayMode = "policy" | "none" | "custom";

const AMOUNT_PATTERN = /^\d{1,12}(\.\d{1,2})?$/;

const tripLabel = (trip: { internal_id?: string | null; uuid: string }, index: number): string =>
  trip.internal_id?.trim() ? `Trip ${trip.internal_id}` : `Leg ${index + 1}`;

export interface MarkLoadTonuDialogProps {
  load: Load;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/**
 * Truck ordered, not used: the broker cancelled after dispatch and pays a flat
 * fee instead of the rate.
 *
 * The fee REPLACES `load.rate` rather than adding to it, and the chosen leg
 * stops earning a linehaul — so the dialog says both, since neither is undoable
 * from here.
 *
 * A relay needs the leg named: `load.trip` points only at the latest one, so
 * omitting it would suppress that leg and silently leave the earlier one
 * paying. The picker only appears when there is more than one.
 */
export function MarkLoadTonuDialog({ load, open, onOpenChange }: MarkLoadTonuDialogProps) {
  const tonuMutation = useMarkLoadTonuMutation();
  const trips = load.trips ?? (load.trip ? [load.trip] : []);
  const isRelay = trips.length > 1;

  const [amount, setAmount] = useState("");
  const [driverPayMode, setDriverPayMode] = useState<DriverPayMode>("policy");
  const [driverAmount, setDriverAmount] = useState("");
  const [tripUuid, setTripUuid] = useState<string>("");
  const [description, setDescription] = useState("");
  const [error, setError] = useState<string | null>(null);

  // The dialog stays mounted while closed — start clean each time it opens, on
  // the load's current leg.
  useEffect(() => {
    if (open) {
      setAmount("");
      setDriverPayMode("policy");
      setDriverAmount("");
      setTripUuid(load.trip?.uuid ?? trips[trips.length - 1]?.uuid ?? "");
      setDescription("");
      setError(null);
    }
    // `trips` is derived from the load and changes identity every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, load.trip?.uuid]);

  const isPending = tonuMutation.isPending;

  const submit = () => {
    const fee = amount.trim();
    if (!AMOUNT_PATTERN.test(fee) || Number(fee) <= 0) {
      setError("Enter the fee the broker pays.");
      return;
    }
    if (driverPayMode === "custom") {
      const cut = driverAmount.trim();
      if (!AMOUNT_PATTERN.test(cut)) {
        setError("Enter the driver's cut, or choose another option.");
        return;
      }
    }
    setError(null);

    const data: LoadMarkTonuRequest = {
      amount: fee,
      // null = fall back to the company's TONU policy, 0 = the company keeps
      // the whole fee, a number = this exact figure whatever the policy says.
      driver_amount:
        driverPayMode === "policy" ? null : driverPayMode === "none" ? 0 : driverAmount.trim(),
    };
    if (isRelay && tripUuid) data.trip_uuid = tripUuid;
    if (description.trim()) data.description = description.trim();

    tonuMutation.mutate({ loadId: load.uuid, data }, { onSuccess: () => onOpenChange(false) });
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next && isPending) return;
        onOpenChange(next);
      }}
    >
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Mark this load TONU?</DialogTitle>
          <DialogDescription>
            The fee replaces the load&apos;s rate, so the broker is billed it instead. The chosen
            trip stops earning a linehaul, the crew is paid through a TONU accessorial, and the load
            is completed.
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-4">
          <div className="grid gap-2">
            <Label htmlFor="tonu-amount">
              Fee <span className="text-destructive">*</span>
            </Label>
            <Input
              id="tonu-amount"
              value={amount}
              inputMode="decimal"
              disabled={isPending}
              placeholder="0.00"
              onChange={(event) => setAmount(event.target.value)}
            />
          </div>

          <div className="grid gap-2">
            <Label htmlFor="tonu-driver-pay">Driver pay</Label>
            <Select
              value={driverPayMode}
              disabled={isPending}
              onValueChange={(value) => setDriverPayMode(value as DriverPayMode)}
            >
              <SelectTrigger id="tonu-driver-pay">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="policy">Company TONU policy</SelectItem>
                <SelectItem value="none">The company keeps the fee</SelectItem>
                <SelectItem value="custom">A set amount</SelectItem>
              </SelectContent>
            </Select>
            {driverPayMode === "custom" ? (
              <Input
                aria-label="Driver's cut of the fee"
                value={driverAmount}
                inputMode="decimal"
                disabled={isPending}
                placeholder="0.00"
                onChange={(event) => setDriverAmount(event.target.value)}
              />
            ) : (
              <p className="text-xs text-muted-foreground">
                {driverPayMode === "policy"
                  ? "Whatever the company's TONU policy pays — nothing if there is none."
                  : "The crew is paid nothing for this load."}
              </p>
            )}
          </div>

          {/* Only a relay needs this: with one trip the backend uses it anyway. */}
          {isRelay ? (
            <div className="grid gap-2">
              <Label htmlFor="tonu-trip">Which leg stops earning</Label>
              <Select value={tripUuid} disabled={isPending} onValueChange={setTripUuid}>
                <SelectTrigger id="tonu-trip">
                  <SelectValue placeholder="Select a leg" />
                </SelectTrigger>
                <SelectContent>
                  {trips.map((trip, index) => (
                    <SelectItem key={trip.uuid} value={trip.uuid}>
                      {tripLabel(trip, index)}
                      {trip.drivers?.[0]?.name ? ` · ${trip.drivers[0].name}` : ""}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground">
                The other legs keep the linehaul their drivers earned.
              </p>
            </div>
          ) : null}

          <div className="grid gap-2">
            <Label htmlFor="tonu-description">Description</Label>
            <Input
              id="tonu-description"
              value={description}
              disabled={isPending}
              placeholder="Optional — shown on the accessorial line"
              onChange={(event) => setDescription(event.target.value)}
            />
          </div>

          {error ? <p className="text-sm text-destructive">{error}</p> : null}
        </div>

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            disabled={isPending}
            onClick={() => onOpenChange(false)}
          >
            Cancel
          </Button>
          <Button type="button" disabled={isPending} onClick={submit}>
            {isPending ? (
              <>
                <Loader2 className="mr-2 size-4 animate-spin" /> Marking…
              </>
            ) : (
              "Mark TONU"
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
