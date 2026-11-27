export type CalendarView = "week";

export type EventMode = "load" | "empty";

export interface Driver {
  id: string;
  /**
   * Identity of the ROW, which is a driver under ONE dispatcher — not a driver.
   * The same driver legitimately appears in two dispatcher groups when some of
   * their loads carry a `dispatcher_uuid` and others don't, and keying anything
   * per-row by `id` alone silently merges the two: the second row's totals
   * overwrite the first's and both rows show the union of both event sets.
   * Absent for drivers built outside `transformGroups`, where `id` is the row.
   */
  rowId?: string;
  name: string;
  truckNumber?: string;
  truckId?: string;
  trailerNumber?: string;
  trailerId?: string;
  rating?: number | null;
  contractType?: string | null;
  /** Contract behind `contractType` — makes the pill a link to the driver's HR tab. */
  contractUuid?: string | null;
  /** false → no active contract ("No contract" pill on the row). */
  hasActiveContract?: boolean;
  dispatcher?: string;
  /**
   * Week totals AS THE API COMPUTED THEM (`total_revenue` / `total_miles` /
   * `rpm` on the gross-board response). The backend owns which loads belong to
   * a week; the browser must not re-decide it. Summing the rendered bars used
   * to drop any load delivering after the visible week — and because the API
   * only returns such a load in its start week, that revenue was counted in no
   * week at all.
   */
  totalRevenue?: number;
  totalMiles?: number;
  rpm?: number;
}

export interface NoteAuthor {
  uuid: string;
  email: string;
  full_name: string;
  avatar_url: string | null;
}

export interface EventNote {
  uuid: string;
  owner_type: string;
  owner_uuid: string;
  owner: null;
  content: string;
  created_by: NoteAuthor;
  created_at: string;
  updated_at: string;
}

export interface CalendarEvent {
  id: string;
  title: string;
  description?: string;
  start: Date;
  end: Date;
  allDay?: boolean;
  color?: EventColor;
  label?: string;
  location?: string;
  driverId?: string; // Changed from driver to driverId to reference the driver ID
  /**
   * The company the gross-board row belongs to. The week card shows it as a
   * company mark only while the selection spans several companies.
   */
  company?: { uuid: string; name: string } | null;
  /**
   * Which {@link Driver.rowId} this event belongs to. Set by `transformGroups`
   * from the dispatcher group the event arrived in, so a driver who appears
   * under two dispatchers keeps each group's events on their own row. Absent on
   * events created locally (optimistic inserts) — those fall back to the
   * driver's first row.
   */
  rowId?: string;
  miles?: number; // Distance in miles for trucking routes
  revenue?: number; // Revenue/rate for load events
  mode?: EventMode; // Load or Empty
  objectType?: "load" | "draft" | "event"; // Type from API: load, draft, or event
  loadUuid?: string | null; // The actual load UUID (for load events)
  notes?: EventNote[]; // Notes attached to this event
  /**
   * Truck/trailer stamped on the event when it was created (BAC-385), carried
   * ONLY when it differs from the driver's current assignment — the row's truck
   * columns say "now", this says "then", and the board marks the difference.
   * Each half is null when that one still matches.
   */
  assignmentSnapshot?: {
    truckNumber: string | null;
    trailerNumber: string | null;
  };
  meta?: {
    done?: boolean;
    shipment_id?: string;
    [key: string]: unknown;
  };
}

export type EventColor =
  "blue" | "orange" | "violet" | "rose" | "emerald" | "red" | "yellow" | "cyan" | "indigo";
