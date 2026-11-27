/**
 * The backend's rule for `engine_on` (docs/tasks/fleet-map.md, Backend
 * contract) — no provider reports ignition, so it is read off motion:
 *
 * - telematics moving / idling → true, stopped → false;
 * - phone GPS (no motion state) with speed > 0 → true, otherwise unknown.
 *
 * The API sends `engine_on` itself; this mirrors it for the realtime position
 * patches, so a pin recolours with the move rather than at the next fetch.
 */
export const deriveEngineOn = (
  positionSource: string | null | undefined,
  motionState: string | null | undefined,
  speedKph: number | null | undefined,
): boolean | null => {
  if (positionSource === "phone_gps") return (speedKph ?? 0) > 0 ? true : null;
  if (motionState === "moving" || motionState === "idling") return true;
  if (motionState === "stopped") return false;
  return null;
};
