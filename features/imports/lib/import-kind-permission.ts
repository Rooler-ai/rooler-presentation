import type { ImportKind } from "@/shared/api/generated/models";
import { PERMISSIONS, type Permission } from "@/shared/rbac";

/**
 * Create permission of the table each kind writes into — one map gates the
 * `ImportButton`, the wizard's commit and the email-watchdog "Review & commit".
 */
export const IMPORT_KIND_PERMISSION: Record<ImportKind, Permission> = {
  fuel: PERMISSIONS.FUEL_TRANSACTION_CREATE,
  toll: PERMISSIONS.TOLL_CREATE,
  truck: PERMISSIONS.TRUCK_CREATE,
  trailer: PERMISSIONS.TRAILER_CREATE,
  broker: PERMISSIONS.BROKER_CREATE,
  fuel_card: PERMISSIONS.FUEL_CARD_CREATE,
  fuel_stop: PERMISSIONS.FUEL_STOP_CREATE,
};
