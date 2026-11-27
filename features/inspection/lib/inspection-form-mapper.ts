import type {
  InspectionCreate,
  InspectionLevel,
  InspectionListItem,
  InspectionViolationCreate,
} from "@/shared/api/generated/models";
import type { CreateInspectionFormValues } from "@/shared/schemas";

const ref = (v: string | null | undefined): string | null => (v ? v : null);
const dateOrNull = (v: string | undefined): string | null => (v?.trim() ? v : null);
const textOrNull = (v: string | undefined): string | null => (v?.trim() ? v.trim() : null);
/** A typed fee as a number, or `null` when blank or not numeric. */
const feeValue = (v: string | undefined): number | null => {
  const trimmed = v?.trim();
  if (!trimmed) return null;
  const parsed = Number(trimmed);
  return Number.isFinite(parsed) ? parsed : null;
};
/** Trim an ISO date/datetime down to the `yyyy-mm-dd` the date picker expects. */
const toDateInput = (v: string | null | undefined): string => (v ? (v.split("T")[0] ?? "") : "");

/** Inverse of {@link toPayload}: prefill the form from an existing inspection. */
export function inspectionToFormValues(i: InspectionListItem): CreateInspectionFormValues {
  return {
    first_driver_uuid: i.first_driver?.uuid ?? "",
    second_driver_uuid: i.second_driver?.uuid ?? null,
    truck_uuid: i.truck?.uuid ?? "",
    trailer_uuid: i.trailer?.uuid ?? null,
    load_uuid: i.load?.uuid ?? null,
    type: i.type,
    frequency: i.frequency ?? null,
    inspection_level: i.inspection_level ?? null,
    data_q: i.data_q ?? null,
    inspection_date: toDateInput(i.inspection_date),
    due_date: toDateInput(i.due_date),
    expires: toDateInput(i.expires),
    court_date: toDateInput(i.court_date),
    court_time: i.court_time ?? "",
    location: i.location ?? "",
    city: i.city ?? "",
    state: i.state ?? "",
    note: i.note ?? "",
    violation_found: i.violation_found ?? false,
    fee_is_percent: i.fee_is_percent,
    fee_value: i.fee_value != null ? String(i.fee_value) : "",
    // Left empty on purpose: the edit dialog doesn't render this grid, and it
    // is replace-semantics on the backend — an empty list would wipe the
    // stored rows. `toPayload` skips the list when it has none.
    violations: [],
  };
}

/** A violation worth sending: the backend identifies one by its code. */
const filledViolations = (rows: CreateInspectionFormValues["violations"]) =>
  rows
    .filter((row) => row.code.trim())
    .map(
      (row, index): InspectionViolationCreate => ({
        code: row.code.trim(),
        description: textOrNull(row.description),
        unit: textOrNull(row.unit),
        out_of_service: row.out_of_service,
        ...(row.fine_amount.trim() && { fine_amount: row.fine_amount.trim() }),
        sort_order: index,
      }),
    );

/**
 * Map validated form values to the backend create/update payload.
 *
 * `first_driver_uuid`, `truck_uuid`, `inspection_date`, `location`, `city`,
 * `state` and `inspection_level` pass straight through (no `ref`/`*OrNull`
 * wrapping) — `createInspectionFormSchema` already guarantees each is a real,
 * non-empty value by the time `handleSubmit`'s success path calls this, so
 * re-nulling an already-valid value here would just fight the schema.
 */
export function toPayload(v: CreateInspectionFormValues): InspectionCreate {
  const fee = feeValue(v.fee_value);
  const violations = filledViolations(v.violations);

  return {
    first_driver_uuid: v.first_driver_uuid,
    second_driver_uuid: ref(v.second_driver_uuid),
    truck_uuid: v.truck_uuid,
    trailer_uuid: ref(v.trailer_uuid),
    load_uuid: ref(v.load_uuid),
    type: v.type,
    frequency: v.frequency ?? null,
    // Guaranteed non-null by the schema's `superRefine` — there is no "empty"
    // `InspectionLevel` member to type this as, so it stays nullable in the
    // form's own shape.
    inspection_level: v.inspection_level as InspectionLevel,
    data_q: v.data_q ?? null,
    inspection_date: v.inspection_date,
    due_date: dateOrNull(v.due_date),
    expires: dateOrNull(v.expires),
    court_date: dateOrNull(v.court_date),
    court_time: textOrNull(v.court_time),
    location: v.location,
    city: v.city,
    state: v.state,
    note: textOrNull(v.note),
    violation_found: v.violation_found,
    fee_is_percent: v.fee_is_percent,
    // Omitted unless it is a real number: `Number("abc")` is `NaN`, which
    // `JSON.stringify` writes as `null` — a value the decimal field rejects.
    ...(fee != null ? { fee_value: fee } : {}),
    // Replaces what is stored, so an empty list is never sent — that is how
    // the edit dialog, which doesn't render this grid, leaves it alone.
    ...(violations.length > 0 && { violations }),
  };
}
