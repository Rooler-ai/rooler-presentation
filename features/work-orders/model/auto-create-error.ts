import { isAxiosError } from "axios";

/**
 * How `POST /work-orders/auto` settled one field: sent by the client, matched
 * off the page, or one of the three ways the page failed to settle it.
 */
export type WorkOrderAutoFieldStatus =
  "provided" | "matched" | "not_found" | "ambiguous" | "not_on_document";

export type WorkOrderAutoFieldResolution = {
  /** Request field the entry is about — `truck_uuid`, `vendor_uuid`, … */
  field: string;
  status: WorkOrderAutoFieldStatus | (string & {});
  /** Ready sentence, shown as-is; it already names the unit number it read. */
  detail: string;
  read_from_document?: string | null;
};

/**
 * The 422 `/work-orders/auto` answers when neither a truck nor a trailer could
 * be resolved — the one thing a work order cannot go without. `detail` is an
 * object here, not FastAPI's usual string / validation array:
 *
 * ```json
 * { "detail": { "message": "…", "code": "work_order_unit_unresolved",
 *               "fields": [{ "field": "truck_uuid", "status": "not_found", "detail": "…" }],
 *               "unresolved": [ …every field that failed, vendor/driver/procedure too… ] } }
 * ```
 *
 * Recovery is a re-POST of the same files with the missing uuid filled in.
 */
export type WorkOrderUnitUnresolvedError = {
  message: string;
  /** The truck and trailer entries — the ones that block the create. */
  fields: WorkOrderAutoFieldResolution[];
  /** Every field that failed, blocking or not. */
  unresolved: WorkOrderAutoFieldResolution[];
};

const UNIT_UNRESOLVED_CODE = "work_order_unit_unresolved";

const toResolutions = (value: unknown): WorkOrderAutoFieldResolution[] =>
  Array.isArray(value)
    ? value.filter(
        (item): item is WorkOrderAutoFieldResolution =>
          typeof item === "object" &&
          item !== null &&
          typeof (item as WorkOrderAutoFieldResolution).field === "string" &&
          typeof (item as WorkOrderAutoFieldResolution).detail === "string",
      )
    : [];

/** Read {@link WorkOrderUnitUnresolvedError} off an error, or `null` if it is not one. */
export const getWorkOrderUnitUnresolvedError = (
  error: unknown,
): WorkOrderUnitUnresolvedError | null => {
  if (!isAxiosError(error) || error.response?.status !== 422) return null;

  const detail = (error.response.data as { detail?: unknown } | undefined)?.detail;
  if (typeof detail !== "object" || detail === null || Array.isArray(detail)) return null;

  const { code, message, fields, unresolved } = detail as Record<string, unknown>;
  if (code !== UNIT_UNRESOLVED_CODE) return null;

  return {
    message: typeof message === "string" ? message : "",
    fields: toResolutions(fields),
    unresolved: toResolutions(unresolved),
  };
};
