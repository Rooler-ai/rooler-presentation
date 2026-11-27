/**
 * Strict export view for the trailers table — mirrors the columns the user sees
 * (no internal uuid fields). `field` is the backend export column; the dialog
 * intersects these with `GET /exports/tables` so any name the backend doesn't
 * expose silently drops instead of erroring.
 *
 * That silence is why this list has to be kept current: a board column with no
 * entry here can never be exported no matter what the backend offers, and
 * nothing anywhere says so. Verified against the live registry 2026-09-13 —
 * every field below is present, so nothing here drops.
 *
 * Keep in order/parity with the visible columns in `ui/columns`.
 */
export const TRAILER_EXPORT_COLUMNS = [
  { field: "trailer_number", label: "Trailer Number" },
  // The company the row is at — exports include the pool (row 44), whose rows
  // need it to be told apart. An FK exports its natural key (the company name);
  // dropped by the catalog intersection until `GET /exports/tables` lists it.
  { field: "company_uuid", label: "Company" },
  { field: "warnings", label: "Warnings" },
  { field: "year", label: "Year" },
  { field: "make", label: "Make" },
  { field: "model", label: "Model" },
  { field: "trailer_type", label: "Type" },
  { field: "vin", label: "VIN" },
  { field: "plate_number", label: "Plate Number" },
  { field: "state", label: "State" },
  // The board's single "Ownership" cell is these two facts together.
  { field: "ownership_type", label: "Ownership Type" },
  { field: "owner_name", label: "Owner" },
  { field: "assigned_truck_number", label: "Assigned Truck" },
  // The board labels this one "Operator", not by its field name.
  { field: "current_driver_name", label: "Operator" },
  { field: "assigned_drivers", label: "Assigned Drivers" },
  { field: "is_available", label: "Available" },
  { field: "status", label: "Status" },
  { field: "motion_state", label: "Fleet Status" },
  { field: "motion_duration", label: "Aging" },
  { field: "gateway_status", label: "Gateway" },
  { field: "current_location", label: "Location" },
  { field: "position_at", label: "Position At" },
  // The board's "Registration" cell is the expiry date.
  { field: "has_registration_doc", label: "Registration On File" },
  { field: "registration_expires_on", label: "Registration Expires" },
  { field: "fleet_manager", label: "Fleet Manager" },
  { field: "color", label: "Color" },
  { field: "notes_count", label: "Notes" },
  { field: "created_at", label: "Created" },
  { field: "updated_at", label: "Last Updated" },
  // "Tags" is on the board but has no export column in the registry, so it is
  // deliberately absent rather than declared-and-dropped.
] as const;
