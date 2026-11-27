/**
 * Request lifecycle (guide 09 "States and transitions"): `requested` →
 * `received` (an upload, a typed answer or "mark received") or `cancelled`.
 */
export type DocumentRequestStatus = "requested" | "received" | "cancelled";

export interface DocumentRequestStatusMeta {
  label: string;
  /** Text colour of the outline pill. */
  className: string;
}

export const DOCUMENT_REQUEST_STATUS_META: Record<
  DocumentRequestStatus,
  DocumentRequestStatusMeta
> = {
  requested: { label: "Waiting", className: "text-accent-orange" },
  received: { label: "Received", className: "text-accent-green" },
  cancelled: { label: "Cancelled", className: "text-label-tertiary" },
};

/** Board tabs — each one a `status` clause over the same list. */
export type DocumentRequestsTab = "open" | "received" | "cancelled" | "all";

export const DOCUMENT_REQUESTS_TAB_PARAM = "tab";

export const DOCUMENT_REQUESTS_TABS: readonly {
  value: DocumentRequestsTab;
  label: string;
  status: DocumentRequestStatus | null;
}[] = [
  { value: "open", label: "Waiting", status: "requested" },
  { value: "received", label: "Received", status: "received" },
  { value: "cancelled", label: "Cancelled", status: "cancelled" },
  { value: "all", label: "All", status: null },
];

/** The board drives `status` with its tabs — keep it out of the quick-filter row. */
export const DOCUMENT_REQUESTS_QUICK_FILTER_EXCLUDE = ["status"];

/** `query-config` entity key (shared cache with nothing else). */
export const DOCUMENT_REQUESTS_QUERY_CONFIG_ENTITY = "hr-hiring-document-requests";
