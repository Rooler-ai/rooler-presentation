import { z } from "zod";

/**
 * The small form each compliance action opens (handoff 05 "Action keys and
 * bodies"). One superset of fields; every key shows and checks only its own.
 * Dates are ISO `yyyy-mm-dd`, "" while unset. The client mirrors the backend's
 * date rules so the common mistakes are caught before the request; the server's
 * 422 sentence is still the last word.
 */
export interface ComplianceActionFormValues {
  expires_on: string;
  issued_on: string;
  license_class: string;
  examined_on: string;
  examiner_name: string;
  registry_number: string;
  inspected_on: string;
  tested_on: string;
  employer_name: string;
  result: string;
  examiner_user_uuid: string;
  examiner_title: string;
  vehicle_type: string;
  trailer_types: string;
  miles: string;
  operations: string[];
  states: string[];
  queried_on: string;
  consent_on_file: boolean;
  completed_on: string;
  booked_on: string;
  shop: string;
  message: string;
  filed_on: string;
  confirmation: string;
  year: string;
  destination: string;
  reason: string;
  /** `mark_reviewed` (possible out-of-service violation): towed / released / driven. */
  finding: string;
  note: string;
}

export type ComplianceActionField = keyof ComplianceActionFormValues;

/**
 * The operations a road test covers (49 CFR 391.31(c)) — mirrored from the
 * backend's `ROAD_TEST_OPERATIONS`, as the hiring road-test form does (not in
 * the generated types; a feature can't import another's copy).
 */
export const ROAD_TEST_OPERATIONS: ReadonlyArray<{ value: string; label: string }> = [
  { value: "pretrip_inspection", label: "Pretrip inspection" },
  { value: "coupling", label: "Coupling and uncoupling of combination units, if applicable" },
  { value: "placing_in_operation", label: "Placing the vehicle in operation" },
  { value: "controls_emergency", label: "Use of the vehicle's controls and emergency equipment" },
  {
    value: "traffic_passing",
    label: "Operating the vehicle in traffic and while passing other vehicles",
  },
  { value: "turning", label: "Turning the vehicle" },
  { value: "braking", label: "Braking, and slowing the vehicle by means other than braking" },
  { value: "backing_parking", label: "Backing and parking the vehicle" },
];

export const COMPLIANCE_ACTION_FORM_DEFAULTS: ComplianceActionFormValues = {
  expires_on: "",
  issued_on: "",
  license_class: "",
  examined_on: "",
  examiner_name: "",
  registry_number: "",
  inspected_on: "",
  tested_on: "",
  employer_name: "",
  result: "",
  examiner_user_uuid: "",
  examiner_title: "",
  vehicle_type: "",
  trailer_types: "",
  miles: "",
  operations: ROAD_TEST_OPERATIONS.map((op) => op.value),
  states: [],
  queried_on: "",
  consent_on_file: false,
  completed_on: "",
  booked_on: "",
  shop: "",
  message: "",
  filed_on: "",
  confirmation: "",
  year: "",
  destination: "",
  reason: "",
  finding: "",
  note: "",
};

export interface ComplianceActionForm {
  /** Fields in the order the dialog shows them. */
  fields: readonly ComplianceActionField[];
  /** The ones that must be filled. */
  required: readonly ComplianceActionField[];
  /** A multipart upload: the document is required. */
  file?: boolean;
  /** The submit button; "Save" by default. */
  submitLabel?: string;
  /** Options of the `result` select for this key. */
  results?: ReadonlyArray<{ value: string; label: string }>;
}

