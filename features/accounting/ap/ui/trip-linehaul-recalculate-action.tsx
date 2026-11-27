"use client";

import { useState } from "react";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/shared/ui/components/dropdown-menu";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { IconDotsVertical } from "@/shared/ui/icons";

import { useLoadLinesQuery } from "../hooks/use-load-lines";
import {
  useTripSettlementLookup,
  type TripSettlementBlocker,
} from "../hooks/use-trip-settlement-lookup";
import { RecalculateLoadLineDialog } from "./settlement-line-items/recalculate-load-line-dialog";

/**
 * Why the trip is on a run but still cannot be corrected, said plainly.
 * A trip on no run at all shows no menu — see below.
 */
const BLOCKER_REASONS: Record<NonNullable<TripSettlementBlocker> | "no-line-found", string> = {
  "not-on-a-run": "Couldn't find this trip's settlement — open it from Drivers payable",
  "run-not-editable": "The payroll run is no longer a draft",
  "other-driver": "This driver's settlement line was not found",
  "lookup-failed": "Couldn't check the payroll run — try again",
  "no-line-found": "Couldn't find this trip's settlement — open it from Drivers payable",
};

export interface TripLinehaulRecalculateActionProps {
  tripUuid: string;
  /** Whose linehaul row this is — a team trip has one settlement line each. */
  driverUuid: string;
  /** The row's own `is_included`: this pay is attached to a payroll run. */
  isIncluded: boolean;
  /** Fired after a correction lands, so the caller can refresh its own cache. */
  onCorrected?: () => void;
}

/**
 * "Recalculate" on a linehaul row of the load page's Driver earnings panel —
 * the same dialog, endpoint and figures as the settlement screen's own action.
 *
 * It has to come from here rather than from `features/loads`: a trip's own
 * domain exposes no way to move the driver's share. `PATCH /trips/{uuid}` takes
 * miles and gross only, and the linehaul is re-derived from the contract on
 * every crew / miles / status change — deliberately, so the trip and the
 * eventual statement agree by construction. The single place a person may
 * correct the money is the settlement's copy of the trip, which is what this
 * corrects — by restating the rate; the dialog derives the pay from it.
 *
 * So it is gated twice over, and renders nothing unless both hold:
 *
 * - **`ap_payroll:update`.** The load page is a dispatcher's screen and must
 *   not call `/accounting/*` on their behalf — they would only collect a 403,
 *   and the settlement lookup below is itself an `/accounting/*` read.
 * - **The trip is on a line that can still be corrected** — a pending run, an
 *   unsettled statement. Past that the statement has snapshotted the money.
 *
 * A dispatcher, or a trip not yet on a run, therefore sees the row exactly as
 * before: no menu, nothing to press. A dispatcher's own way to set that pay is
 * `features/loads`' own `TripLinehaulRecalculateAction`, which corrects the
 * trip's row before it reaches a run at all.
 */
export function TripLinehaulRecalculateAction({
  tripUuid,
  driverUuid,
  isIncluded,
  onCorrected,
}: TripLinehaulRecalculateActionProps) {
  const [open, setOpen] = useState(false);
  const canCorrect = useCan(PERMISSIONS.AP_PAYROLL_UPDATE);

  const { target, blocker, isLoading } = useTripSettlementLookup(tripUuid, driverUuid, {
    // Without the permission every `/accounting/*` read here 403s, which would
    // only turn the menu into a disabled item with a misleading reason.
    enabled: isIncluded && canCorrect,
  });

  /* The correction addresses the settlement's copy of the trip, not the trip,
     so the load line has to be found on the statement first. */
  const { rows } = useLoadLinesQuery(target?.dplUuid ?? "");
  const line = rows.find((row) => row.trip_uuid === tripUuid) ?? null;

  /* Pay that is not on a payroll run yet shows nothing: there is no stored
     figure to correct, it is the ordinary state of most loads, and it is the
     one case where no `/accounting/*` request is made at all — a dispatcher's
     load page stays exactly as it was.

     `is_included` is the row's own flag and the same one that prints "In
     settlement" beside the figure, so the menu appears on exactly the rows a
     reader would expect. `/trips/{uuid}/settlement` is asked only afterwards,
     for the ids, and can come back empty on a trip whose pay is demonstrably
     on a statement — which is why it is not the gate. */
  if (!isIncluded || !canCorrect) return null;

  const unavailable = isLoading
    ? "Checking the payroll run…"
    : !target
      ? (BLOCKER_REASONS[blocker ?? "no-line-found"] ?? BLOCKER_REASONS["no-line-found"])
      : !line
        ? "This trip is not on the statement"
        : null;

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          {/* The same 30px round button the earnings rows use for Edit / Delete. */}
          <button
            type="button"
            aria-label="Linehaul actions"
            className="flex size-[30px] cursor-pointer items-center justify-center rounded-full border border-line bg-surface-secondary text-label hover:text-primary"
          >
            <IconDotsVertical className="size-4" />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-64">
          <DropdownMenuItem disabled={unavailable !== null} onSelect={() => setOpen(true)}>
            Recalculate
          </DropdownMenuItem>
          {unavailable ? (
            <p className="px-2 pt-0.5 pb-1.5 text-xs leading-4 text-label-tertiary">
              {unavailable}
            </p>
          ) : null}
        </DropdownMenuContent>
      </DropdownMenu>

      {target && line ? (
        <RecalculateLoadLineDialog
          open={open}
          onOpenChange={setOpen}
          dplUuid={target.dplUuid}
          payrollRunUuid={target.payrollRunUuid}
          line={line}
          onCorrected={onCorrected}
        />
      ) : null}
    </>
  );
}
