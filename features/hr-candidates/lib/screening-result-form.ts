import { z } from "zod";

import type { RecordResultRequest } from "@/shared/api/generated/models";

/**
 * "Record result" (docs/guides/hr/06-screening-checks.md, `POST …/screening/{type}/result`):
 * the result fields each check type takes, the form's Zod schema, and the
 * request the backend parses (`app/hr/hiring/schemas/screening.py`). The
 * per-type shapes are untyped in the spec (`RecordResultRequestResult`), so
 * they live here, next to their test.
 */

/** A field of a repeated row — a violation, a crash, a finding. */
export interface ResultRowField {
  key: string;
  label: string;
  kind: "date" | "text" | "checkbox" | "number";
  required?: boolean;
}

/** A list of rows in `result` (`violations[]`, `crashes[]`…). */
export interface ResultList {
  key: string;
  /** "Violations" — the list's heading. */
  label: string;
  /** "Add violation". */
  addLabel: string;
  fields: ResultRowField[];
}

export type ResultRow = Record<string, string | boolean>;

/** The single fields a check type shows above its lists. */
export type ResultScalar = "report_date" | "states" | "license_status" | "clearinghouse";

export interface ResultFormSpec {
  scalars: ResultScalar[];
  lists: ResultList[];
}

const CLEARINGHOUSE: ResultFormSpec = { scalars: ["clearinghouse"], lists: [] };

const SPECS: Record<string, ResultFormSpec> = {
  mvr: {
    scalars: ["report_date", "states", "license_status"],
    lists: [
      {
        key: "violations",
        label: "Violations",
        addLabel: "Add violation",
        fields: [
          { key: "date", label: "Date", kind: "date" },
          { key: "description", label: "Description", kind: "text", required: true },
          { key: "disqualifying", label: "Disqualifying", kind: "checkbox" },
        ],
      },
      {
        key: "accidents",
        label: "Accidents",
        addLabel: "Add accident",
        fields: [
          { key: "date", label: "Date", kind: "date", required: true },
          { key: "description", label: "Description", kind: "text" },
          { key: "at_fault", label: "At fault", kind: "checkbox" },
        ],
      },
    ],
  },
  psp: {
    scalars: ["report_date"],
    lists: [
      {
        key: "crashes",
        label: "Crashes",
        addLabel: "Add crash",
        fields: [
          { key: "date", label: "Date", kind: "date", required: true },
          { key: "description", label: "Description", kind: "text" },
        ],
      },
      {
        key: "inspections",
        label: "Inspections",
        addLabel: "Add inspection",
        fields: [
          { key: "date", label: "Date", kind: "date", required: true },
          { key: "violations", label: "Violations", kind: "number" },
          { key: "oos", label: "Out of service", kind: "checkbox" },
        ],
      },
    ],
  },
  background: {
    scalars: ["report_date"],
    lists: [
      {
        key: "findings",
        label: "Findings",
        addLabel: "Add finding",
        fields: [
          { key: "date", label: "Date", kind: "date" },
          { key: "description", label: "Description", kind: "text", required: true },
          { key: "disposition", label: "Disposition", kind: "text" },
        ],
      },
    ],
  },
  cdlis: { scalars: ["report_date", "states"], lists: [] },
  clearinghouse_full: CLEARINGHOUSE,
  clearinghouse_limited: CLEARINGHOUSE,
};

export const resultFormSpec = (checkType: string): ResultFormSpec =>
  SPECS[checkType] ?? { scalars: ["report_date"], lists: [] };

export const LICENSE_STATUS_OPTIONS = [
  { value: "valid", label: "Valid" },
  { value: "suspended", label: "Suspended" },
  { value: "revoked", label: "Revoked" },
  { value: "cancelled", label: "Cancelled" },
  { value: "disqualified", label: "Disqualified" },
  { value: "expired", label: "Expired" },
  { value: "none", label: "No license" },
] as const;

export const CLEARINGHOUSE_RESULT_OPTIONS = [
  { value: "no_violations", label: "No violations" },
  { value: "violations_found", label: "Violations found" },
  { value: "declined", label: "Driver declined consent" },
  { value: "refused", label: "Refused" },
] as const;

/**
 * The Record result form. Dates are ISO `yyyy-mm-dd`, "" while unset; the
 * fields a check type doesn't take are ignored. `rows` holds each list's
 * entries by its key (`violations`, `crashes`…).
 */
const formShape = z.object({
  report_date: z.string(),
  /** "TX, OK" — 2-letter codes, comma or space separated. */
  states: z.string(),
  license_status: z.string(),
  clearinghouse_result: z.string(),
  /** Sent as midnight UTC (the query record carries the date only). */
  queried_at: z.string(),
  rows: z.record(z.string(), z.array(z.record(z.string(), z.union([z.string(), z.boolean()])))),
  /** "The report is about someone else" — `identity.matches: false`. */
  someone_else: z.boolean(),
  name_on_report: z.string().max(255, "Use at most 255 characters"),
  dob_on_report: z.string(),
  license_last4_on_report: z.string().max(4, "Enter the last 4 characters"),
  note: z.string().max(2000, "Use at most 2000 characters"),
  attest_consent: z.boolean(),
});

