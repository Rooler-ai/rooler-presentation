/**
 * Strict export view for the claims table — mirrors the columns the user sees
 * (no internal uuid/timestamp fields). `field` is the backend export column;
 * the dialog intersects these with `GET /exports/tables` so any name the
 * backend doesn't expose silently drops instead of erroring. FK `*_uuid`
 * columns resolve to the related entity's label.
 *
 * Keep in order/parity with the visible columns in `ui/columns`.
 */
export const CLAIM_EXPORT_COLUMNS = [
  { field: "claim_id", label: "Claim ID" },
  // The owning company; dropped by the catalog intersection where the backend has no such column.
  { field: "company_uuid", label: "Company" },
  { field: "claim_type", label: "Claim type" },
  { field: "first_driver_uuid", label: "Driver" },
  { field: "second_driver_uuid", label: "Second driver" },
  { field: "trailer_uuid", label: "Trailer" },
  { field: "truck_uuid", label: "Truck" },
  { field: "incident_date", label: "Incident date" },
  // The deprecated contacts, owed-to and amount owed are gone (BAC-563); the
  // amount claimed is the amount.
  { field: "amount_claimed", label: "Amount claimed" },
  { field: "stage", label: "Stage" },
  { field: "status", label: "Status" },
  { field: "next_action_date", label: "Next action" },
  { field: "full_address", label: "Location" },
] as const;
