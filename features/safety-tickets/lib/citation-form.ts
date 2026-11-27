import type {
  CitationCreate,
  CitationRead,
  CitationResult,
  CitationUpdate,
  ConvictionCall,
} from "@/shared/api/generated/models";
import {
  CITATION_DISQ_KIND_NONE,
  type CitationDisqKindFormValues,
  type CitationFormValues,
  type CitationResultFormValues,
  type CitationSeriousnessFormValues,
  type ConvictionCallFormValues,
  type LicenseActionAnswerFormValues,
} from "@/shared/schemas";

import { courtZoneForState, effectiveCourtZone, fromCourtAt, toCourtAt } from "./court-time";

/*
 * Form values ↔ API bodies for Safety › Tickets (handoff 14 §1). Pure, so the
 * PATCH diff and the court date-time are unit-tested.
 */

/** Trimmed text, or `null` for blank. */
export const orNull = (value: string): string | null => {
  const trimmed = value.trim();
  return trimmed === "" ? null : trimmed;
};

/** Digits only, for the mph input. */
export const digitsOnly = (raw: string): string => raw.replace(/\D/g, "");

/** Digits and one dot, for the money inputs. */
export const moneyChars = (raw: string): string => {
  const cleaned = raw.replace(/[^\d.]/g, "");
  const dot = cleaned.indexOf(".");
  return dot === -1
    ? cleaned
    : cleaned.slice(0, dot + 1) + cleaned.slice(dot + 1).replace(/\./g, "");
};

const intOrNull = (value: string): number | null => {
  const n = Number.parseInt(value, 10);
  return Number.isFinite(n) && n >= 0 ? n : null;
};

/** The writable fields of a ticket, as the API names them. */
type CitationFields = Omit<CitationCreate, "company_uuid" | "seriousness" | "serious_kind">;

/** Form → every writable field (blank → null). */
export function toCitationFields(values: CitationFormValues): CitationFields {
  // A legal plan / attorney belongs to that "Handled by" only: switching away
  // clears it (hidden fields never go out).
  const zone = effectiveCourtZone(values.court_timezone, values.state);
  const legalPlan = values.handled_by === "legal_plan";
  const attorney = values.handled_by === "attorney";
  return {
    driver_uuid: values.driver_uuid,
    issued_on: values.issued_on,
    citation_number: orNull(values.citation_number),
    state: orNull(values.state)?.toUpperCase() ?? null,
    location: orNull(values.location),
    offense_text: orNull(values.offense_text),
    offense_kind: values.offense_kind || null,
    speed_over_mph: intOrNull(values.speed_over_mph),
    in_cmv: values.in_cmv,
    // Only a personal-vehicle ticket can lead to a license action that counts
    // (383.51); "Not known" is null, which the server flags for review.
    led_to_license_action: values.in_cmv
      ? false
      : values.led_to_license_action === "unknown"
        ? null
        : values.led_to_license_action === "yes",
    hazmat_placarded: values.hazmat_placarded,
    passenger_cmv: values.passenger_cmv,
    oos_order_violated: values.oos_order_violated,
    amount: orNull(values.amount),
    response_due_on: values.response_due_on || null,
    court_name: orNull(values.court_name),
    court_phone: orNull(values.court_phone),
    // The court's wall clock in the court's zone: the one picked, else the
    // state's (the zone the server would fill in itself). A two-zone state
    // nobody picked for stays null — the server asks for it in review_reasons.
    court_at: toCourtAt(values.court_date, values.court_time, zone),
    court_timezone: zone,
    handling: values.handling,
    handled_by: values.handled_by || null,
    legal_plan_vendor_uuid: legalPlan ? values.legal_plan_vendor_uuid || null : null,
    legal_plan_case_number: legalPlan ? orNull(values.legal_plan_case_number) : null,
    attorney_contact_uuid: attorney ? values.attorney_contact_uuid || null : null,
    owner_user_uuid: values.owner_user_uuid || null,
    truck_uuid: values.truck_uuid || null,
    ticket_file_uuid: values.ticket_file_uuid || null,
    notes: orNull(values.notes),
  };
}

