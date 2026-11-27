/** One card of the "Service & repair history" rail (a work order or a maintenance completion). */
export interface ServiceHistoryEntry {
  id: string;
  title: string;
  cost: number | null;
  /** Absent when the visit has no recorded shop. */
  location?: string;
  /** [lng, lat] of the shop, for the rail map pins. */
  coordinates?: [number, number];
  checkIn: string;
  /** Open work orders have no completion date yet. */
  checkOut: string | null;
}
