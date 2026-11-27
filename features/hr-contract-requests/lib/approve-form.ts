import { z } from "zod";

import type {
  ContractRequestApprove,
  ContractRequestDecline,
  ContractRequestRead,
  DriverTerms,
  DriverTermsContractType,
  DriverTermsRateType,
  OwnerTerms,
  OwnerTermsDriverPayBase,
} from "@/shared/api/generated/models";

import { readDriverProposal, readOwnerProposal } from "./proposed-terms";

/** The Select value for "leave as on the current contract" (Radix forbids `""`). */
export const KEEP_CURRENT = "__keep__";

const DECISION_NOTE_MAX = 2000;

const isDecimal = (value: string) =>
  value === "" || (Number.isFinite(Number(value)) && Number(value) >= 0);
const isPercent = (value: string) => value === "" || (isDecimal(value) && Number(value) <= 100);

/**
 * One form for every kind; `kind` / `contract_kind` ride along (never shown)
 * so the schema checks only the fields that kind uses. Terms fields are text:
 * `""` (or `KEEP_CURRENT` in a select) means "keep the current contract's value".
 */
export const approveContractRequestSchema = z
  .object({
    kind: z.enum(["extension", "termination", "new_terms"]),
    contract_kind: z.enum(["driver", "owner"]),
    decision_note: z.string().trim().max(DECISION_NOTE_MAX, "At most 2000 characters"),
    new_end_date: z.string(),
    last_day: z.string(),
    reason_uuid: z.string(),
    template_uuid: z.string(),
    contract_number: z.string().trim().max(100, "At most 100 characters"),
    // Driver terms
    contract_type: z.string(),
    rate_type: z.string(),
    cpm_loaded: z.string().trim().refine(isDecimal, "Enter dollars per mile, e.g. 0.65"),
    cpm_deadhead: z.string().trim().refine(isDecimal, "Enter dollars per mile, e.g. 0.50"),
    rate_percent: z.string().trim().refine(isPercent, "Enter a percent between 0 and 100"),
    // Both kinds
    contract_end_date: z.string(),
    // Owner terms
    share_percentage: z.string().trim().refine(isPercent, "Enter a percent between 0 and 100"),
    driver_pay_base: z.string(),
  })
  .superRefine((values, ctx) => {
    if (values.kind === "extension" && !values.new_end_date) {
      ctx.addIssue({ code: "custom", path: ["new_end_date"], message: "Pick the new end date" });
    }
    if (values.kind === "termination") {
      if (!values.last_day) {
        ctx.addIssue({ code: "custom", path: ["last_day"], message: "Pick the last day" });
      }
      if (values.contract_kind === "driver" && !values.reason_uuid) {
        ctx.addIssue({
          code: "custom",
          path: ["reason_uuid"],
          message: "Pick the offboarding reason",
        });
      }
    }
  });

export type ApproveContractRequestFormValues = z.infer<typeof approveContractRequestSchema>;

/** The form opened on a request: what was asked, ready to accept or change. */
export function approveFormDefaults(
  request: ContractRequestRead,
): ApproveContractRequestFormValues {
  const driver =
    request.contract_kind === "driver" ? readDriverProposal(request.proposed_terms) : {};
  const owner = request.contract_kind === "owner" ? readOwnerProposal(request.proposed_terms) : {};
  const rates = driver.cpm_rates ?? {};
  return {
    kind: request.kind,
    contract_kind: request.contract_kind,
    decision_note: "",
    new_end_date: request.requested_end_date ?? "",
    last_day: request.last_day ?? "",
    reason_uuid: "",
    template_uuid: "",
    contract_number: "",
    contract_type: driver.contract_type ?? KEEP_CURRENT,
    rate_type: driver.rate_type ?? KEEP_CURRENT,
    cpm_loaded: rates.loaded !== undefined ? String(rates.loaded) : "",
    cpm_deadhead: rates.deadhead !== undefined ? String(rates.deadhead) : "",
    // Under CPM `rate_value` is cents, not a percent: it is not this field's.
    rate_percent:
      driver.rate_type !== "cpm" && driver.rate_value != null ? String(driver.rate_value) : "",
    contract_end_date:
      (request.contract_kind === "owner" ? owner.contract_end_date : driver.contract_end_date) ??
      "",
    share_percentage: owner.share_percentage != null ? String(owner.share_percentage) : "",
    driver_pay_base: owner.driver_pay_base ?? KEEP_CURRENT,
  };
}

const keep = (value: string) => value === "" || value === KEEP_CURRENT;

/**
 * Overwrites only the fields the reviewer changed on top of the proposal; a
 * field cleared to "keep current" drops its key. Unchanged → `null`: the
 * request is approved as proposed, with no `driver_terms` at all.
 */
