/**
 * Strict export view for the contacts table — mirrors the columns the user sees
 * (no internal uuid/timestamp fields). `field` is the backend export column;
 * the dialog intersects these with `GET /exports/tables` so any name the
 * backend doesn't expose silently drops instead of erroring.
 *
 * Keep in order/parity with the visible contacts columns.
 */
export const CONTACT_EXPORT_COLUMNS = [
  { field: "first_name", label: "First Name" },
  { field: "last_name", label: "Last Name" },
  { field: "email", label: "Email" },
  { field: "phone", label: "Phone" },
  { field: "mobile", label: "Mobile" },
  { field: "company_name", label: "Company" },
  { field: "job_title", label: "Job Title" },
  { field: "contact_type", label: "Type" },
  { field: "city", label: "City" },
  { field: "state", label: "State" },
] as const;
