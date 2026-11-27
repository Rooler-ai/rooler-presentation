"use client";

import { useState } from "react";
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
import { EntitySelect, showErrorToast, showSuccessToast } from "@/shared/ui";
import { getErrorMessage } from "@/shared/lib/errors";
import { formatMoney } from "@/shared/lib/format";

import { useAcceptEdiTenderMutation } from "../../hooks/use-edi-tender-mutations";

export interface TenderAcceptDialogProps {
  tenderUuid: string;
  /**
   * The rate the partner offered on the 204 (`EdiTenderRead.rate`), where there
   * was one. Seeds the input so the dispatcher confirms a number instead of
   * retyping one they had to go and look up.
   */
  offeredRate?: number | null;
  onClose: () => void;
  /** Fired once the tender is accepted, with the Load the response names. */
  onAccepted?: (loadUuid: string | null | undefined) => void;
}

/**
 * Creates the Load + Waypoints and queues the 990 'A'. `rate` is asked for
 * because a 204 doesn't reliably carry one, and a load with a null rate can't
 * be invoiced later.
 *
 * When the 204 did carry one it arrives as `offeredRate` and fills the field —
 * still editable, since accepting at a different number is the whole point of
 * having the field. Seeded once on mount: the dialog is remounted per opening
 * (`{open === "accept" ? … : null}`), so there is no stale-prop case, and a
 * later refetch must not overwrite what the dispatcher has typed.
 */
export function TenderAcceptDialog({
  tenderUuid,
  offeredRate,
  onClose,
  onAccepted,
}: TenderAcceptDialogProps) {
  const [rate, setRate] = useState(() => (offeredRate == null ? "" : String(offeredRate)));
  const [brokerUuid, setBrokerUuid] = useState<string | null>(null);
  const mutation = useAcceptEdiTenderMutation();

  const submit = async () => {
    try {
      const result = await mutation.mutateAsync({
        uuid: tenderUuid,
        data: {
          rate: rate.trim() ? Number(rate) : undefined,
          broker_uuid: brokerUuid ?? undefined,
        },
      });
      showSuccessToast("Tender accepted — load created");
      onAccepted?.(result.load?.uuid);
      onClose();
    } catch (error: unknown) {
      showErrorToast(getErrorMessage(error));
    }
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Accept tender</DialogTitle>
          <DialogDescription>
            Creates the load and sends a 990 acceptance. Both fields are optional overrides.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="accept-rate">Rate</Label>
            <Input
              id="accept-rate"
              type="number"
              min={0}
              step="0.01"
              placeholder="Agreed rate, if known"
              value={rate}
              onChange={(e) => setRate(e.target.value)}
            />
            {/* Without this the pre-filled number is unattributed, and a
                dispatcher has no way to tell the partner's offer from a value
                someone left behind. */}
            {offeredRate != null ? (
              <p className="text-sm text-label-tertiary">
                Partner offered {formatMoney(offeredRate)}
              </p>
            ) : null}
          </div>
          <div className="space-y-2">
            <Label>Broker</Label>
            <EntitySelect
              entityType="broker"
              value={brokerUuid}
              onChange={setBrokerUuid}
              placeholder="Match to a broker, if known"
            />
          </div>
        </div>

        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose} disabled={mutation.isPending}>
            Cancel
          </Button>
          <Button onClick={() => void submit()} disabled={mutation.isPending}>
            {mutation.isPending ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : null}
            Accept tender
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
