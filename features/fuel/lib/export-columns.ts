/**
 * Strict export view for the fuel stops table — mirrors the columns the user
 * sees (no internal uuid fields). `field` is the backend export column; the
 * dialog intersects these with `GET /exports/tables` so any name the backend
 * doesn't expose silently drops instead of erroring.
 *
 * Keep in order/parity with the visible columns in `ui/columns`.
 */
export const FUEL_STOP_EXPORT_COLUMNS = [
  { field: "station_name", label: "Station" },
  // Stops are per company; the FK exports its natural key (the company name).
  // Dropped by the dialog until the backend's export table lists it.
  { field: "company_uuid", label: "Company" },
  { field: "chain", label: "Chain" },
  { field: "street_address", label: "Address" },
  { field: "city", label: "City" },
  { field: "state", label: "State" },
  { field: "zip", label: "ZIP" },
  { field: "fuel_stop_id", label: "Stop ID" },
  // The table's "Price (CPG)" and "Price Updated" columns are computed/realtime
  // values, not backend export columns, so they're intentionally absent.
] as const;
