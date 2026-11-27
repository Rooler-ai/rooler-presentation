import type {
  ComplianceActionField,
  ComplianceActionForm,
  ComplianceActionFormValues,
} from "../model/action-form";

/**
 * What `POST …/items/{uuid}/actions/{key}` gets: a JSON object (never an empty
 * body — the backend answers "The body must be JSON."), or a multipart form
 * for an upload, where `confirmations` would travel as a JSON string.
 */
export type ComplianceActionRequest =
  { type: "json"; body: Record<string, unknown> } | { type: "multipart"; body: FormData };

const text = (value: string): string | undefined => {
  const trimmed = value.trim();
  return trimmed === "" ? undefined : trimmed;
};

/** Drops the unset keys so an optional field is left out rather than sent empty. */
const compact = (body: Record<string, unknown>): Record<string, unknown> =>
  Object.fromEntries(Object.entries(body).filter(([, value]) => value !== undefined));

/** One field's value as the backend takes it. */
const fieldValue = (field: ComplianceActionField, values: ComplianceActionFormValues): unknown => {
  switch (field) {
    case "miles": {
      const raw = text(values.miles);
      return raw === undefined ? undefined : Number(raw);
    }
    case "year": {
      const raw = text(values.year);
      return raw === undefined ? undefined : Number(raw);
    }
    case "operations":
      return values.operations;
    case "states":
      return values.states.map((state) => state.trim().toUpperCase()).filter(Boolean);
    case "consent_on_file":
      // Not a body field of its own — it goes in `confirmations` below.
      return undefined;
    default:
      return text(values[field]);
  }
};

/**
 * The body of a form action: the key's own fields (empty optional ones left
 * out), `confirmations: {consent_on_file}` for the limited Clearinghouse
 * query, and for an upload the file in a multipart form.
 */
export const buildComplianceActionRequest = (
  key: string,
  form: ComplianceActionForm,
  values: ComplianceActionFormValues,
  file: File | null,
): ComplianceActionRequest => {
  const fields: Record<string, unknown> = {};
  for (const field of form.fields) fields[field] = fieldValue(field, values);
  if (key === "run_limited_query") {
    fields.confirmations = { consent_on_file: values.consent_on_file };
  }
  const body = compact(fields);

  if (!form.file) return { type: "json", body };

  const data = new FormData();
  if (file) data.append("file", file);
  for (const [name, value] of Object.entries(body)) {
    data.append(
      name,
      typeof value === "object" && value !== null ? JSON.stringify(value) : String(value),
    );
  }
  return { type: "multipart", body: data };
};

/**
 * A confirm action run from the card's checkbox (`accept`,
 * `accept_cdl_for_road_test`): `{confirmations: {[confirm.key]: true}}`.
 */
export const confirmActionRequest = (
  confirmKey: string | null | undefined,
): ComplianceActionRequest => ({
  type: "json",
  body: confirmKey ? { confirmations: { [confirmKey]: true } } : {},
});
