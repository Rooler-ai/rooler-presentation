import { z } from "zod";

import { INSURANCE_COVERAGE_KINDS } from "./insurance-coverage-form.schema";

/**
 * Fleet › Insurance policy documents (`docs/guides/fleet/06`): the upload, a
 * VIN typed by hand, one person's decision on a read VIN line, and the confirm
 * of the terms and the list. The rules the backend answers 422 for live here
 * too, so the form says it before the round trip — the server's sentence wins
 * if they drift.
 */

/** The backend's cap for a policy document upload (guide 06). */
export const INSURANCE_DOCUMENT_UPLOAD_MAX_BYTES = 20 * 1024 * 1024;

const INSURANCE_DOCUMENT_KINDS = ["declarations", "vehicle_schedule", "endorsement"] as const;
const COVERAGE_KINDS = INSURANCE_COVERAGE_KINDS;

/** A VIN as typed: spaces dropped, upper-cased. */
export const normalizeVin = (raw: string): string => raw.replace(/\s+/g, "").toUpperCase();

/** Letters and digits, 1–17 of them — the backend re-checks the check digit itself. */
const VIN_PATTERN = /^[A-Z0-9]{1,17}$/;
/** "2500", "2500.5", "2,500.00" — money is sent as a decimal string. */
const MONEY_PATTERN = /^\d+(\.\d{1,2})?$/;
const stripMoney = (value: string) => value.replace(/[$,\s]/g, "");

/** Checked as normalized; the body builder sends it normalized too. */
const vinField = z
  .string()
  .refine((vin) => normalizeVin(vin) !== "", "Type the VIN")
  .refine((vin) => VIN_PATTERN.test(normalizeVin(vin)), "A VIN is up to 17 letters and digits");

const optionalMoney = (label: string) =>
  z
    .string()
    .trim()
    .refine(
      (value) => value === "" || MONEY_PATTERN.test(stripMoney(value)),
      `${label} must be an amount, e.g. 2500`,
    );

const optionalWholeNumber = (label: string, min: number, max: number) =>
  z
    .string()
    .trim()
    .refine((value) => {
      if (value === "") return true;
      const n = Number(value);
      return Number.isInteger(n) && n >= min && n <= max;
    }, `${label} must be a whole number from ${min} to ${max}`);

// ── Upload ────────────────────────────────────────────────────────────────

export const insuranceDocumentUploadFormSchema = z
  .object({
    kind: z.enum(INSURANCE_DOCUMENT_KINDS),
    /** "" = no coverage named; the lines say theirs, or it is given on confirm. */
    coverage_uuid: z.string(),
    file: z.custom<File | null>((value) => value === null || value instanceof Blob),
  })
  .superRefine((values, ctx) => {
    if (!(values.file instanceof Blob)) {
      ctx.addIssue({ code: "custom", path: ["file"], message: "Choose a file to upload" });
      return;
    }
    if (values.file.size > INSURANCE_DOCUMENT_UPLOAD_MAX_BYTES) {
      ctx.addIssue({ code: "custom", path: ["file"], message: "The file is larger than 20 MB" });
    }
    if (values.file instanceof File && /\.xls$/i.test(values.file.name)) {
      ctx.addIssue({
        code: "custom",
        path: ["file"],
        message: "Old Excel (.xls) can't be read — save it as .xlsx or CSV",
      });
    }
  });

export type InsuranceDocumentUploadFormValues = z.infer<typeof insuranceDocumentUploadFormSchema>;

// ── A VIN typed by hand ───────────────────────────────────────────────────

export const insuranceManualEntryFormSchema = z.object({
  vin: vinField,
  page: optionalWholeNumber("Page", 1, 999),
  /** "" = the document's coverage. */
  coverage_kind: z.union([z.enum(COVERAGE_KINDS), z.literal("")]),
  stated_value: optionalMoney("Stated value"),
  deductible: optionalMoney("Deductible"),
  effective_on: z.string().trim(),
  /** On an endorsement: the line adds or deletes the vehicle. */
  change: z.union([z.literal("add"), z.literal("delete"), z.literal("")]),
});

export type InsuranceManualEntryFormValues = z.infer<typeof insuranceManualEntryFormSchema>;

// ── One decision on a read VIN line ───────────────────────────────────────

export const INSURANCE_ENTRY_ACTIONS = [
  "confirm",
  "map",
  "misread",
  "not_in_fleet",
  "ignore",
] as const;

