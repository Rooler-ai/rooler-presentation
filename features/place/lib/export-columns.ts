/**
 * Strict export view for the places table — mirrors the columns the user sees
 * (no internal uuid/timestamp/geo fields). `field` is the backend export column;
 * the dialog intersects these with `GET /exports/tables` so any name the
 * backend doesn't expose silently drops instead of erroring.
 *
 * Keep in order/parity with the visible columns in `ui/columns`.
 */
export const PLACE_EXPORT_COLUMNS = [
  { field: "name", label: "Name" },
  { field: "street1", label: "Address Line 1" },
  { field: "street2", label: "Address Line 2" },
  { field: "city", label: "City" },
  { field: "state", label: "State" },
  { field: "postal_code", label: "Postal Code" },
  { field: "phone", label: "Phone" },
  { field: "email", label: "Email" },
  // latitude/longitude are exposed by the backend but not shown in the table,
  // so they're intentionally excluded from the strict-WYSIWYG export.
] as const;
