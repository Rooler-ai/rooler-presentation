import type {
  CompanyHiringSettings,
  CompanyHiringSettingsSave,
} from "@/shared/api/generated/models";
import { parseHoursList, type AiCallSettingsFormValues } from "@/shared/schemas";

type Values = AiCallSettingsFormValues;

/**
 * Fallbacks for a setting the response leaves out (every `ai_call_*` key is
 * optional on `CompanyHiringSettings`) — the backend's defaults. Never sent
 * unless the user changes them.
 */
const FALLBACK = {
  ai_call_max_attempts: 3,
  ai_call_retry_gaps_hours: [4, 22],
  ai_call_not_interested: "flag",
  ai_call_good_fit_moves_stage: false,
  ai_call_voicemail: "last_try",
  ai_call_min_gap_hours: 24,
} as const;

/** The plain fields the card compares one by one (gaps and triggers have their own diff). */
const SCALAR_FIELDS = [
  "ai_call_max_attempts",
  "ai_call_not_interested",
  "ai_call_good_fit_moves_stage",
  "ai_call_voicemail",
  "ai_call_min_gap_hours",
] as const satisfies readonly (keyof Values)[];

export const formatHoursList = (hours: readonly number[]): string => hours.join(", ");

/** `GET /hr/hiring/settings/company` → the AI calls card's form values. */
export const aiCallSettingsToForm = (read: CompanyHiringSettings): Values => ({
  ai_call_max_attempts: read.ai_call_max_attempts ?? FALLBACK.ai_call_max_attempts,
  ai_call_retry_gaps_hours: formatHoursList(
    read.ai_call_retry_gaps_hours ?? FALLBACK.ai_call_retry_gaps_hours,
  ),
  ai_call_not_interested: read.ai_call_not_interested ?? FALLBACK.ai_call_not_interested,
  ai_call_good_fit_moves_stage:
    read.ai_call_good_fit_moves_stage ?? FALLBACK.ai_call_good_fit_moves_stage,
  ai_call_voicemail: read.ai_call_voicemail ?? FALLBACK.ai_call_voicemail,
  ai_call_triggers: { ...read.ai_call_triggers },
  ai_call_min_gap_hours: read.ai_call_min_gap_hours ?? FALLBACK.ai_call_min_gap_hours,
});

const sameList = (a: readonly number[] | null, b: readonly number[] | null) =>
  a !== null && b !== null && a.length === b.length && a.every((value, i) => value === b[i]);

/**
 * The `PUT` body: only the settings that changed (a field left out keeps its
 * value); the retry gaps compared as numbers ("4,22" = "4, 22"); of
 * `ai_call_triggers` only the items that changed. `{}` = nothing to save.
 */
export const aiCallSettingsChanges = (
  loaded: Values,
  values: Values,
): CompanyHiringSettingsSave => {
  const body: CompanyHiringSettingsSave = {};
  for (const field of SCALAR_FIELDS) {
    if (values[field] !== loaded[field]) Object.assign(body, { [field]: values[field] });
  }
  const gaps = parseHoursList(values.ai_call_retry_gaps_hours);
  if (gaps && !sameList(gaps, parseHoursList(loaded.ai_call_retry_gaps_hours))) {
    body.ai_call_retry_gaps_hours = gaps;
  }
  const triggers = Object.fromEntries(
    Object.entries(values.ai_call_triggers).filter(
      ([item, hours]) => item in loaded.ai_call_triggers && loaded.ai_call_triggers[item] !== hours,
    ),
  );
  if (Object.keys(triggers).length > 0) body.ai_call_triggers = triggers;
  return body;
};

const FORM_FIELDS = [...SCALAR_FIELDS, "ai_call_retry_gaps_hours"] as const;

/** A form path a 422 `errors[].field` may land on. */
export type AiCallSettingsFormPath = (typeof FORM_FIELDS)[number] | `ai_call_triggers.${string}`;

/**
 * A backend field → the card's path: a plain field as-is, any
 * `ai_call_retry_gaps_hours[n]` / `.n` on the one gaps box,
 * `ai_call_triggers.<item>` on that item's row. Anything else → `null`.
 */
export const aiCallSettingsFormPath = (
  field: unknown,
  values: Pick<Values, "ai_call_triggers">,
): AiCallSettingsFormPath | null => {
  if (typeof field !== "string") return null;
  const head = field.split(/[.[]/, 1)[0] ?? "";
  if (head === "ai_call_triggers") {
    const item = field.slice(head.length).replace(/^\./, "");
    return item && item in values.ai_call_triggers ? `ai_call_triggers.${item}` : null;
  }
  return (FORM_FIELDS as readonly string[]).includes(head)
    ? (head as (typeof FORM_FIELDS)[number])
    : null;
};

/** One row of the When to call table. */
export interface AiCallTriggerRow {
  item: string;
  label: string;
  /** Turning the row on starts from this many hours when it has no number yet. */
  defaultHours: number;
}

const TRIGGER_LABELS: Record<string, string> = {
  new_lead: "New lead (after written consent)",
  application_unsigned: "Unfinished application",
  consents_unsigned: "Consents not signed",
  cdl_photos_requested: "CDL photos requested",
  clearinghouse_consent: "Clearinghouse consent",
  signature_waiting_driver: "Signature waiting on the driver",
  email_bounced: "Email bouncing",
  position_not_set: "Position not set",
};

const TRIGGER_ORDER = Object.keys(TRIGGER_LABELS);

const humanize = (item: string) => item.charAt(0).toUpperCase() + item.slice(1).replace(/_/g, " ");

/**
 * The trigger rows, from the items the company's settings carry: the known
 * ones in their order, an item this client doesn't know yet last.
 */
export const aiCallTriggerRows = (items: readonly string[]): AiCallTriggerRow[] => {
  const present = new Set(items);
  const known = TRIGGER_ORDER.filter((item) => present.has(item));
  const unknown = items.filter((item) => !(item in TRIGGER_LABELS));
  return [...known, ...unknown].map((item) => ({
    item,
    label: TRIGGER_LABELS[item] ?? humanize(item),
    defaultHours: item === "new_lead" ? 0 : 24,
  }));
};
