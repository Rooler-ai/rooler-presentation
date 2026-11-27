import type { FleetVehicle } from "./vehicle";

/** Test fixture: a parked truck with a driver and no position. */
export const testVehicle = (overrides: Partial<FleetVehicle> = {}): FleetVehicle => ({
  uuid: "v",
  number: "GL0035",
  status: "available",
  driver: { uuid: "d1", name: "James Carter" },
  coDriver: null,
  dispatcher: { uuid: "p1", name: "Alex Adams" },
  latitude: null,
  longitude: null,
  location: null,
  engineOn: true,
  speedMph: null,
  headingDegrees: null,
  positionAt: null,
  ...overrides,
});