export const insuranceEntryDecisionSchema = z
  .object({
    action: z.enum(INSURANCE_ENTRY_ACTIONS),
    /** The picked suggestion (confirm) or the mapped unit (map). */
    unit_uuid: z.string(),
    unit_kind: z.union([z.literal("truck"), z.literal("trailer")]),
    corrected_vin: z.string(),
    /** From the line — not sent: with several suggestions, confirm must name one. */
    suggestion_count: z.number().int().min(0),
  })
  .superRefine((values, ctx) => {
    if (values.action === "confirm" && values.suggestion_count === 0) {
      ctx.addIssue({
        code: "custom",
        path: ["action"],
        message: "Nothing to confirm — map it to a unit instead",
      });
    }
    if (values.action === "confirm" && values.suggestion_count > 1 && values.unit_uuid === "") {
      ctx.addIssue({ code: "custom", path: ["unit_uuid"], message: "Pick which unit it is" });
    }
    if (values.action === "map" && values.unit_uuid === "") {
      ctx.addIssue({ code: "custom", path: ["unit_uuid"], message: "Pick the unit" });
    }
    if (values.action === "misread") {
      const vin = normalizeVin(values.corrected_vin);
      if (!VIN_PATTERN.test(vin)) {
        ctx.addIssue({
          code: "custom",
          path: ["corrected_vin"],
          message: "Type the right VIN (up to 17 letters and digits)",
        });
      }
    }
  });

export type InsuranceEntryDecisionValues = z.infer<typeof insuranceEntryDecisionSchema>;

// ── Confirm the terms and the list ────────────────────────────────────────

/** `uuid` value that asks the backend to create a new coverage of the kind. */
export const NEW_COVERAGE_VALUE = "new";

export const insuranceCoverageTermsSchema = z
  .object({
    /** Which coverage the terms write to: a uuid, {@link NEW_COVERAGE_VALUE}, or "" (not picked). */
    uuid: z.string(),
    kind: z.enum(COVERAGE_KINDS),
    insurer_name: z.string().trim(),
    policy_number: z.string().trim(),
    deductible: optionalMoney("Deductible"),
    schedule_type: z.union([z.literal("listed"), z.literal("all_owned"), z.literal("")]),
    covers_units: z.union([
      z.literal("trucks"),
      z.literal("trailers"),
      z.literal("both"),
      z.literal(""),
    ]),
    newly_acquired_days: optionalWholeNumber("Newly-acquired days", 1, 365),
    newly_acquired_confirmed: z.boolean(),
    audit_month: optionalWholeNumber("Audit month", 1, 12),
    effective_from: z.string().trim(),
    effective_to: z.string().trim(),
  })
  .superRefine((values, ctx) => {
    if (values.uuid === "") {
      ctx.addIssue({
        code: "custom",
        path: ["uuid"],
        message: "Pick which coverage these terms are for",
      });
    }
    if (values.uuid === NEW_COVERAGE_VALUE && values.insurer_name === "") {
      ctx.addIssue({
        code: "custom",
        path: ["insurer_name"],
        message: "Name the insurer to add this coverage",
      });
    }
    if (values.schedule_type === "listed") {
      if (values.newly_acquired_days === "") {
        ctx.addIssue({
          code: "custom",
          path: ["newly_acquired_days"],
          message: "A listed coverage needs its newly-acquired window",
        });
      }
      if (!values.newly_acquired_confirmed) {
        ctx.addIssue({
          code: "custom",
          path: ["newly_acquired_confirmed"],
          message: "Confirm the newly-acquired window against the policy",
        });
      }
    }
    // ISO dates compare as strings.
    if (
      values.effective_from !== "" &&
      values.effective_to !== "" &&
      values.effective_to < values.effective_from
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["effective_to"],
        message: "The end can't be before the start",
      });
    }
  });

export type InsuranceCoverageTermsValues = z.infer<typeof insuranceCoverageTermsSchema>;

export const insuranceDocumentConfirmFormSchema = z
  .object({
    coverages: z.array(insuranceCoverageTermsSchema),
    /** The coverage the whole list belongs to — asked only when lines name none. */
    coverage_uuid: z.string(),
    vins_confirmed: z.boolean(),
    /** From the document — not sent. */
    needs_coverage: z.boolean(),
    needs_vins_confirmed: z.boolean(),
  })
  .superRefine((values, ctx) => {
    if (values.needs_coverage && values.coverage_uuid === "") {
      ctx.addIssue({
        code: "custom",
        path: ["coverage_uuid"],
        message: "Say which coverage this list is for",
      });
    }
    if (values.needs_vins_confirmed && !values.vins_confirmed) {
      ctx.addIssue({
        code: "custom",
        path: ["vins_confirmed"],
        message: "Tick this once you've checked the VINs, counts and pages",
      });
    }
  });

export type InsuranceDocumentConfirmFormValues = z.infer<typeof insuranceDocumentConfirmFormSchema>;
