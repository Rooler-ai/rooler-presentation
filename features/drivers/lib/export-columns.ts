/**
 * Export labels for the drivers table. `field` is the backend export column.
 * The page exports in `"extend"` mode: these come first under these labels,
 * and every other column the backend exposes follows under its humanized name
 * (a name the backend doesn't expose drops instead of erroring).
 *
 * The visible drivers table is mostly joined data — the full name comes from the
 * user record and employment status from the driver contract, neither of which
 * has a direct export column. So rather than a thin strict mirror this is a
 * sensible business export built from the driver's own exportable columns plus
 * its FK natural keys (`*_uuid` columns export a human-readable key, labelled
 * here by the entity they point to).
 */
export const DRIVER_EXPORT_COLUMNS = [
  { field: "user_uuid", label: "Driver" },
  // The company the row is at — exports include the pool (row 44), whose rows
  // need it to be told apart. An FK exports its natural key (the company name);
  // dropped by the catalog intersection until `GET /exports/tables` lists it.
  { field: "company_uuid", label: "Company" },
  { field: "driver_status", label: "Driver Status" },
  { field: "is_primary", label: "Primary" },
  { field: "rating", label: "Rating" },
  { field: "current_truck_uuid", label: "Truck" },
  { field: "current_trailer_uuid", label: "Trailer" },
  { field: "current_dispatcher_uuid", label: "Dispatcher" },
  { field: "co_driver_uuid", label: "Co-Driver" },
  { field: "home_city", label: "Home City" },
  { field: "home_state", label: "Home State" },
] as const;
