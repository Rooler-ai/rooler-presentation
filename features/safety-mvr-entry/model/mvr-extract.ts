import { formatLongDate } from "@/entities/safety/lib/dates";
import type {
  MvrConvictionDraft,
  MvrExtractRead,
  MvrShown,
  MvrSkippedLine,
} from "@/shared/api/generated/models";
import {
  MVR_CONVICTIONS_MAX,
  type MvrConvictionRowValues,
  type MvrEntryFormValues,
} from "@/shared/schemas/mvr-entry.schema";
import { capitalize } from "@/shared/lib/format";

/*
 * "Read the MVR" (company sites + Safety 14 follow-ups, "Item 5"):
 * `POST /safety/citations/from-mvr/extract` → the Enter MVR form. Pure, so the
 * merge rule is unit-tested.
 *
 * What is filled: the MVR's date and state, the license kind it shows, the
 * stored file and the conviction lines. What is never filled: whether the
 * license is valid (`cdl_valid`) and the four checks (counsel Q8) — `shown`
 * only lists what the MVR says next to them. `led_to_license_action` stays
 * "not shown" for the person to answer.
 */

const text = (value: string | null | undefined): string => (value ?? "").trim();

/** One read line → a form row. A missing violation date stays empty: the row asks for it. */
export const mvrDraftToRow = (draft: MvrConvictionDraft): MvrConvictionRowValues => ({
  offense_on: text(draft.offense_on),
  conviction_on: text(draft.conviction_on),
  state: /^[A-Za-z]{2}$/.test(text(draft.state)) ? text(draft.state).toUpperCase() : "",
  citation_number: text(draft.citation_number),
  offense_text: text(draft.offense_text),
  speed_over_mph:
    typeof draft.speed_over_mph === "number" &&
    Number.isInteger(draft.speed_over_mph) &&
    draft.speed_over_mph >= 0 &&
    draft.speed_over_mph <= 150
      ? String(draft.speed_over_mph)
      : "",
  // Not marked on the MVR → in a CMV, the backend's own default.
  in_cmv: draft.in_cmv ?? true,
  // Always the person's answer, never the read's.
  led_to_license_action: "unknown",
  hazmat_placarded: draft.hazmat_placarded === true,
  from_read: true,
});

const isBlankRow = (row: MvrConvictionRowValues): boolean =>
  !row.offense_on &&
  !row.conviction_on &&
  !row.state.trim() &&
  !row.citation_number.trim() &&
  !row.offense_text.trim() &&
  !row.speed_over_mph.trim();

/**
 * The rows after a read: the lines the person typed stay on top, the rows an
 * earlier read added (and blank ones) give way to the new read's, and the
 * list stops at the API's 50.
 */
export const mergeReadConvictions = (
  current: readonly MvrConvictionRowValues[],
  read: readonly MvrConvictionDraft[],
): MvrConvictionRowValues[] =>
  [
    ...current.filter((row) => !row.from_read && !isBlankRow(row)),
    ...read.map(mvrDraftToRow),
  ].slice(0, MVR_CONVICTIONS_MAX);

export type MvrExtractPatch = Partial<
  Pick<
    MvrEntryFormValues,
    "report_on" | "report_state" | "license_kind" | "report_file_uuid" | "convictions"
  >
>;

/**
 * The read → the form fields to set. What the MVR shows replaces the field
 * (the person asked for the read); what it doesn't show keeps its value.
 * Never touches `license_status` or `mvr_checks`.
 */
export function mvrExtractToFormPatch(
  read: Pick<
    MvrExtractRead,
    "report_on" | "report_state" | "license_kind" | "report_file_uuid" | "convictions"
  >,
  current: Pick<MvrEntryFormValues, "convictions">,
): MvrExtractPatch {
  const patch: MvrExtractPatch = {};
  if (text(read.report_on)) patch.report_on = text(read.report_on);
  const state = text(read.report_state).toUpperCase();
  if (/^[A-Z]{2}$/.test(state)) patch.report_state = state;
  if (read.license_kind === "cdl" || read.license_kind === "regular") {
    patch.license_kind = read.license_kind;
  }
  if (read.report_file_uuid) patch.report_file_uuid = read.report_file_uuid;
  patch.convictions = mergeReadConvictions(current.convictions, read.convictions ?? []);
  return patch;
}

export interface MvrShownView {
  /** "License class: A", in the MVR's words. */
  facts: { label: string; value: string }[];
  /** "Suspension · Jan 2, 2026 – Mar 1, 2026 · Failure to appear" */
  withdrawals: string[];
}

const SHOWN_FACTS: ReadonlyArray<{
  key: Exclude<keyof MvrShown, "withdrawals">;
  label: string;
  date?: boolean;
}> = [
  { key: "license_class", label: "License class" },
  { key: "endorsements", label: "Endorsements" },
  { key: "license_status", label: "License status" },
  { key: "license_expires_on", label: "License expires", date: true },
  { key: "medical_status", label: "Medical certification" },
  { key: "medical_expires_on", label: "Medical card expires", date: true },
];

const longDate = (value: string): string => formatLongDate(value) || value;

/** `shown` → the lines next to the MVR checks; a date is "Mar 1, 2026". */
export function mvrShownView(shown: MvrShown | null | undefined): MvrShownView {
  const facts = SHOWN_FACTS.flatMap(({ key, label, date }) => {
    const raw = text(shown?.[key]);
    if (!raw) return [];
    return [{ label, value: date ? longDate(raw) : raw }];
  });
  const withdrawals = (shown?.withdrawals ?? []).map((w) => {
    const start = text(w.start_on);
    const end = text(w.end_on);
    const span =
      start || end
        ? `${start ? longDate(start) : "?"} – ${end ? longDate(end) : "no end date"}`
        : "";
    return [capitalize(text(w.kind)) || "Withdrawal", span, text(w.reason)]
      .filter(Boolean)
      .join(" · ");
  });
  return { facts, withdrawals };
}

/** "Rooler skipped 3 lines that aren't convictions…", or null for none. */
export const mvrSkippedText = (skipped: number | null | undefined): string | null => {
  const n = typeof skipped === "number" && skipped > 0 ? Math.floor(skipped) : 0;
  if (n === 0) return null;
  return `${n} ${n === 1 ? "line isn't a conviction" : "lines aren't convictions"} (accidents, suspensions, pending tickets) and ${n === 1 ? "was" : "were"} left out.`;
};

export interface MvrSkippedView {
  /** The count sentence. */
  heading: string;
  /** The line as the MVR prints it, and "Mar 1, 2026 · An accident" under it (no date when there's none). */
  lines: { text: string; detail: string }[];
}

/** The lines the read left out, each with its reason; null for none. */
export function mvrSkippedView(
  skipped: number | null | undefined,
  lines: readonly MvrSkippedLine[] | null | undefined,
): MvrSkippedView | null {
  const list = lines ?? [];
  const heading = mvrSkippedText(Math.max(skipped ?? 0, list.length));
  if (!heading) return null;
  return {
    heading,
    lines: list.map((line) => ({
      text: line.text,
      detail: [line.offense_on ? longDate(line.offense_on) : "", line.reason]
        .filter(Boolean)
        .join(" · "),
    })),
  };
}