/** The forms by action key. A key missing here gets {@link fallbackActionForm}. */
export const COMPLIANCE_ACTION_FORMS: Record<string, ComplianceActionForm> = {
  upload_cdl: {
    file: true,
    fields: ["expires_on", "issued_on", "license_class", "note"],
    required: ["expires_on"],
  },
  upload_medical_certificate: {
    file: true,
    fields: ["expires_on", "examined_on", "examiner_name", "registry_number", "note"],
    required: ["expires_on"],
  },
  upload_inspection_report: {
    file: true,
    fields: ["inspected_on", "note"],
    required: ["inspected_on"],
  },
  upload_prior_road_test: {
    file: true,
    fields: ["tested_on", "employer_name", "note"],
    required: ["tested_on"],
  },
  send_back: { fields: ["note"], required: ["note"], submitLabel: "Send back" },
  record_road_test: {
    fields: [
      "result",
      "tested_on",
      "examiner_user_uuid",
      "examiner_title",
      "vehicle_type",
      "trailer_types",
      "miles",
      "operations",
      "note",
    ],
    required: ["result", "tested_on"],
    results: [
      { value: "passed", label: "Passed" },
      { value: "failed", label: "Failed" },
      { value: "no_show", label: "No-show" },
    ],
  },
  order_mvr: { fields: ["states", "note"], required: [] },
  run_limited_query: {
    fields: ["result", "queried_on", "consent_on_file", "note"],
    required: ["result", "consent_on_file"],
    results: [
      { value: "no_violations", label: "No violations" },
      { value: "information_found", label: "Information found" },
    ],
  },
  record_full_query: {
    fields: ["result", "queried_on", "note"],
    required: ["result"],
    results: [
      { value: "no_violations", label: "No violations" },
      { value: "violation_found", label: "Violation found" },
    ],
  },
  record_return_to_duty: { fields: ["completed_on", "note"], required: ["completed_on"] },
  book: { fields: ["booked_on", "shop", "note"], required: ["booked_on", "shop"] },
  text_driver: { fields: ["message"], required: [], submitLabel: "Send" },
  record_filing: {
    fields: ["filed_on", "confirmation", "year"],
    required: ["filed_on"],
  },
  release_to_shop: {
    fields: ["destination", "reason"],
    required: ["destination"],
  },
  mark_reviewed: {
    fields: ["finding", "note"],
    required: ["finding", "note"],
    submitLabel: "Mark reviewed",
  },
};

/** What a reviewed possible out-of-service violation turned out to be (`MarkReviewedBody.finding`). */
export const OOS_REVIEW_FINDINGS: ReadonlyArray<{ value: string; label: string }> = [
  { value: "towed", label: "It was towed" },
  { value: "released", label: "It was released before it moved" },
  { value: "driven", label: "It was driven under the order" },
];

/** `MarkReviewedBody.note`: 3–1000 characters. */
export const MARK_REVIEWED_NOTE_MIN = 3;
export const MARK_REVIEWED_NOTE_MAX = 1000;

/** An action key this build has no form for: just an optional note (a file too for an upload). */
export const fallbackActionForm = (kind: string): ComplianceActionForm =>
  kind === "upload"
    ? { file: true, fields: ["note"], required: [] }
    : { fields: ["note"], required: [] };

/**
 * The form of one action. `record_filing`'s year applies to the UCR only, so
 * other filings (MCS-150) don't show it.
 */
export const complianceActionForm = (
  key: string,
  kind: string,
  ruleKey?: string,
): ComplianceActionForm => {
  const form = COMPLIANCE_ACTION_FORMS[key] ?? fallbackActionForm(kind);
  if (key === "record_filing" && ruleKey !== "ucr_annual") {
    return { ...form, fields: form.fields.filter((field) => field !== "year") };
  }
  return form;
};

export const TEXT_DRIVER_MAX = 600;

const shiftYears = (iso: string, years: number): string => {
  const [y, m, d] = iso.split("-");
  return `${Number(y) + years}-${m}-${d}`;
};

/**
 * The `[min, max]` a date field of an action allows, from the backend's rules:
 * past dates for what happened, a booking today or later, an inspection report
 * from the last 12 months, a prior road test from the last 3 years, an expiry
 * not already gone. `undefined` = open.
 */
export const actionDateBounds = (
  key: string,
  field: ComplianceActionField,
  today: string,
): { min?: string; max?: string } => {
  switch (field) {
    case "expires_on":
      return { min: today };
    case "booked_on":
      return { min: today };
    case "inspected_on":
      return { min: shiftYears(today, -1), max: today };
    case "tested_on":
      return key === "upload_prior_road_test"
        ? { min: shiftYears(today, -3), max: today }
        : { max: today };
    case "issued_on":
    case "examined_on":
    case "queried_on":
    case "completed_on":
    case "filed_on":
      return { max: today };
    default:
      return {};
  }
};

