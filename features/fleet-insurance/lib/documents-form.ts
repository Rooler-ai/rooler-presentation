/**
 * Form values ⇄ request bodies for the policy documents screens
 * (`docs/guides/fleet/06`): the upload, a VIN typed by hand, the batched
 * decisions on read lines, and the confirm (terms prefilled from what was read).
 */
import type {
  BodyFleetInsuranceUploadDocument,
  CoverageTermsConfirm,
  DocumentConfirm,
  EntryDecision,
  InsuranceDocumentDetail,
  InsurancePolicyRead,
  ManualEntryCreate,
  ScheduleEntryRead,
} from "@/shared/api/generated/models";
import {
  NEW_COVERAGE_VALUE,
  insuranceEntryDecisionSchema,
  normalizeVin,
  type InsuranceCoverageTermsValues,
  type InsuranceDocumentConfirmFormValues,
  type InsuranceDocumentUploadFormValues,
  type InsuranceEntryDecisionValues,
  type InsuranceManualEntryFormValues,
} from "@/shared/schemas";

import type { CoverageKind } from "../model/types";
import { readExtractedTerms, reviewHasOpenItems } from "./documents";

const COVERAGE_KINDS: readonly CoverageKind[] = [
  "auto_liability",
  "cargo",
  "physical_damage",
  "occupational_accident",
  "workers_comp",
  "other",
];
const isCoverageKind = (value: string | null | undefined): value is CoverageKind =>
  COVERAGE_KINDS.includes(value as CoverageKind);

const orNull = (value: string): string | null => (value.trim() === "" ? null : value.trim());
const moneyOrNull = (value: string): string | null => {
  const clean = value.replace(/[$,\s]/g, "");
  return clean === "" ? null : clean;
};
const intOrNull = (value: string): number | null => (value.trim() === "" ? null : Number(value));

// ── Upload ────────────────────────────────────────────────────────────────

/** The coverage picker's "not sure" option — sent as no `coverage_uuid`. */
export const NO_COVERAGE = "none";

export const uploadFormDefaults = (): InsuranceDocumentUploadFormValues => ({
  kind: "vehicle_schedule",
  coverage_uuid: "",
  file: null,
});

export const uploadFormToBody = (
  values: InsuranceDocumentUploadFormValues,
): BodyFleetInsuranceUploadDocument => ({
  kind: values.kind,
  file: values.file as Blob,
  ...(values.coverage_uuid && values.coverage_uuid !== NO_COVERAGE
    ? { coverage_uuid: values.coverage_uuid }
    : {}),
});

// ── A VIN typed by hand ───────────────────────────────────────────────────

export const manualEntryDefaults = (
  doc: Pick<InsuranceDocumentDetail, "kind">,
): InsuranceManualEntryFormValues => ({
  vin: "",
  page: "",
  coverage_kind: "",
  stated_value: "",
  deductible: "",
  effective_on: "",
  change: doc.kind === "endorsement" ? "add" : "",
});

export const manualEntryToBody = (values: InsuranceManualEntryFormValues): ManualEntryCreate => ({
  vin: normalizeVin(values.vin),
  page: intOrNull(values.page),
  coverage_kind: values.coverage_kind === "" ? null : values.coverage_kind,
  stated_value: moneyOrNull(values.stated_value),
  deductible: moneyOrNull(values.deductible),
  effective_on: orNull(values.effective_on),
  change: values.change === "" ? null : values.change,
});

// ── Decisions on read lines ───────────────────────────────────────────────

/** One row's pending decision, before it is validated and batched. */
export type EntryDecisionDraft = InsuranceEntryDecisionValues;

/** Where a row's decision starts: confirm its only suggestion, else nothing picked. */
export const entryDecisionDraft = (
  entry: ScheduleEntryRead,
  action: InsuranceEntryDecisionValues["action"],
): EntryDecisionDraft => {
  const suggestions = entry.suggestions ?? [];
  const first = suggestions[0];
  return {
    action,
    unit_uuid: action === "confirm" && suggestions.length === 1 && first?.uuid ? first.uuid : "",
    unit_kind: first?.kind === "trailer" || entry.unit?.kind === "trailer" ? "trailer" : "truck",
    corrected_vin: action === "misread" ? entry.vin : "",
    suggestion_count: suggestions.length,
  };
};

/** The first problem with a draft, or `null` when it can be sent. */
export const entryDecisionProblem = (draft: EntryDecisionDraft): string | null => {
  const parsed = insuranceEntryDecisionSchema.safeParse(draft);
  return parsed.success ? null : (parsed.error.issues[0]?.message ?? "Check this decision");
};

export const entryDecisionToBody = (uuid: string, draft: EntryDecisionDraft): EntryDecision => {
  switch (draft.action) {
    case "confirm":
      return draft.unit_uuid
        ? { uuid, action: "confirm", unit_uuid: draft.unit_uuid, unit_kind: draft.unit_kind }
        : { uuid, action: "confirm" };
    case "map":
      return { uuid, action: "map", unit_uuid: draft.unit_uuid, unit_kind: draft.unit_kind };
    case "misread":
      return { uuid, action: "misread", corrected_vin: normalizeVin(draft.corrected_vin) };
    case "not_in_fleet":
      return { uuid, action: "not_in_fleet" };
    case "ignore":
      return { uuid, action: "ignore" };
  }
};

/** Every draft as one PATCH body, or the problems keyed by entry uuid. */
export const decisionsToBody = (
  drafts: Readonly<Record<string, EntryDecisionDraft>>,
): { entries: EntryDecision[]; problems: Record<string, string> } => {
  const entries: EntryDecision[] = [];
  const problems: Record<string, string> = {};
  for (const [uuid, draft] of Object.entries(drafts)) {
    const problem = entryDecisionProblem(draft);
    if (problem) problems[uuid] = problem;
    else entries.push(entryDecisionToBody(uuid, draft));
  }
  return { entries, problems };
};