export type ResultFormValues = z.infer<typeof formShape>;

export const RESULT_FORM_DEFAULTS: ResultFormValues = {
  report_date: "",
  states: "",
  license_status: "valid",
  clearinghouse_result: "",
  queried_at: "",
  rows: {},
  someone_else: false,
  name_on_report: "",
  dob_on_report: "",
  license_last4_on_report: "",
  note: "",
  attest_consent: false,
};

export const emptyRow = (list: ResultList): ResultRow =>
  Object.fromEntries(
    list.fields.map((field) => [field.key, field.kind === "checkbox" ? false : ""]),
  );

const parseStates = (raw: string) =>
  raw
    .split(/[\s,]+/)
    .map((state) => state.trim().toUpperCase())
    .filter(Boolean);

const hasText = (value: string | boolean | undefined) =>
  typeof value === "string" && !!value.trim();

/** A row left fully empty is dropped, so an untouched "Add violation" does not block the save. */
const filledRows = (list: ResultList, rows: ResultRow[] | undefined) =>
  (rows ?? []).filter((row) =>
    list.fields.some((field) =>
      field.kind === "checkbox" ? row[field.key] === true : hasText(row[field.key]),
    ),
  );

/**
 * The schema for `checkType`'s form — the backend's required fields, PSP's
 * consent attestation, no date after `today` (a parameter so the rule is
 * testable). A list's problem is reported on the list (`rows.<key>`).
 */
export const screeningResultFormSchema = (checkType: string, today: string) => {
  const spec = resultFormSpec(checkType);
  return formShape.superRefine((values, ctx) => {
    const issue = (path: (string | number)[], message: string) =>
      ctx.addIssue({ code: "custom", path, message });
    const notFuture = (key: "report_date" | "queried_at" | "dob_on_report", what: string) => {
      if (values[key] > today) issue([key], `The ${what} can't be in the future`);
    };

    for (const scalar of spec.scalars) {
      switch (scalar) {
        case "report_date":
          if (!values.report_date) issue(["report_date"], "Enter the report date");
          notFuture("report_date", "report date");
          break;
        case "states":
          if (parseStates(values.states).some((state) => !/^[A-Z]{2}$/.test(state))) {
            issue(["states"], "Use 2-letter state codes, like TX, OK");
          }
          break;
        case "license_status":
          break;
        case "clearinghouse":
          if (!values.clearinghouse_result) issue(["clearinghouse_result"], "Choose the result");
          if (!values.queried_at) issue(["queried_at"], "Enter the query date");
          notFuture("queried_at", "query date");
          break;
      }
    }

    for (const list of spec.lists) {
      for (const row of filledRows(list, values.rows[list.key])) {
        const missing = list.fields.find((field) => field.required && !hasText(row[field.key]));
        if (missing) {
          issue(["rows", list.key], `Enter the ${missing.label.toLowerCase()} of each entry`);
          break;
        }
      }
    }

    notFuture("dob_on_report", "date of birth");
    if (checkType === "psp" && !values.attest_consent) {
      issue(["attest_consent"], "PSP needs the driver's signed authorization");
    }
  });
};

const rowValue = (field: ResultRowField, value: string | boolean | undefined) => {
  if (field.kind === "checkbox") return value === true;
  const text = typeof value === "string" ? value.trim() : "";
  if (field.kind === "number") return text ? Number(text) : 0;
  return text || null;
};

/** The `result` object for `checkType` from a form the schema accepted. */
export const buildResult = (checkType: string, values: ResultFormValues) => {
  const spec = resultFormSpec(checkType);
  const result: Record<string, unknown> = {};

  for (const scalar of spec.scalars) {
    switch (scalar) {
      case "report_date":
        result.report_date = values.report_date;
        break;
      case "states":
        result.states = parseStates(values.states);
        break;
      case "license_status":
        result.license_status = values.license_status || "valid";
        break;
      case "clearinghouse":
        result.query_type = checkType === "clearinghouse_limited" ? "limited" : "full";
        result.result = values.clearinghouse_result;
        result.queried_at = `${values.queried_at}T00:00:00Z`;
        break;
    }
  }

  for (const list of spec.lists) {
    result[list.key] = filledRows(list, values.rows[list.key]).map((row) =>
      Object.fromEntries(list.fields.map((field) => [field.key, rowValue(field, row[field.key])])),
    );
  }

  return result;
};

/**
 * The form → the request body, short of `file_uuid` (the report goes in the
 * same multipart request, `…/result/upload`) and `check_uuid` (the dialog's check). The identity fields go only
 * when filled; an empty note as `null`.
 */
export const toRecordResultRequest = (
  checkType: string,
  values: ResultFormValues,
): Omit<RecordResultRequest, "file_uuid" | "check_uuid"> => ({
  result: buildResult(checkType, values),
  identity: {
    matches: !values.someone_else,
    name_on_report: values.name_on_report.trim() || null,
    dob_on_report: values.dob_on_report || null,
    license_last4_on_report: values.license_last4_on_report.trim() || null,
  },
  attest_consent: values.attest_consent,
  note: values.note.trim() || null,
});
