/**
 * Status pill config for a load's dispatch status inside an AR batch, in the
 * `OutlineStatusBadge` shape (label + text colour class + optional check).
 *
 * Deliberately a copy of the loads-side map rather than an import: AR is a
 * sibling feature and may not reach into `features/loads`, and there is no
 * `entities/load` slice to host the shared vocabulary. Six lines of duplication
 * beat a new entities slice; keep the two in step if the palette moves.
 */
export interface ArLoadStatusConfig {
  label: string;
  textClassName: string;
  showCheck?: boolean;
}

export const AR_LOAD_STATUS_CONFIG: Record<string, ArLoadStatusConfig> = {
  created: { label: "Created", textClassName: "text-slate-600" },
  assigned: { label: "Assigned", textClassName: "text-amber-700" },
  dispatched: { label: "Dispatched", textClassName: "text-amber-700" },
  enroute: { label: "Enroute", textClassName: "text-sky-700" },
  completed: { label: "Completed", textClassName: "text-emerald-700", showCheck: true },
  cancelled: { label: "Cancelled", textClassName: "text-rose-700" },
};
