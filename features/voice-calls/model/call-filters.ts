import { CALL_STATUS_CONFIG, voiceCallOwnerLabel } from "@/entities/voice-assistant";
import type { FilterFieldOption } from "@/shared/ui/query-filters";
import type { SortFieldMap } from "@/shared/ui/data-grid-table/server-sorting";
import { COMPANY_COLUMN_ID, COMPANY_SORT_FIELD } from "@/shared/ui";

/**
 * One presentation / sort vocabulary for every calls table — the account-wide
 * Logs board and an assistant's Logs tab — so the two cannot drift.
 *
 * Which fields are filterable, and with which operators, is NOT here: that
 * comes from `query-config`, so a field the backend adds shows up on its own.
 * What stays is what the backend does not ship — the dot colours, the column →
 * sort-path map, and the handful of labels that have to read the way this
 * table's own columns read.
 */

/**
 * Label overrides, keyed by query-config path. Only where the backend's generic
 * name would not match what the column says — "Placed for" is the header on
 * both the list and the detail view, and the two owner fields have to be told
 * apart. Everything else takes its name from `query-config`.
 */
export const CALL_FILTER_LABELS: Record<string, string> = {
  from_number: "From",
  to_number: "To",
  owner_type: "Placed for (type)",
  owner_name: "Placed for (name)",
  "driver.uuid": "Driver",
  "candidate.uuid": "Candidate",
  "user.uuid": "User",
  "vendor.uuid": "Vendor",
  "broker.uuid": "Broker",
  "contact.uuid": "Contact",
  "issue.uuid": "Fleet issue",
  started_at: "Started",
  "company.uuid": "Company",
  "company.name": "Company name",
};

/** Enum presentation reuses the table's status config: same labels + dots. */
export const CALL_FILTER_OPTIONS: Record<string, FilterFieldOption[]> = {
  status: Object.entries(CALL_STATUS_CONFIG).map(([value, info]) => ({
    value,
    label: info.label,
    dotColor: info.color,
  })),
  direction: [
    { value: "inbound", label: "Inbound" },
    { value: "outbound", label: "Outbound" },
  ],
  // The closed `owner_type` set (query-config advertises the same enum);
  // labels come from the one owner-label helper the cards and cells use.
  owner_type: ["driver", "candidate", "user", "vendor", "broker", "contact", "issue"].map(
    (value) => ({ value, label: voiceCallOwnerLabel(value) }),
  ),
};

/** column.id → backend sort field; gated on `query-config.sortable`. */
export const CALL_SORT_FIELDS: SortFieldMap = {
  startedAt: "started_at",
  status: "status",
  duration: "duration_seconds",
  cost: "cost",
  [COMPANY_COLUMN_ID]: COMPANY_SORT_FIELD,
};

/** Newest first until the user sorts a column, and only if the server allows it. */
export const DEFAULT_CALLS_SORT = "created_at:desc";