/**
 * `POST /citations` without the company (the dialog adds it with
 * `withCompanyUuid`). Blank fields stay off the body, so the server's own
 * defaults (the settings' owner, Rooler's seriousness call) apply.
 */
export function toCitationCreate(values: CitationFormValues): CitationCreate {
  const fields = toCitationFields(values);
  const body: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(fields)) {
    if (value !== null && value !== undefined) body[key] = value;
  }
  return body as unknown as CitationCreate;
}

/** A ticket → the edit form's values. */
export function citationToFormValues(citation: CitationRead): CitationFormValues {
  // The court time is read in the zone the server reads it in: the saved
  // zone, else the state's (a pre-0054 ticket or one from a violation has
  // none yet). A saved zone that is just the state's default shows as "the
  // state's zone", so changing the state on Edit follows the new state.
  const stateZone = courtZoneForState(citation.state);
  const court = fromCourtAt(citation.court_at, citation.court_timezone ?? stateZone);
  const zoneIsStateDefault = !citation.court_timezone || citation.court_timezone === stateZone;
  return {
    driver_uuid: citation.driver?.uuid ?? "",
    issued_on: citation.issued_on ?? "",
    citation_number: citation.citation_number ?? "",
    state: citation.state ?? "",
    location: citation.location ?? "",
    offense_text: citation.offense_text ?? "",
    offense_kind: (citation.offense_kind ?? "") as CitationFormValues["offense_kind"],
    speed_over_mph: citation.speed_over_mph != null ? String(citation.speed_over_mph) : "",
    in_cmv: citation.in_cmv,
    led_to_license_action:
      citation.led_to_license_action == null
        ? "unknown"
        : citation.led_to_license_action
          ? "yes"
          : "no",
    hazmat_placarded: citation.hazmat_placarded ?? false,
    passenger_cmv: citation.passenger_cmv ?? false,
    oos_order_violated: citation.oos_order_violated ?? false,
    amount: citation.amount ?? "",
    response_due_on: citation.response_due_on ?? "",
    court_name: citation.court_name ?? "",
    court_phone: citation.court_phone ?? "",
    court_date: court.date,
    court_time: court.time,
    court_timezone: zoneIsStateDefault ? "" : (citation.court_timezone ?? ""),
    handling: (citation.handling || "undecided") as CitationFormValues["handling"],
    handled_by: (citation.handled_by ?? "") as CitationFormValues["handled_by"],
    legal_plan_vendor_uuid: citation.legal_plan_vendor?.uuid ?? "",
    legal_plan_case_number: citation.legal_plan_case_number ?? "",
    attorney_contact_uuid: citation.attorney?.uuid ?? "",
    owner_user_uuid: citation.owner?.uuid ?? "",
    truck_uuid: citation.truck?.uuid ?? "",
    ticket_file_uuid: citation.ticket_file_uuid ?? "",
    notes: citation.notes ?? "",
  };
}

/** Money strings compare by value: "250" and "250.00" are the same fine. */
const sameValue = (a: unknown, b: unknown): boolean => {
  if (typeof a === "string" && typeof b === "string" && a !== "" && b !== "") {
    const na = Number(a);
    const nb = Number(b);
    if (Number.isFinite(na) && Number.isFinite(nb) && /^[\d.]+$/.test(a) && /^[\d.]+$/.test(b)) {
      return na === nb;
    }
  }
  return a === b;
};

/**
 * `PATCH /citations/{uuid}` — only what changed: fields left out keep their
 * value, and re-sending an unchanged `handling` or charge would make the
 * server re-check (or re-classify) what nobody touched. A cleared field goes
 * as `null`. `{}` = nothing to save.
 */
export function toCitationUpdate(
  values: CitationFormValues,
  initial: CitationFormValues,
  { savedTimezone }: { savedTimezone?: string | null } = {},
): CitationUpdate {
  const next = toCitationFields(values);
  const before = toCitationFields(initial);
  const body: Record<string, unknown> = {};
  for (const key of Object.keys(next) as (keyof CitationFields)[]) {
    if (!sameValue(next[key], before[key])) body[key] = next[key];
  }
  // The server has no zone yet (`court_timezone_needed`) but one resolves now:
  // send it even though the form shows it unchanged, or the check never clears.
  if (savedTimezone === null && next.court_timezone && !("court_timezone" in body)) {
    body.court_timezone = next.court_timezone;
  }
  return body as CitationUpdate;
}

