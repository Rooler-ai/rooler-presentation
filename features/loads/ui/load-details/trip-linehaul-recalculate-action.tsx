"use client";

import { useState } from "react";

import { PERMISSIONS, useCan } from "@/shared/rbac";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/shared/ui/components/dropdown-menu";
import { IconDotsVertical } from "@/shared/ui/icons";

import type { TripLinehaul } from "../../api/trip";
import { TripLinehaulRecalculateDialog } from "./trip-linehaul-recalculate-dialog";

export interface TripLinehaulRecalculateActionProps {
  tripUuid: string;
  /** The row being corrected — a team trip has one linehaul per driver. */
  entry: TripLinehaul;
  /** Row title, so the dialog names what is being changed. */
  title: string;
}

/**
 * "Recalculate" on a linehaul row that has not reached a payroll run yet
 * (BAC-353) — the same action AP offers on a settlement's copy, at the stage
 * where the trip's own row is still the authoritative one.
 *
 * A row shows exactly one of the two: this until `is_included`, AP's
 * `TripLinehaulRecalculateAction` after. The remaining conditions — the trip
 * has a load, this driver is on its crew, the trip is not cancelled — are the
 * server's to judge, and it names the one that failed through the stable
 * `linehaul_not_pending` / `linehaul_included` prefixes. Reconstructing that
 * ladder here, from data the panel does not have, would only risk disagreeing
 * with it.
 */
export function TripLinehaulRecalculateAction({
  tripUuid,
  entry,
  title,
}: TripLinehaulRecalculateActionProps) {
  const [open, setOpen] = useState(false);
  const canRecalculate = useCan(PERMISSIONS.TRIP_OVERRIDE_LINEHAUL);

  if (!canRecalculate) return null;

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
        <DropdownMenuContent align="end" className="w-56">
          <DropdownMenuItem onSelect={() => setOpen(true)}>Recalculate</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <TripLinehaulRecalculateDialog
        open={open}
        onOpenChange={setOpen}
        tripUuid={tripUuid}
        entry={entry}
        title={title}
      />
    </>
  );
}
