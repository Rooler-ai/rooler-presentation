import { PERMISSIONS, type Permission } from "@/shared/rbac";

/** Whose Documents tab: a truck, a trailer or a driver (one shape, handoff 09). */
export interface DocumentSlotsOwner {
  type: "truck" | "trailer" | "driver";
  uuid: string;
}

/** "truck" / "trailer" / "driver" — for sentences ("doesn't apply to this trailer"). */
export const documentOwnerNoun = (owner: Pick<DocumentSlotsOwner, "type">): string => owner.type;

const UPDATE_PERMISSION: Record<DocumentSlotsOwner["type"], Permission> = {
  truck: PERMISSIONS.TRUCK_UPDATE,
  trailer: PERMISSIONS.TRAILER_UPDATE,
  driver: PERMISSIONS.DRIVER_UPDATE,
};

/** The permission every write of the tab needs: `truck:update` / `trailer:update` / `driver:update`. */
export const documentOwnerUpdatePermission = (
  owner: Pick<DocumentSlotsOwner, "type">,
): Permission => UPDATE_PERMISSION[owner.type];
