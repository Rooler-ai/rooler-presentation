/**
 * Export view for the loads table — every column `GET /exports/tables` lists
 * for the `loads` key (and for `completed_loads`, which mirrors it), in the
 * order the board reads: what a load is, who works it, what it pulls, what it
 * pays, where it goes, then its paperwork and audit trail.
 *
 * `field` is the backend export column; the dialog intersects these with the
 * catalog, so a name the backend drops disappears from the dialog instead of
 * erroring — which is how `broker_uuid` / `dispatcher_uuid` silently went
 * missing when the export model started naming FK columns by their natural key.
 * Labels are ours: the fallback would title-case the raw field name.
 */
export const LOADS_EXPORT_COLUMNS = [
  // ── Identity ──
  { field: "load_number", label: "Load Number" },
  { field: "internal_id", label: "Internal ID" },
  { field: "shipment_id", label: "EDI Shipment ID" },
  // The carrier company — the export model names an FK by its natural key
  // (`broker_name`, `company_name` on contacts); absent from the catalog, it
  // simply drops out of the dialog.
  { field: "company_name", label: "Company" },

  // ── Status ──
  // `effective_status` is what the board and its tabs show (it adds
  // dispatched / enroute, which the stored `status` has no values for).
  { field: "effective_status", label: "Status" },
  { field: "status", label: "Stored Status" },
  { field: "invoice_status", label: "Invoice Status" },
  { field: "on_hold", label: "On Hold" },

  // ── People & teams ──
  { field: "broker_name", label: "Broker" },
  { field: "dispatcher_name", label: "Dispatcher" },
  { field: "assigned_team_name", label: "Assigned Team" },
  { field: "tracking_team_name", label: "Tracking Team" },
  { field: "drivers", label: "Drivers" },
  { field: "trip_driver_name", label: "Primary Driver" },

  // ── Equipment ──
  { field: "trip_truck_number", label: "Truck" },
  { field: "trip_trailer_number", label: "Trailer" },

  // ── Freight & money ──
  { field: "rate", label: "Rate" },
  { field: "rpm", label: "RPM" },
  { field: "commodity", label: "Commodity" },
  { field: "weight", label: "Weight" },

  // ── Miles & tracking ──
  { field: "loaded_miles", label: "Loaded Miles" },
  { field: "empty_miles", label: "Empty Miles" },
  { field: "total_miles", label: "Total Miles" },
  { field: "miles_left", label: "Miles Left" },
  { field: "eta", label: "ETA" },
  { field: "on_time", label: "On Time" },

  // ── Schedule ──
  { field: "first_pickup_date", label: "First Pickup Date" },
  { field: "last_delivery_date", label: "Last Delivery Date" },

  // ── Stops ──
  { field: "stop_count", label: "Stops" },
  { field: "first_stop_type", label: "First Stop Type" },
  { field: "first_stop_name", label: "First Stop Name" },
  { field: "first_stop_address", label: "First Stop Address" },
  { field: "first_stop_city", label: "First Stop City" },
  { field: "first_stop_state", label: "First Stop State" },
  { field: "first_stop_scheduled_start_date", label: "First Stop Start Date" },
  { field: "first_stop_scheduled_start_time", label: "First Stop Start Time" },
  { field: "first_stop_scheduled_end_date", label: "First Stop End Date" },
  { field: "first_stop_scheduled_end_time", label: "First Stop End Time" },
  { field: "last_stop_type", label: "Last Stop Type" },
  { field: "last_stop_name", label: "Last Stop Name" },
  { field: "last_stop_address", label: "Last Stop Address" },
  { field: "last_stop_city", label: "Last Stop City" },
  { field: "last_stop_state", label: "Last Stop State" },
  { field: "last_stop_scheduled_start_date", label: "Last Stop Start Date" },
  { field: "last_stop_scheduled_start_time", label: "Last Stop Start Time" },
  { field: "last_stop_scheduled_end_date", label: "Last Stop End Date" },
  { field: "last_stop_scheduled_end_time", label: "Last Stop End Time" },

  // ── Documents ──
  { field: "has_rate_confirmation", label: "Has Rate Confirmation" },
  { field: "has_bol", label: "Has BOL" },
  { field: "has_pod", label: "Has POD" },
  { field: "missing_documents", label: "Missing Documents" },

  // ── Flags & meta ──
  { field: "tags", label: "Tags" },
  { field: "is_team_load", label: "Team Load" },
  { field: "is_lane_load", label: "Lane Load" },
  { field: "color", label: "Color" },
  { field: "created_by_name", label: "Created By" },
  { field: "created_at", label: "Created" },
  { field: "updated_at", label: "Updated" },
] as const;
