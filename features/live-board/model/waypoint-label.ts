/**
 * How a stop is named wherever the board lists a load's waypoints — the
 * Origin/Delivery picker and the Appointment cell's manual-ETA editor read the
 * same way, so a dispatcher recognises the same stop in both.
 */

/** `PU` / `DEL`, the shorthand the Appointment column uses. */
export const stopKind = (type?: string | null): string =>
  type?.toLowerCase() === "pickup" ? "PU" : type ? "DEL" : "";

export const stopLabel = (waypoint: { type?: string | null; shortAddress: string }): string => {
  const kind = stopKind(waypoint.type);
  const address = waypoint.shortAddress || "Unnamed stop";
  return kind ? `${kind} · ${address}` : address;
};
