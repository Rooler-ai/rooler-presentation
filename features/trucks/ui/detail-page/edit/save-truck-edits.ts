import {
  trucksAssignDriverToTruckEndpoint,
  trucksUnassignDriverFromTruckEndpoint,
  trucksUpdateExistingTruck,
} from "@/shared/api/generated/trucks/trucks";
import type { TruckUpdate } from "@/shared/api/generated/models";

import { isEmptyPatch } from "../../../lib/truck-edit-forms";

export interface SaveTruckEditsVars {
  truckUuid: string;
  /** Scalars, fleet manager, home site and the `ownership` block; an empty one is not sent. */
  patch: TruckUpdate;
  /**
   * The primary-driver seat when it changed, `null` when it did not (always
   * `null` for a pool truck). `""` on either side = nobody.
   */
  driver: { previous: string; next: string } | null;
  /**
   * `useReassignConfirm`'s `reassign`: a truck held by another driver is
   * confirmed before it is taken. Resolves `false` when the operator keeps the
   * current holder.
   */
  reassign: (send: (override: boolean) => Promise<unknown>, title: string) => Promise<boolean>;
}

/**
 * The requests of one Save on the truck detail page (the body of
 * `useTruckEditMode`'s `submitEdit`). Resolves `false` when the reassignment
 * was declined — nothing is saved then; rejects when a request is refused (the
 * driver change may already be saved — the hook refetches).
 */
export async function saveTruckEdits(vars: SaveTruckEditsVars): Promise<boolean> {
  // The driver goes first: it is the one write the operator may still turn
  // down (the truck is held by another driver → confirm), and declining
  // must leave the truck exactly as it was — nothing else saved yet.
  if (vars.driver) {
    const { previous, next } = vars.driver;
    // `is_primary` is intentionally omitted: refused for paired drivers,
    // and a lone assignee becomes primary via displacement anyway.
    if (next) {
      const assigned = await vars.reassign(
        (override) =>
          trucksAssignDriverToTruckEndpoint(vars.truckUuid, { driver_uuid: next, override }),
        "Reassign truck?",
      );
      if (!assigned) return false;
    } else if (previous) {
      await trucksUnassignDriverFromTruckEndpoint(vars.truckUuid, { driver_uuid: previous });
    }
  }
  if (!isEmptyPatch(vars.patch)) {
    await trucksUpdateExistingTruck(vars.truckUuid, vars.patch);
  }
  return true;
}
