import type { PaySettingsRead, PaySettingsUpdate } from "@/shared/api/generated/models";
import type { SafetyPayDecisionSettingsFormValues } from "@/shared/schemas";

import { PAY_DECISION_FINANCIAL_TYPE_SLOTS } from "./financial-type-slots";

type Values = SafetyPayDecisionSettingsFormValues;

/** `financial_types` as `{slot: uuid|null}` from the read — `null` for a slot not yet picked. */
const financialTypesFromRead = (settings: PaySettingsRead): Record<string, string | null> =>
  Object.fromEntries(
    PAY_DECISION_FINANCIAL_TYPE_SLOTS.map(({ slot }) => [
      slot,
      settings.financial_types?.[slot]?.uuid ?? null,
    ]),
  );

/** `minimum_wage_by_state` as sorted `{state, rate}` rows (stable, readable order). */
const wageRowsFromRead = (settings: PaySettingsRead): Values["minimumWageByState"] =>
  Object.entries(settings.minimum_wage_by_state ?? {})
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([state, rate]) => ({ state, rate }));

/** A read → the form. */
export const payDecisionSettingsToFormValues = (settings: PaySettingsRead): Values => ({
  payDecisionDueDays: settings.pay_decision_due_days,
  driverNoticeAutoCloseDays: settings.driver_notice_auto_close_days,
  minimumWageCheck: settings.minimum_wage_check,
  minimumWageFederal: settings.minimum_wage_federal,
  minimumWageByState: wageRowsFromRead(settings),
  unsafeDrivingReviewCount: settings.unsafe_driving_review_count,
  unsafeDrivingReviewWindowDays: settings.unsafe_driving_review_window_days,
  financialTypes: financialTypesFromRead(settings),
});

const sameRecord = (a: Record<string, string | null>, b: Record<string, string | null>) => {
  const aKeys = Object.keys(a);
  const bKeys = Object.keys(b);
  if (aKeys.length !== bKeys.length) return false;
  return aKeys.every((key) => a[key] === b[key]);
};

/** The form's wage rows as `{state: rate}` (the schema refuses a state listed twice). */
const wageRowsToRecord = (rows: Values["minimumWageByState"]): Record<string, string> =>
  Object.fromEntries(rows.map(({ state, rate }) => [state.trim(), rate.trim()]));

/**
 * The PUT body: only the fields that differ from the read. `minimum_wage_by_state`
 * and `financial_types` are dict-valued, so a change to either sends the WHOLE
 * table/map built from the form (not a per-key diff) — the only way to tell the
 * backend a row was removed. `{}` = nothing to save.
 */
export const payDecisionFormValuesToBody = (
  values: Values,
  settings: PaySettingsRead,
): PaySettingsUpdate => {
  const loaded = payDecisionSettingsToFormValues(settings);
  const body: PaySettingsUpdate = {};

  if (values.payDecisionDueDays !== loaded.payDecisionDueDays) {
    body.pay_decision_due_days = values.payDecisionDueDays;
  }
  if (values.driverNoticeAutoCloseDays !== loaded.driverNoticeAutoCloseDays) {
    body.driver_notice_auto_close_days = values.driverNoticeAutoCloseDays;
  }
  if (values.minimumWageCheck !== loaded.minimumWageCheck) {
    body.minimum_wage_check = values.minimumWageCheck;
  }
  if (values.minimumWageFederal !== loaded.minimumWageFederal) {
    body.minimum_wage_federal = values.minimumWageFederal;
  }
  const wageByState = wageRowsToRecord(values.minimumWageByState);
  if (!sameRecord(wageByState, wageRowsToRecord(loaded.minimumWageByState))) {
    body.minimum_wage_by_state = wageByState;
  }
  if (values.unsafeDrivingReviewCount !== loaded.unsafeDrivingReviewCount) {
    body.unsafe_driving_review_count = values.unsafeDrivingReviewCount;
  }
  if (values.unsafeDrivingReviewWindowDays !== loaded.unsafeDrivingReviewWindowDays) {
    body.unsafe_driving_review_window_days = values.unsafeDrivingReviewWindowDays;
  }
  if (!sameRecord(values.financialTypes, loaded.financialTypes)) {
    body.financial_types = values.financialTypes;
  }

  return body;
};

