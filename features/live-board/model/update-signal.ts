/**
 * Change signals for the live board's realtime highlights (`CellUpdateFlash` /
 * `RowUpdateStripe` from `@/shared/ui/data-grid-table`): one printable string
 * per watched column — a cell flashes when its string changes.
 *
 * Deliberately absent: `currentLocation`, motion state, `eta`, `milesLeft`
 * AND `onTime`. The first four drift on every `truck_location_updated` /
 * `waypoint_eta_updated` tick (seconds apart), so highlighting them would
 * keep the board permanently blinking. `onTime` was tried as a stripe-only
 * trigger and cut: each provider location sync (~all trucks at once) kicks an
 * ETA recalc wave whose `on_time` jitters at the late/on-time boundary — the
 * board grew batches of stripes with no flashing cell to explain them.
 */
import type { Dispatch } from "./dispatch";
import { APPOINTMENT_META_KEY, ORIGIN_DELIVERY_META_KEY, readDriverMetaNote } from "./driver-meta";

type Signal = (dispatch: Dispatch) => string;

/** Keyed by column id — the column defs pull their own signal from here. */
export const cellUpdateSignals = {
  loadNumber: (d) => d.loadNumber,
  drivers: (d) => d.drivers,
  driversPhone: (d) => d.driversPhone,
  dispatcherName: (d) => d.dispatcherName,
  truckNumber: (d) => d.truckNumber,
  trailerNumber: (d) => d.trailerNumber,
  // The pending-approval badge rides in the Status cell (FRONTEND-122), so a
  // new/resolved request flashes it too.
  status: (d) => `${d.status}|${d.pendingStatusChange?.requestUuid ?? ""}`,
  appointment: (d) =>
    [
      // Without a current stop the cell prints "<STATUS> <HH:MM> <DAY>" from
      // `entry.updated_at`, so the text shifts whenever ANY patch touches the
      // row — watching it would flash Appointment for edits made in other
      // columns. The manual-window and meta-note parts below still cover the
      // appointment data a stop-less row can actually carry.
      d.currentWaypointUuid ? d.appointment : "",
      d.manualEtaStart ?? "",
      d.manualEtaEnd ?? "",
      // No-load rows type the appointment into the driver's meta instead.
      d.loadId ? "" : readDriverMetaNote(d.primaryDriverMeta, APPOINTMENT_META_KEY),
    ].join("|"),
  originDelivery: (d) =>
    [
      d.currentWaypointUuid ?? "",
      d.originDelivery,
      d.loadId ? "" : readDriverMetaNote(d.primaryDriverMeta, ORIGIN_DELIVERY_META_KEY),
    ].join("|"),
  reservedLoads: (d) => d.reservedLoads.map((rl) => `${rl.uuid}:${rl.onHold ? 1 : 0}`).join(","),
} satisfies Record<string, Signal>;

/**
 * The row-level signal for the left-edge stripe: exactly the watched cells —
 * the stripe is the far-vision twin of a cell flash, so it must never light
 * up without one.
 */
export const rowUpdateSignal = (dispatch: Dispatch): string =>
  Object.values<Signal>(cellUpdateSignals)
    .map((signal) => signal(dispatch))
    .join("|");
