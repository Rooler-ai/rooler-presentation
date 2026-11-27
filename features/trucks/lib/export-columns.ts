/**
 * Strict export view for the trucks table — mirrors the columns the user sees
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
export const TRUCK_EXPORT_COLUMNS = [
  { field: "truck_number", label: "Truck Number" },
  // The company the row is at — exports include the pool (row 44), whose rows
  // need it to be told apart. An FK exports its natural key (the company name);
  // dropped by the catalog intersection until `GET /exports/tables` lists it.
  { field: "company_uuid", label: "Company" },
  { field: "make", label: "Make" },
  { field: "model", label: "Model" },
  { field: "year", label: "Year" },
  // The table's Odometer shows the live reading; `odometer` (hand-entered) and
  // `telematics_odometer` are the two sources behind it and are exported too,
  // because a fleet reconciling mileage needs to see which one disagreed.
  { field: "current_odometer", label: "Odometer" },
  { field: "current_odometer_source", label: "Odometer Source" },
  { field: "odometer", label: "Odometer (Entered)" },
  { field: "telematics_odometer", label: "Odometer (Telematics)" },
  { field: "odometer_updated_at", label: "Odometer Updated" },
  { field: "vin", label: "VIN" },
  { field: "plate_number", label: "Plate Number" },
  { field: "state", label: "Plate State" },
  { field: "color", label: "Color" },
  { field: "assigned_drivers", label: "Assigned Drivers" },
  { field: "is_available", label: "Available" },
  { field: "current_location", label: "Current Location" },
  { field: "gateway_status", label: "Gateway" },
  { field: "motion_state", label: "Motion State" },
  { field: "motion_duration", label: "Motion Duration" },
  { field: "fuel_percentage", label: "Fuel %" },
  { field: "speed_kph", label: "Speed (kph)" },
  { field: "position_at", label: "Position At" },
  { field: "status", label: "Status" },
  { field: "warnings", label: "Warnings" },
  // Ownership, compliance and maintenance: on the truck's detail page rather
  // than the board, but they are the fields a fleet export is actually taken
  // for — a roster with no registration expiry answers nothing.
  { field: "ownership_type", label: "Ownership Type" },
  { field: "owner_name", label: "Owner" },
  { field: "fleet_manager", label: "Fleet Manager" },
  { field: "has_registration_doc", label: "Registration On File" },
  { field: "registration_expires_on", label: "Registration Expires" },
  { field: "next_maintenance_due_on", label: "Next Maintenance Due" },
  { field: "next_maintenance_due_miles", label: "Next Maintenance Miles" },
  // Spec / dimensions — what a permit or a load-planning question needs.
  { field: "fuel_tank_capacity", label: "Fuel Tank Capacity" },
  { field: "gross_weight_lbs", label: "Gross Weight (lbs)" },
  { field: "axle_count", label: "Axles" },
  { field: "length_in", label: "Length (in)" },
  { field: "width_in", label: "Width (in)" },
  { field: "height_in", label: "Height (in)" },
  { field: "created_at", label: "Created" },
  // The board's "Last Updated" column. It used to be absent here because the
  // registry only carried `created_at`; it carries `updated_at` now.
  { field: "updated_at", label: "Last Updated" },
] as const;