/** `POST /citations/{uuid}/result`; the reduced fields go only with `reduced`. */
export function toCitationResult(values: CitationResultFormValues): CitationResult {
  const reduced = values.outcome === "reduced";
  const body: CitationResult = { outcome: values.outcome as CitationResult["outcome"] };
  if (values.outcome_on) body.outcome_on = values.outcome_on;
  if (reduced) {
    body.reduced_to_text = orNull(values.reduced_to_text);
    if (values.reduced_to_kind) body.reduced_to_kind = values.reduced_to_kind;
  }
  const fine = orNull(values.fine_paid_amount);
  if (fine) body.fine_paid_amount = fine;
  const costs = orNull(values.costs_paid_amount);
  if (costs) body.costs_paid_amount = costs;
  if (values.paid_by) body.paid_by = values.paid_by;
  if (values.proof_file_uuid) body.proof_file_uuid = values.proof_file_uuid;
  return body;
}

/** `POST /citations/{uuid}/conviction-call`; "Rooler's call" sends `null` and no reason. */
export function toConvictionCall(values: ConvictionCallFormValues): ConvictionCall {
  if (values.choice === "rooler") return { counts_as_conviction: null };
  return {
    counts_as_conviction: values.choice === "counts",
    reason: values.reason.trim(),
  };
}

/** The current call → the dialog's starting choice. */
export function convictionCallChoice(
  citation: Pick<CitationRead, "counts_as_conviction" | "conviction_corrected">,
): ConvictionCallFormValues["choice"] {
  if (!citation.conviction_corrected) return "rooler";
  return citation.counts_as_conviction ? "counts" : "does_not_count";
}

/** "Decide: serious violation or not" → `PATCH {seriousness, serious_kind}`. */
export function toSeriousnessUpdate(values: CitationSeriousnessFormValues): CitationUpdate {
  return values.seriousness === "serious"
    ? { seriousness: "serious", serious_kind: values.serious_kind || null }
    : { seriousness: "not_serious", serious_kind: null };
}

/** "Did it lead to a suspension, revocation or cancellation?" → `PATCH {led_to_license_action}`. */
export const toLicenseActionAnswer = (values: LicenseActionAnswerFormValues): CitationUpdate => ({
  led_to_license_action: values.answer === "yes",
});

/** The disqualifying offense → `PATCH {disq_kind}` ("None of these" sends null). */
export const toDisqKindUpdate = (values: CitationDisqKindFormValues): CitationUpdate => ({
  disq_kind:
    values.disq_kind === CITATION_DISQ_KIND_NONE
      ? null
      : (values.disq_kind as NonNullable<CitationUpdate["disq_kind"]>),
});

/** Offense kinds 384.226's traffic-school ban doesn't cover: parking, weight, defect. */
const TRAFFIC_SCHOOL_EXEMPT_KINDS: ReadonlySet<string> = new Set([
  "parking",
  "size_weight",
  "equipment",
]);

/**
 * Whether the server would refuse `handling: "traffic_school"` (384.226): a
 * CDL or CLP holder — and an unknown license counts as one (counsel) — on a
 * ticket that isn't parking, weight or defect. `holder` is the driver's
 * `GET /safety/drivers/{uuid}/license-kind` → `holder`; `undefined` when it
 * couldn't be read, and then the option stays and the server's 422 explains.
 * Mirrors `masking_applies` (backend `services/rules.py`), only to avoid
 * offering a choice the server refuses.
 */
export const trafficSchoolRefused = (
  holder: boolean | null | undefined,
  offenseKind: string | null | undefined,
): boolean =>
  holder !== undefined && holder !== false && !TRAFFIC_SCHOOL_EXEMPT_KINDS.has(offenseKind ?? "");
