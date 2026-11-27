import type {
  LicenseKindRead,
  MvrConviction,
  MvrEntry,
  MvrEntryRead,
  MvrRowResult,
} from "@/shared/api/generated/models";
import {
  MVR_REPORT_STATE_LICENSING,
  type MvrConvictionRowValues,
  type MvrEntryFormValues,
} from "@/shared/schemas/mvr-entry.schema";

/** A blank conviction row (in a CMV by default, as the backend assumes). */
export const emptyMvrConvictionRow = (): MvrConvictionRowValues => ({
  offense_on: "",
  conviction_on: "",
  state: "",
  citation_number: "",
  offense_text: "",
  speed_over_mph: "",
  in_cmv: true,
  led_to_license_action: "unknown",
  hazmat_placarded: false,
  from_read: false,
});

/** The form as it opens: no driver, no file, nothing said about the license, no convictions yet. */
export const mvrEntryFormDefaults = (): MvrEntryFormValues => ({
  company_uuid: "",
  driver_uuid: "",
  report_file_uuid: "",
  report_on: "",
  report_state: "",
  license_kind: "unset",
  license_status: "not_stated",
  mvr_checks: {
    license_valid: false,
    class_and_endorsements: false,
    medical_current: false,
    no_withdrawals: false,
  },
  convictions: [],
});

/**
 * The license-kind select's starting value for a driver: what's recorded,
 * else the backend's `suggested_kind` (from the endorsements — a pre-fill
 * only, never the license class), else "don't record".
 */
export const mvrLicenseKindDefault = (
  read: Pick<LicenseKindRead, "license_kind" | "suggested_kind"> | null | undefined,
): MvrEntryFormValues["license_kind"] => read?.license_kind ?? read?.suggested_kind ?? "unset";

const textOrNull = (value: string): string | null => {
  const trimmed = value.trim();
  return trimmed ? trimmed : null;
};

/** One form row → `MvrConviction`; empty optional fields are `null`. */
export const mvrConvictionRowToBody = (row: MvrConvictionRowValues): MvrConviction => ({
  offense_on: row.offense_on,
  conviction_on: row.conviction_on || null,
  state: textOrNull(row.state)?.toUpperCase() ?? null,
  citation_number: textOrNull(row.citation_number),
  offense_text: row.offense_text.trim(),
  speed_over_mph: row.speed_over_mph.trim() ? Number(row.speed_over_mph.trim()) : null,
  in_cmv: row.in_cmv,
  led_to_license_action:
    row.led_to_license_action === "unknown" ? null : row.led_to_license_action === "yes",
  ...(row.hazmat_placarded ? { hazmat_placarded: true } : {}),
});

/**
 * The form → `POST /safety/citations/from-mvr` body, without `company_uuid`
 * (`withCompanyUuid` adds it under several companies). The license status
 * goes as `cdl_valid` true / false only when the person said it (null = the
 * MVR wasn't read for it: the server neither releases nor re-holds); the four
 * checks go with "valid". The report state goes only when one other than the
 * licensing state's default was picked; the license kind only when chosen.
 */
export const mvrFormValuesToEntry = (values: MvrEntryFormValues): MvrEntry => {
  const status = values.license_status;
  const state = values.report_state === MVR_REPORT_STATE_LICENSING ? "" : values.report_state;
  return {
    driver_uuid: values.driver_uuid,
    report_file_uuid: values.report_file_uuid || null,
    report_on: values.report_on || null,
    ...(state ? { report_state: state.toUpperCase() } : {}),
    ...(values.license_kind !== "unset" ? { license_kind: values.license_kind } : {}),
    cdl_valid: status === "valid" ? true : status === "not_valid" ? false : null,
    ...(status === "valid" ? { mvr_checks: { ...values.mvr_checks } } : {}),
    convictions: values.convictions.map(mvrConvictionRowToBody),
  };
};

/** `/safety/tickets/<uuid>` — one ticket's page (app-relative; render with `ScopedLink`). */
export const ticketHref = (citationUuid: string): string =>
  `/safety/tickets/${encodeURIComponent(citationUuid)}`;

/** The disqualification on Safety › License holds (its Disqualifications tab, opened on the row). */
export const disqualificationHref = (disqualificationUuid: string): string =>
  `/safety/license-holds?tab=disqualifications&disqualification=${encodeURIComponent(disqualificationUuid)}`;

/** One saved conviction, ready to render: what happened to it and where its tickets are. */
export interface MvrRowSummary {
  index: number;
  result: MvrRowResult["result"];
  /** "Matched to ticket" / "New ticket" / "Possible duplicate of" */
  label: string;
  /** The ticket the conviction is on now (the matched one, or the new one). */
  ticketHref: string;
  /** `possible_duplicate`: the existing ticket it may be the same as. */
  duplicateOfHref: string | null;
}

const ROW_LABELS: Record<MvrRowResult["result"], string> = {
  matched: "Matched to ticket",
  created: "New ticket",
  possible_duplicate: "Possible duplicate of",
};

/** One response row → its summary line (§4: a link per ticket). */
export const mvrRowSummary = (row: MvrRowResult): MvrRowSummary => ({
  index: row.index,
  result: row.result,
  label: ROW_LABELS[row.result],
  ticketHref: ticketHref(row.citation_uuid),
  duplicateOfHref:
    row.result === "possible_duplicate" && row.matched_uuid ? ticketHref(row.matched_uuid) : null,
});

/** "TX-123 · Speeding 81/65" — how the summary names the conviction a row came from. */
export const mvrConvictionCaption = (row: MvrConvictionRowValues | undefined): string | null => {
  if (!row) return null;
  const parts = [row.citation_number.trim(), row.offense_text.trim()].filter(Boolean);
  return parts.length > 0 ? parts.join(" · ") : null;
};

/** The whole response, ordered by the row it answers, plus the follow-ups. */
export const mvrResultSummary = (result: MvrEntryRead) => ({
  rows: [...result.rows].sort((a, b) => a.index - b.index).map(mvrRowSummary),
  disqualificationHref: result.likely_disqualification_uuid
    ? disqualificationHref(result.likely_disqualification_uuid)
    : null,
  released: result.released ?? [],
  reheld: result.reheld ?? [],
});

/**
 * Which cached queries an MVR entry makes stale. The tickets, notices and
 * license-hold screens live in other slices (`features/safety-tickets`,
 * `features/safety-license-holds`), which this one can't import, and tickets
 * have no realtime area yet. So the match is loose, by convention: any key
 * under the Safety root (`["safety", scope, …]` — the compliance board's
 * holds move too), or any key with a segment naming tickets, notices,
 * disqualifications or license holds.
 */
const TICKET_KEY_SEGMENT = /citation|ticket|conviction|disqualif|license[-_]?(hold|action)/i;

export const isMvrStaleQueryKey = (queryKey: readonly unknown[]): boolean => {
  if (queryKey[0] === "safety") return true;
  return queryKey.some((part) => typeof part === "string" && TICKET_KEY_SEGMENT.test(part));
};
