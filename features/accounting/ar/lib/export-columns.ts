/**
 * Strict export view for the AR batches table — mirrors the columns the user
 * sees (no internal uuid/audit fields). `field` is the backend export column;
 * the dialog intersects these with `GET /exports/tables` so any name the
 * backend doesn't expose silently drops instead of erroring. The audit FK
 * columns (`created_by_uuid` / `updated_by_uuid`) are intentionally excluded.
 */
export const AR_BATCH_EXPORT_COLUMNS = [
  { field: "reference_number", label: "Reference" },
  { field: "status", label: "Status" },
  { field: "total_amount", label: "Total Amount" },
  { field: "transport_mode", label: "Transport Mode" },
  { field: "due_date", label: "Due Date" },
  { field: "posted_at", label: "Posted" },
  { field: "paid_at", label: "Paid" },
  { field: "created_at", label: "Created" },
] as const;