// ── Confirm ───────────────────────────────────────────────────────────────

/**
 * The coverage these terms write to by default — the guide's order: the
 * upload's coverage when it is that kind, else the company's one active
 * coverage of the kind, else a new one; "" when two or more could be meant.
 */
export const defaultCoverageChoice = (
  kind: string,
  doc: Pick<InsuranceDocumentDetail, "coverage">,
  coverages: readonly InsurancePolicyRead[],
): string => {
  if (doc.coverage?.uuid && doc.coverage.kind === kind) return doc.coverage.uuid;
  const active = coverages.filter((coverage) => coverage.active && coverage.kind === kind);
  if (active.length === 1 && active[0]) return active[0].uuid;
  return active.length === 0 ? NEW_COVERAGE_VALUE : "";
};

const scheduleTypeValue = (value: string | null | undefined) =>
  value === "listed" || value === "all_owned" ? value : "";
const coversUnitsValue = (value: string | null | undefined) =>
  value === "trucks" || value === "trailers" || value === "both" ? value : "";

/** One blank-ish terms block for a kind, filled from the coverage it would write to. */
export const coverageTermsFor = (
  kind: CoverageKind,
  doc: Pick<InsuranceDocumentDetail, "coverage">,
  coverages: readonly InsurancePolicyRead[],
): InsuranceCoverageTermsValues => {
  const uuid = defaultCoverageChoice(kind, doc, coverages);
  const existing = coverages.find((coverage) => coverage.uuid === uuid);
  return {
    uuid,
    kind,
    insurer_name: existing?.insurer_name ?? "",
    policy_number: existing?.policy_number ?? "",
    deductible: existing?.deductible ?? "",
    schedule_type: scheduleTypeValue(existing?.schedule_type),
    covers_units: coversUnitsValue(existing?.covers_units),
    newly_acquired_days:
      existing?.newly_acquired_days !== undefined ? String(existing.newly_acquired_days) : "",
    newly_acquired_confirmed: false,
    audit_month: existing?.audit_month ? String(existing.audit_month) : "",
    effective_from: existing?.effective_from ?? "",
    effective_to: existing?.effective_to ?? "",
  };
};

/**
 * The confirm form, prefilled: one terms block per coverage read from the page
 * (`extracted_terms`), what was read winning over what is on file; with nothing
 * read, one block for the upload's own coverage. The newly-acquired tick always
 * starts off — a person confirms the window every time.
 */
export const confirmFormDefaults = (
  doc: InsuranceDocumentDetail,
  coverages: readonly InsurancePolicyRead[],
): InsuranceDocumentConfirmFormValues => {
  const terms = readExtractedTerms(doc.extracted_terms);
  const blocks: InsuranceCoverageTermsValues[] = terms.coverages
    .filter((read) => isCoverageKind(read.kind))
    .map((read) => {
      const base = coverageTermsFor(read.kind as CoverageKind, doc, coverages);
      return {
        ...base,
        insurer_name: read.insurer_name ?? terms.insurer_name ?? base.insurer_name,
        policy_number: read.policy_number ?? terms.policy_number ?? base.policy_number,
        deductible: read.deductible ?? base.deductible,
        schedule_type: scheduleTypeValue(read.schedule_type) || base.schedule_type,
        covers_units: coversUnitsValue(read.covers_units) || base.covers_units,
        newly_acquired_days:
          read.newly_acquired_days !== null
            ? String(read.newly_acquired_days)
            : base.newly_acquired_days,
        effective_from: terms.effective_from ?? base.effective_from,
        effective_to: terms.effective_to ?? base.effective_to,
      };
    });

  if (blocks.length === 0 && doc.coverage && isCoverageKind(doc.coverage.kind)) {
    blocks.push(coverageTermsFor(doc.coverage.kind, doc, coverages));
  }

  return {
    coverages: blocks,
    coverage_uuid: "",
    vins_confirmed: false,
    needs_coverage: (doc.review.vins_without_coverage ?? 0) > 0,
    needs_vins_confirmed: reviewHasOpenItems(doc.review),
  };
};

const termsToBody = (values: InsuranceCoverageTermsValues): CoverageTermsConfirm => {
  const days = intOrNull(values.newly_acquired_days);
  // The window is written only with the person's tick (guide 06).
  const windowConfirmed = values.newly_acquired_confirmed && days !== null;
  return {
    uuid: values.uuid === NEW_COVERAGE_VALUE || values.uuid === "" ? null : values.uuid,
    kind: values.kind,
    insurer_name: orNull(values.insurer_name),
    policy_number: orNull(values.policy_number),
    deductible: moneyOrNull(values.deductible),
    ...(values.schedule_type ? { schedule_type: values.schedule_type } : {}),
    ...(values.covers_units ? { covers_units: values.covers_units } : {}),
    ...(windowConfirmed ? { newly_acquired_days: days, newly_acquired_confirmed: true } : {}),
    audit_month: intOrNull(values.audit_month),
    effective_from: orNull(values.effective_from),
    effective_to: orNull(values.effective_to),
  };
};

export const confirmFormToBody = (values: InsuranceDocumentConfirmFormValues): DocumentConfirm => ({
  ...(values.coverage_uuid ? { coverage_uuid: values.coverage_uuid } : {}),
  coverages: values.coverages.map(termsToBody),
  ...(values.needs_vins_confirmed || values.vins_confirmed
    ? { vins_confirmed: values.vins_confirmed }
    : {}),
});