const REQUIRED_MESSAGE: Partial<Record<ComplianceActionField, string>> = {
  expires_on: "Enter the expiration date",
  inspected_on: "Enter the inspection date",
  tested_on: "Enter the road test date",
  result: "Pick the result",
  completed_on: "Enter the date",
  booked_on: "Enter the date",
  shop: "Enter the shop",
  filed_on: "Enter the filing date",
  destination: "Enter where it drives to",
  finding: "Pick what happened",
  note: "Write a note",
  consent_on_file: "Confirm the driver’s consent is on file first.",
};

const isFilled = (value: ComplianceActionFormValues[ComplianceActionField]) =>
  typeof value === "boolean"
    ? value
    : Array.isArray(value)
      ? value.length > 0
      : value.trim() !== "";

/**
 * The schema of one action's form. `today` is a parameter so the date rules
 * are testable.
 */
export const complianceActionFormSchema = (
  form: ComplianceActionForm,
  key: string,
  today: string,
) =>
  z
    .object({
      expires_on: z.string(),
      issued_on: z.string(),
      license_class: z.string(),
      examined_on: z.string(),
      examiner_name: z.string(),
      registry_number: z.string(),
      inspected_on: z.string(),
      tested_on: z.string(),
      employer_name: z.string(),
      result: z.string(),
      examiner_user_uuid: z.string(),
      examiner_title: z.string(),
      vehicle_type: z.string(),
      trailer_types: z.string(),
      miles: z.string(),
      operations: z.array(z.string()),
      states: z.array(z.string()),
      queried_on: z.string(),
      consent_on_file: z.boolean(),
      completed_on: z.string(),
      booked_on: z.string(),
      shop: z.string(),
      message: z.string(),
      filed_on: z.string(),
      confirmation: z.string(),
      year: z.string(),
      destination: z.string(),
      reason: z.string(),
      finding: z.string(),
      note: z.string(),
    })
    .superRefine((values, ctx) => {
      for (const field of form.required) {
        if (!isFilled(values[field])) {
          ctx.addIssue({
            code: "custom",
            path: [field],
            message: REQUIRED_MESSAGE[field] ?? "Required",
          });
        }
      }
      for (const field of form.fields) {
        const value = values[field];
        if (typeof value !== "string" || value === "") continue;
        const { min, max } = actionDateBounds(key, field, today);
        if (min && value < min) {
          ctx.addIssue({
            code: "custom",
            path: [field],
            message:
              field === "expires_on"
                ? "This date has already passed"
                : field === "booked_on"
                  ? "Pick today or a later day"
                  : field === "inspected_on"
                    ? "The inspection has to be from the last 12 months"
                    : "The road test has to be from the last 3 years",
          });
        }
        if (max && value > max) {
          ctx.addIssue({ code: "custom", path: [field], message: "Can't be in the future" });
        }
      }
      if (form.fields.includes("miles") && values.miles.trim() !== "") {
        const miles = Number(values.miles);
        if (!Number.isFinite(miles) || miles <= 0 || miles > 2000) {
          ctx.addIssue({ code: "custom", path: ["miles"], message: "Between 1 and 2,000 miles" });
        }
      }
      if (form.fields.includes("year") && values.year.trim() !== "") {
        if (!/^\d{4}$/.test(values.year.trim())) {
          ctx.addIssue({ code: "custom", path: ["year"], message: "A 4-digit year" });
        }
      }
      if (key === "mark_reviewed" && values.note.trim() !== "") {
        const length = values.note.trim().length;
        if (length < MARK_REVIEWED_NOTE_MIN || length > MARK_REVIEWED_NOTE_MAX) {
          ctx.addIssue({
            code: "custom",
            path: ["note"],
            message: `Between ${MARK_REVIEWED_NOTE_MIN} and ${MARK_REVIEWED_NOTE_MAX.toLocaleString("en-US")} characters`,
          });
        }
      }
      if (form.fields.includes("message") && values.message.length > TEXT_DRIVER_MAX) {
        ctx.addIssue({
          code: "custom",
          path: ["message"],
          message: `At most ${TEXT_DRIVER_MAX} characters`,
        });
      }
    });