function driverTermsOverride(
  values: ApproveContractRequestFormValues,
  defaults: ApproveContractRequestFormValues,
  proposal: DriverTerms,
): DriverTerms | null {
  const terms: DriverTerms = { ...proposal };
  let changed = false;

  if (values.contract_type !== defaults.contract_type) {
    changed = true;
    if (keep(values.contract_type)) delete terms.contract_type;
    else terms.contract_type = values.contract_type as DriverTermsContractType;
  }
  // A typed rate counts only under the pay method it belongs to: a percent is
  // sent only under Percentage (under CPM, or "keep current" on a CPM
  // contract, `rate_value` would be read as CENTS); the $/mile legs never
  // under Percentage. A value hidden by a switched method is dropped.
  const isPercentage = values.rate_type === "percentage";
  if (values.rate_type !== defaults.rate_type) {
    changed = true;
    if (keep(values.rate_type)) delete terms.rate_type;
    else terms.rate_type = values.rate_type as DriverTermsRateType;
    if (isPercentage) delete terms.cpm_rates;
    // A proposed percent does not carry over to CPM.
    if (values.rate_type === "cpm" && defaults.rate_percent !== "") delete terms.rate_value;
  }
  if (
    !isPercentage &&
    (values.cpm_loaded !== defaults.cpm_loaded || values.cpm_deadhead !== defaults.cpm_deadhead)
  ) {
    changed = true;
    const rates: Record<string, number> = { ...(proposal.cpm_rates ?? {}) };
    if (values.cpm_loaded === "") delete rates.loaded;
    else rates.loaded = Number(values.cpm_loaded);
    if (values.cpm_deadhead === "") delete rates.deadhead;
    else rates.deadhead = Number(values.cpm_deadhead);
    if (Object.keys(rates).length > 0) terms.cpm_rates = rates;
    else delete terms.cpm_rates;
  }
  if (isPercentage && values.rate_percent !== defaults.rate_percent) {
    changed = true;
    if (values.rate_percent === "") delete terms.rate_value;
    else terms.rate_value = values.rate_percent;
  }
  if (values.contract_end_date !== defaults.contract_end_date) {
    changed = true;
    if (values.contract_end_date === "") delete terms.contract_end_date;
    else terms.contract_end_date = values.contract_end_date;
  }
  return changed ? terms : null;
}

function ownerTermsOverride(
  values: ApproveContractRequestFormValues,
  defaults: ApproveContractRequestFormValues,
  proposal: OwnerTerms,
): OwnerTerms | null {
  const terms: OwnerTerms = { ...proposal };
  let changed = false;

  if (values.share_percentage !== defaults.share_percentage) {
    changed = true;
    if (values.share_percentage === "") delete terms.share_percentage;
    else terms.share_percentage = values.share_percentage;
  }
  if (values.driver_pay_base !== defaults.driver_pay_base) {
    changed = true;
    if (keep(values.driver_pay_base)) delete terms.driver_pay_base;
    else terms.driver_pay_base = values.driver_pay_base as OwnerTermsDriverPayBase;
  }
  if (values.contract_end_date !== defaults.contract_end_date) {
    changed = true;
    if (values.contract_end_date === "") delete terms.contract_end_date;
    else terms.contract_end_date = values.contract_end_date;
  }
  return changed ? terms : null;
}

/** `POST …/approve` body from the form: only what this request's kind takes. */
export function toApprovePayload(
  values: ApproveContractRequestFormValues,
  request: ContractRequestRead,
): ContractRequestApprove {
  const payload: ContractRequestApprove = {};
  const note = values.decision_note.trim();
  if (note) payload.decision_note = note;

  if (request.kind === "extension") {
    if (values.new_end_date) payload.new_end_date = values.new_end_date;
  } else if (request.kind === "termination") {
    if (values.last_day) payload.last_day = values.last_day;
    if (request.contract_kind === "driver") {
      payload.reason_uuid = values.reason_uuid;
      if (values.template_uuid) payload.template_uuid = values.template_uuid;
    }
  } else if (request.kind === "new_terms") {
    const number = values.contract_number.trim();
    if (number) payload.contract_number = number;
    const defaults = approveFormDefaults(request);
    if (request.contract_kind === "driver") {
      const terms = driverTermsOverride(
        values,
        defaults,
        readDriverProposal(request.proposed_terms),
      );
      if (terms) payload.driver_terms = terms;
    } else {
      const terms = ownerTermsOverride(values, defaults, readOwnerProposal(request.proposed_terms));
      if (terms) payload.owner_terms = terms;
    }
  }
  return payload;
}

/** Decline: the note is required — the driver or owner reads it. */
export const declineContractRequestSchema = z.object({
  decision_note: z
    .string()
    .trim()
    .min(1, "Say why — the request's author sees this note")
    .max(DECISION_NOTE_MAX, "At most 2000 characters"),
});

export type DeclineContractRequestFormValues = z.infer<typeof declineContractRequestSchema>;

export const toDeclinePayload = (
  values: DeclineContractRequestFormValues,
): ContractRequestDecline => ({ decision_note: values.decision_note.trim() });
