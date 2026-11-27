import type { DriverRead as Driver } from "@/shared/api/generated/models";

/** `driver_created` / `driver_updated` payload — full REST driver snapshot. */
export type DriverCreatedEventData = Driver;
export type DriverUpdatedEventData = Driver;

/** Driver row id from WS driver snapshot events. */
export const getDriverEventUuid = (data: Pick<Driver, "uuid">): string => data.uuid.trim();
