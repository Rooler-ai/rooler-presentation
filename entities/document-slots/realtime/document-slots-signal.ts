import type { DocumentSlotsRead } from "@/shared/api/generated/models";
import type { DocumentSlotsChangedEvent } from "@/shared/realtime/types";

import type { DocumentSlotsOwner } from "../model/owner";

/** The hooked-up trailer of a truck's Documents tab: its trailer slots' owner (null on a trailer's own tab). */
export const hookedTrailerUuid = (tab: DocumentSlotsRead | undefined): string | null =>
  tab?.owner === "trailer"
    ? null
    : (tab?.slots.find((slot) => slot.owner === "trailer" && slot.owner_uuid)?.owner_uuid ?? null);

/**
 * Does a `document_slots.changed` signal concern this owner's Documents tab?
 * Yes for the owner's own files (a driver's restricted slot sends no slot or
 * file — the owner is enough); on a truck's tab also for its hooked-up
 * trailer's (their slots are listed there) — the contract's client rule.
 */
export const documentSlotsSignalHitsOwner = (
  event: Pick<DocumentSlotsChangedEvent, "owner" | "owner_uuid">,
  owner: DocumentSlotsOwner,
  hookedTrailerUuid: string | null,
): boolean => {
  if (event.owner === owner.type && event.owner_uuid === owner.uuid) return true;
  return (
    owner.type === "truck" &&
    event.owner === "trailer" &&
    hookedTrailerUuid !== null &&
    event.owner_uuid === hookedTrailerUuid
  );
};
