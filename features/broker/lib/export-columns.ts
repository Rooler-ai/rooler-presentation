/**
 * Strict export view for the brokers table — mirrors the columns the user sees
 * (no internal uuid/timestamp fields). `field` is the backend export column;
 * the dialog intersects these with `GET /exports/tables` so any name the
 * backend doesn't expose silently drops instead of erroring.
 *
 * Keep in order/parity with the visible columns in `ui/columns`. The table
 * shows a single combined "Address" column; the backend export splits it into
 * line1/line2/city/state/postal, so those are listed individually here.
 * Billing-* fields aren't shown in the table view, so they're omitted for
 * strict WYSIWYG.
 */
export const BROKER_EXPORT_COLUMNS = [
  { field: "name", label: "Name" },
  { field: "email", label: "Email" },
  { field: "phone", label: "Phone" },
  { field: "website_url", label: "Website" },
  { field: "mc_number", label: "MC Number" },
  { field: "credit_score", label: "Credit Score" },
  { field: "status", label: "Status" },
  { field: "address_line1", label: "Address Line 1" },
  { field: "address_line2", label: "Address Line 2" },
  { field: "city", label: "City" },
  { field: "state", label: "State" },
  { field: "postal_code", label: "Postal Code" },
] as const;