/** Backend field → the form's field (a 422's `loc`). */
const FIELD_FOR_API: Record<string, keyof Values> = {
  pay_decision_due_days: "payDecisionDueDays",
  driver_notice_auto_close_days: "driverNoticeAutoCloseDays",
  minimum_wage_check: "minimumWageCheck",
  minimum_wage_federal: "minimumWageFederal",
  minimum_wage_by_state: "minimumWageByState",
  unsafe_driving_review_count: "unsafeDrivingReviewCount",
  unsafe_driving_review_window_days: "unsafeDrivingReviewWindowDays",
  financial_types: "financialTypes",
};

/**
 * One 422 message: `field` is the form field it lands on (`null` = the form as a
 * whole); `slot` names the financial-type slot (`"clean_bonus:pay"`) when the
 * message is about one of them, so it can sit on that slot's row.
 */
export type PayDecisionSettingsFieldError = {
  field: keyof Values | null;
  slot?: string;
  message: string;
};

const SLOT_KEYS = new Set(PAY_DECISION_FINANCIAL_TYPE_SLOTS.map(({ slot }) => slot));

/** The financial-type slot a 422 names, if any (a `loc` part or a slot key quoted in the sentence). */
const slotNamedIn = (parts: readonly unknown[]): string | undefined => {
  for (const part of parts) {
    if (typeof part !== "string") continue;
    if (SLOT_KEYS.has(part)) return part;
    const quoted = [...SLOT_KEYS].find((slot) => part.includes(slot));
    if (quoted) return quoted;
  }
  return undefined;
};

const withSlot = (
  field: keyof Values | null,
  message: string,
  slot: string | undefined,
): PayDecisionSettingsFieldError =>
  field === "financialTypes" && slot ? { field, slot, message } : { field, message };

type ResponseLike = { status?: number; data?: unknown };

/** The axios response behind an error (raw axios error, or an app error's `originalError`). */
const responseOf = (error: unknown): ResponseLike | undefined => {
  if (typeof error !== "object" || error === null) return undefined;
  const direct = (error as { response?: ResponseLike }).response;
  if (direct && typeof direct === "object") return direct;
  const original = (error as { originalError?: unknown }).originalError;
  return original && original !== error ? responseOf(original) : undefined;
};

/**
 * A failed save's 422 as field messages: FastAPI's `detail: [{loc, msg}]` lands
 * on its field, a string `detail` on the field it names or the form
 * (`field: null`). A row-specific message inside `minimum_wage_by_state` (e.g.
 * "'Illinois' isn't a two-letter state code.") still lands on that field as a
 * whole — the table renders it above itself, not pinned to one row. One
 * about `financial_types` carries the slot it names (`loc` part or quoted key),
 * so it lands on that slot's row; otherwise on the Financial types section.
 * `null` = not a 422.
 */
export const readPayDecisionSettingsFieldErrors = (
  error: unknown,
): PayDecisionSettingsFieldError[] | null => {
  const response = responseOf(error);
  if (response?.status !== 422) return null;
  const detail = (response.data as { detail?: unknown } | undefined)?.detail;

  if (typeof detail === "string" && detail.trim()) {
    const named = Object.keys(FIELD_FOR_API).find((api) => detail.includes(api));
    if (named) return [withSlot(FIELD_FOR_API[named]!, detail, slotNamedIn([detail]))];
    // A message about one financial-type slot that doesn't spell out `financial_types`.
    const slot = slotNamedIn([detail]);
    if (slot) return [{ field: "financialTypes", slot, message: detail }];
    // The state-code message names the state, not the API field: pin it to the table.
    if (/state code/i.test(detail)) return [{ field: "minimumWageByState", message: detail }];
    return [{ field: null, message: detail }];
  }
  if (!Array.isArray(detail)) return [];
  return detail.flatMap((item): PayDecisionSettingsFieldError[] => {
    if (typeof item !== "object" || item === null) return [];
    const { loc, msg } = item as { loc?: unknown; msg?: unknown };
    if (typeof msg !== "string") return [];
    const api = Array.isArray(loc)
      ? loc.find((part): part is string => typeof part === "string" && part in FIELD_FOR_API)
      : undefined;
    const field = api ? FIELD_FOR_API[api]! : null;
    return [withSlot(field, msg, Array.isArray(loc) ? slotNamedIn(loc) : undefined)];
  });
};
