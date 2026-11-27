import {
  trailersAssignDriverToTrailerEndpoint,
  trailersUnassignDriverFromTrailerEndpoint,
  trailersUpdateExistingTrailer,
} from "@/shared/api/generated/trailers/trailers";
import type { TrailerUpdate } from "@/shared/api/generated/models";

import { isEmptyPatch } from "../../../lib/trailer-edit-forms";

export interface SaveTrailerEditsVars {
  trailerUuid: string;
  /** Scalars, specifications, fleet manager and home site; an empty one is not sent. */
  patch: TrailerUpdate;
  /**
   * The primary-driver seat when it changed, `null` when it did not (always
   * `null` for a pool trailer). `""` on either side = nobody.
   */
  driver: { previous: string; next: string } | null;
  /**
   * `useReassignConfirm`'s `reassign`: a trailer held by another driver is
   * confirmed before it is taken. Resolves `false` when the operator keeps the
   * current holder.
   */
  reassign: (send: (override: boolean) => Promise<unknown>, title: string) => Promise<boolean>;
}

/**
 * The requests of one Save on the trailer detail page (the body of
 * `useTrailerEditMode`'s `submitEdit`). Resolves `false` when the reassignment
 * was declined — nothing is saved then; rejects when a request is refused (the
 * driver change may already be saved — the hook refetches).
 */
export async function saveTrailerEdits(vars: SaveTrailerEditsVars): Promise<boolean> {
  // The driver goes first: it is the one write the operator may still turn
  // down (the trailer is held by another driver → confirm), and declining
  // must leave the trailer exactly as it was — nothing else saved yet.
  if (vars.driver) {
    const { previous, next } = vars.driver;
    // `is_primary` is intentionally omitted: refused for paired drivers,
    // and a lone assignee becomes primary via displacement anyway.
    if (next) {
      const assigned = await vars.reassign(
        (override) =>
          trailersAssignDriverToTrailerEndpoint(vars.trailerUuid, { driver_uuid: next, override }),
        "Reassign trailer?",
      );
      if (!assigned) return false;
    } else if (previous) {
      await trailersUnassignDriverFromTrailerEndpoint(vars.trailerUuid, { driver_uuid: previous });
    }
  }
  if (!isEmptyPatch(vars.patch)) {
    await trailersUpdateExistingTrailer(vars.trailerUuid, vars.patch);
  }
  return true;
}
