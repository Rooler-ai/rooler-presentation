import type { ComplianceSettingsFormValues } from "@/shared/schemas";

/**
 * A 422 from `PUT /compliance/settings` → messages on the form's fields. The
 * endpoint's 422 is FastAPI's body validation: `detail: [{loc: ["body",
 * "insurance_minimum"], msg}]` (`random_rates` items as `["body",
 * "random_rates", 0, "year"]`). An app `ValidationError` keeps the axios
 * error as `originalError`; a `{field: [messages]}` record is read too.
 */

export type ComplianceSettingsFieldError = {
  /** A form path (`insurance_minimum`, `random_rates.0.year`) or `null` (no field on the form). */
  path: string | null;
  message: string;
};

const FORM_FIELDS = new Set<keyof ComplianceSettingsFormValues>([
  "enforce_dispatch_blocks",
  "operation_type",
  "insurance_minimum",
  "random_rates",
]);
const RATE_FIELDS = new Set(["year", "drug", "alcohol"]);

/** A pydantic `loc` (or a dotted / bracketed field) → the form's dotted path, or `null`. */
export const toSettingsFormPath = (loc: readonly (string | number)[] | string): string | null => {
  const parts = (
    typeof loc === "string" ? loc.replace(/\[(\d+)\]/g, ".$1").split(".") : loc.map(String)
  ).filter((part) => part !== "");
  const rest = parts[0] === "body" ? parts.slice(1) : parts;
  const [field, index, sub] = rest;
  if (!field || !FORM_FIELDS.has(field as keyof ComplianceSettingsFormValues)) return null;
  if (field !== "random_rates" || index === undefined) return field;
  if (!/^\d+$/.test(index)) return field;
  return sub && RATE_FIELDS.has(sub)
    ? `random_rates.${index}.${sub}`
    : `random_rates.${index}.year`;
};

type ResponseLike = { status?: number; data?: unknown };

const responseOf = (error: unknown): ResponseLike | undefined => {
  if (typeof error !== "object" || error === null) return undefined;
  const direct = (error as { response?: ResponseLike }).response;
  if (direct && typeof direct === "object") return direct;
  const original = (error as { originalError?: unknown }).originalError;
  return original && original !== error ? responseOf(original) : undefined;
};

const cleanMessage = (raw: string) => raw.replace(/^Value error,\s*/i, "").trim();

/** The 422's field messages (empty when the error isn't a 422 or names no field). */
export const readSettingsFieldErrors = (error: unknown): ComplianceSettingsFieldError[] => {
  const out: ComplianceSettingsFieldError[] = [];

  const record = (error as { errors?: unknown } | null)?.errors;
  if (record && typeof record === "object" && !Array.isArray(record)) {
    for (const [field, messages] of Object.entries(record as Record<string, unknown>)) {
      const first = Array.isArray(messages) ? messages.find((m) => typeof m === "string") : null;
      if (typeof first === "string" && first.trim()) {
        out.push({ path: toSettingsFormPath(field), message: cleanMessage(first) });
      }
    }
    if (out.length > 0) return out;
  }

  const response = responseOf(error);
  if (response?.status !== 422) return out;
  const detail = (response.data as { detail?: unknown } | undefined)?.detail;
  if (!Array.isArray(detail)) return out;
  for (const item of detail) {
    if (typeof item !== "object" || item === null) continue;
    const { loc, msg } = item as { loc?: unknown; msg?: unknown };
    if (typeof msg !== "string" || !msg.trim()) continue;
    const path = Array.isArray(loc)
      ? toSettingsFormPath(loc.filter((p): p is string | number => typeof p !== "object"))
      : null;
    out.push({ path, message: cleanMessage(msg) });
  }
  return out;
};
