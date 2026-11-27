"use client";

import { PERMISSIONS, useCan } from "@/shared/rbac";

import type { FinanceVehicleKind } from "./use-vehicle-recurring-charges-query";

/**
 * May the user edit this vehicle's finance / insurance records?
 *
 * Finance, scheduled payments and insurance have no permission of their own —
 * the server enforces them under the owning vehicle's `truck:update` /
 * `trailer:update` (BAC-351), so that is the rule mirrored here.
 */
export const useCanEditVehicle = (vehicle: FinanceVehicleKind): boolean =>
  useCan(vehicle === "truck" ? PERMISSIONS.TRUCK_UPDATE : PERMISSIONS.TRAILER_UPDATE);
