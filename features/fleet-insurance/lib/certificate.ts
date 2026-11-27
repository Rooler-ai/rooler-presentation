/**
 * Certificates of insurance (ACORD 25, `docs/guides/fleet/06`): reading
 * `extracted_terms`, the label of each line, which coverage a line writes to
 * (the backend's rule, mirrored for display), the newly-acquired window it
 * may need, the review form ⇄ the confirm body, and what the save did
 * (`confirmed_coverages`). Pure: no React, no client.
 */
import type {
  ConfirmedCoverage,
  CoverageTermsConfirm,
  DocumentConfirm,
  InsurancePolicyRead,
} from "@/shared/api/generated/models";
import {
  CERTIFICATE_TARGET_AUTO,
  CERTIFICATE_TARGET_NEW,
  type InsuranceCertificateFormValues,
  type InsuranceCertificateLineValues,
} from "@/shared/schemas";

import {
  CERTIFICATE_DOCUMENT_LABEL,
  CERTIFICATE_KIND,
  type CertificateLine,
  type CertificateProducer,
  type CertificateTerms,
} from "../model/certificate";
import { COVERAGE_KIND_LABEL, coverageKindLabel, type CoverageKind } from "../model/types";
import { documentKindLabel } from "./documents";
import { capitalize } from "@/shared/lib/format";

// ── Reading `extracted_terms` ─────────────────────────────────────────────

type Loose = Record<string, unknown>;

const asObject = (value: unknown): Loose | null =>
  typeof value === "object" && value !== null && !Array.isArray(value) ? (value as Loose) : null;
const asString = (value: unknown): string | null =>
  typeof value === "string" && value.trim() !== "" ? value.trim() : null;
/** Money may come as a decimal string or a number. */
const asText = (value: unknown): string | null =>
  typeof value === "number" && Number.isFinite(value) ? String(value) : asString(value);
const asStrings = (value: unknown): string[] =>
  Array.isArray(value) ? value.filter((v): v is string => typeof v === "string") : [];

const readLimits = (value: unknown): Record<string, string | null> | null => {
  const raw = asObject(value);
  if (!raw) return null;
  return Object.fromEntries(Object.entries(raw).map(([key, amount]) => [key, asText(amount)]));
};

const readLine = (value: unknown): CertificateLine | null => {
  const row = asObject(value);
  const kind = asString(row?.kind);
  if (!row || !kind) return null;
  return {
    kind,
    line_type: asString(row.line_type),
    name: asString(row.name),
    insurer_letter: asString(row.insurer_letter),
    insurer_name: asString(row.insurer_name),
    naic_number: asText(row.naic_number),
    policy_number: asString(row.policy_number),
    effective_from: asString(row.effective_from),
    effective_to: asString(row.effective_to),
    limits: readLimits(row.limits),
    deductible: asText(row.deductible),
    covered_autos: asStrings(row.covered_autos),
    schedule_type: asString(row.schedule_type),
  };
};

/** `extracted_terms` of a certificate, every part optional and checked. */
export const readCertificateTerms = (value: unknown): CertificateTerms => {
  const raw = asObject(value);
  const policy = asObject(raw?.policy);
  const producer = asObject(raw?.producer);
  const coverages = Array.isArray(raw?.coverages) ? raw.coverages : [];
  return {
    policy: {
      named_insured: asString(policy?.named_insured),
      certificate_holder: asString(policy?.certificate_holder),
      certificate_date: asString(policy?.certificate_date),
    },
    coverages: coverages.map(readLine).filter((line): line is CertificateLine => line !== null),
    producer: producer
      ? {
          agency: asString(producer.agency),
          contact_name: asString(producer.contact_name),
          phone: asString(producer.phone),
          email: asString(producer.email),
          address: asString(producer.address),
        }
      : null,
  };
};

// ── Labels ────────────────────────────────────────────────────────────────

export const isCertificateKind = (kind: string | null | undefined): boolean =>
  kind === CERTIFICATE_KIND;

/** A document's kind for the Documents tab and the review page — `certificate` included. */
export const documentKindLabelWithCertificate = (kind: string | null | undefined): string =>
  isCertificateKind(kind) ? CERTIFICATE_DOCUMENT_LABEL : documentKindLabel(kind);

const COVERAGE_KINDS = Object.keys(COVERAGE_KIND_LABEL) as CoverageKind[];

/** A kind Rooler keeps coverages of (what the line can be saved as). */
export const isTrackedCoverageKind = (kind: string | null | undefined): kind is CoverageKind =>
  COVERAGE_KINDS.includes(kind as CoverageKind);

const OTHER_LINE_LABEL: Record<string, string> = {
  general_liability: "General liability",
  umbrella: "Umbrella",
  umbrella_liability: "Umbrella",
  excess: "Excess liability",
  excess_liability: "Excess liability",
};

/**
 * The line's kind as a person reads it. `other` says what it really is —
 * "General liability (other)" — since GL, umbrella and excess all land there.
 */
export const certificateLineKindLabel = (
  line: Pick<CertificateLine, "kind" | "line_type">,
): string => {
  if (line.kind !== "other") return coverageKindLabel(line.kind);
  const known = line.line_type ? OTHER_LINE_LABEL[line.line_type] : undefined;
  if (known) return `${known} (other)`;
  return "Other";
};

/** "Certificate dated Sep 18, 2026 for Zeegot Logistics LLC", with what is known. */
export const certificateTitle = (
  terms: CertificateTerms,
  formatDate: (value: string) => string,
): string => {
  const date = terms.policy?.certificate_date;
  const insured = terms.policy?.named_insured;
  if (date && insured) return `Certificate dated ${formatDate(date)} for ${insured}`;
  if (date) return `Certificate dated ${formatDate(date)}`;
  if (insured) return `Certificate for ${insured}`;
  return "Certificate of insurance";
};

const SCHEDULE_LABEL: Record<string, string> = {
  listed: "a listed schedule",
  all_owned: "every owned unit (all owned)",
};

/** "Scheduled autos → a listed schedule" — what the checked boxes suggest. */
export const scheduleSuggestionLabel = (
  coveredAutos: readonly string[] | null | undefined,
  suggestion: string,
): string => {
  const target = SCHEDULE_LABEL[suggestion] ?? suggestion;
  const boxes = (coveredAutos ?? [])
    .map((box) => box.trim().toLowerCase())
    .filter(Boolean)
    .map((box) => capitalize(box))
    .join(", ");
  return boxes ? `${boxes} → ${target}` : `Suggested: ${target}`;
};

/** "Auto liability · Highlander · DC910100-02" — a coverage in a picker or a summary. */
export const coverageLabel = (coverage: InsurancePolicyRead): string =>
  [
    coverageKindLabel(coverage.kind),
    coverage.insurer_name,
    coverage.policy_number,
    coverage.active ? null : "inactive",
  ]
    .filter(Boolean)
    .join(" · ");

// ── Which coverage a line writes to ───────────────────────────────────────

/** Policy numbers compare without spaces / dashes and case. */
export const normalizePolicyNumber = (value: string | null | undefined): string =>
  (value ?? "").replace(/[\s-]/g, "").toUpperCase();

export type CertificateTarget =
  /** Not ticked — not sent. */
  | { type: "skipped" }
  /** The coverages can't be read (no `claim:read`): the backend decides on save. */
  | { type: "unknown" }
  | {
      type: "existing";
      coverage: InsurancePolicyRead;
      reason: "chosen" | "policy_number" | "only_active";
    }
  /** A new coverage — Rooler's match found none, or "New coverage" was picked (`create_new`). */
  | { type: "new" }
  /**
   * Several active coverages of the kind and none has the policy number: pick
   * one or New coverage (the backend answers 422 otherwise).
   */
  | { type: "ambiguous"; count: number }
  /** The coverage an earlier line already writes to — two lines never write one coverage. */
  | { type: "duplicate"; coverage: InsurancePolicyRead }
  /** The picked coverage isn't in the list any more. */
  | { type: "missing" };

type TargetInput = Pick<
  InsuranceCertificateLineValues,
  "include" | "kind" | "target" | "policy_number"
>;

/**
 * Where each ticked line writes — the backend's rule (guide 06): the picked
 * `uuid`; "New coverage" always creates (`create_new`); else the active
 * coverage of the kind with the same policy number; else (not for `other`)
 * the company's one active coverage of the kind; several and none with the
 * policy number → the person picks; else a new coverage. Two lines never
 * write one coverage: picked ones are reserved first, then the automatic ones
 * take what is left, in order.
 */
export const resolveCertificateTargets = (
  lines: readonly TargetInput[],
  coverages: readonly InsurancePolicyRead[] | null,
): CertificateTarget[] => {
  if (!coverages) {
    return lines.map((line) => (line.include ? { type: "unknown" } : { type: "skipped" }));
  }
  const byUuid = new Map(coverages.map((coverage) => [coverage.uuid, coverage]));
  const taken = new Set<string>();
  const result: CertificateTarget[] = lines.map(() => ({ type: "skipped" }));

  // Picked coverages first: they win over Rooler's own matching.
  lines.forEach((line, index) => {
    if (!line.include) return;
    if (line.target === CERTIFICATE_TARGET_AUTO || line.target === CERTIFICATE_TARGET_NEW) return;
    const coverage = byUuid.get(line.target);
    if (!coverage) {
      result[index] = { type: "missing" };
    } else if (taken.has(coverage.uuid)) {
      result[index] = { type: "duplicate", coverage };
    } else {
      taken.add(coverage.uuid);
      result[index] = { type: "existing", coverage, reason: "chosen" };
    }
  });

  lines.forEach((line, index) => {
    if (!line.include) return;
    if (line.target === CERTIFICATE_TARGET_NEW) {
      result[index] = { type: "new" };
      return;
    }
    if (line.target !== CERTIFICATE_TARGET_AUTO) return;
    const active = coverages.filter(
      (coverage) => coverage.active && coverage.kind === line.kind && !taken.has(coverage.uuid),
    );
    const policy = normalizePolicyNumber(line.policy_number);
    const samePolicy = policy
      ? active.find((coverage) => normalizePolicyNumber(coverage.policy_number) === policy)
      : undefined;
    // `other` lines match only by policy number (GL and an umbrella never share a coverage).
    const allActiveOfKind = coverages.filter(
      (coverage) => coverage.active && coverage.kind === line.kind,
    );
    const onlyActive =
      line.kind !== "other" && allActiveOfKind.length === 1 && active.length === 1
        ? active[0]
        : undefined;

    if (samePolicy) {
      taken.add(samePolicy.uuid);
      result[index] = { type: "existing", coverage: samePolicy, reason: "policy_number" };
      return;
    }
    if (onlyActive) {
      taken.add(onlyActive.uuid);
      result[index] = { type: "existing", coverage: onlyActive, reason: "only_active" };
      return;
    }
    if (line.kind !== "other" && active.length > 1) {
      result[index] = { type: "ambiguous", count: active.length };
      return;
    }
    result[index] = { type: "new" };
  });

  return result;
};

/** What "Writes to" says under the picker. */
export const certificateTargetText = (target: CertificateTarget, kind: string): string => {
  switch (target.type) {
    case "skipped":
      return "Not saved";
    case "unknown":
      return "Matched on save: the coverage with this policy number, else the one active coverage of this kind, else a new one. Pick New coverage to always add one.";
    case "existing":
      return target.reason === "chosen"
        ? `Updates ${coverageLabel(target.coverage)}.`
        : target.reason === "policy_number"
          ? `Updates ${coverageLabel(target.coverage)} — same policy number.`
          : `Updates ${coverageLabel(target.coverage)} — your one active ${coverageKindLabel(kind).toLowerCase()} coverage.`;
    case "new":
      return `Adds a new ${coverageKindLabel(kind).toLowerCase()} coverage.`;
    case "ambiguous":
      return `You have ${target.count} active ${coverageKindLabel(kind).toLowerCase()} coverages — pick the one this line updates.`;
    case "duplicate":
      return `Another line already writes to ${coverageLabel(target.coverage)} — pick a different coverage or New coverage.`;
    case "missing":
      return "That coverage is gone — pick another one.";
  }
};

/** The targets a save can't go ahead with, keyed by line index. */
export const certificateTargetProblems = (
  targets: readonly CertificateTarget[],
  lines: readonly Pick<InsuranceCertificateLineValues, "kind">[],
): Record<number, string> => {
  const problems: Record<number, string> = {};
  targets.forEach((target, index) => {
    if (target.type === "ambiguous" || target.type === "duplicate" || target.type === "missing") {
      problems[index] = certificateTargetText(target, lines[index]?.kind ?? "");
    }
  });
  return problems;
};

/**
 * The line makes or leaves a coverage `listed` whose newly-acquired window no
 * person confirmed: the save then needs `newly_acquired_confirmed` (422
 * otherwise) — a certificate never states the window.
 */
export const lineNeedsWindow = (
  line: Pick<InsuranceCertificateLineValues, "include" | "use_schedule" | "schedule_suggestion">,
  target: CertificateTarget,
): boolean => {
  if (!line.include) return false;
  const existing = target.type === "existing" ? target.coverage : null;
  const schedule =
    line.use_schedule && line.schedule_suggestion
      ? line.schedule_suggestion
      : (existing?.schedule_type ?? null);
  if (schedule !== "listed") return false;
  return !existing?.newly_acquired_confirmed_at;
};

// ── Form ⇄ body ───────────────────────────────────────────────────────────

const scheduleSuggestion = (value: string | null | undefined): "listed" | "all_owned" | "" =>
  value === "listed" || value === "all_owned" ? value : "";

/** The review, prefilled from what was read. Every tracked kind starts ticked, `other` too. */
export const certificateFormDefaults = (
  terms: CertificateTerms,
  coverages: readonly InsurancePolicyRead[] | null,
): InsuranceCertificateFormValues => {
  const lines: InsuranceCertificateLineValues[] = (terms.coverages ?? []).map((line) => ({
    include: isTrackedCoverageKind(line.kind),
    kind: line.kind,
    target: CERTIFICATE_TARGET_AUTO,
    insurer_name: line.insurer_name ?? "",
    naic_number: line.naic_number ?? "",
    policy_number: line.policy_number ?? "",
    effective_from: line.effective_from ?? "",
    effective_to: line.effective_to ?? "",
    limits: Object.entries(line.limits ?? {}).map(([key, value]) => ({ key, value: value ?? "" })),
    deductible: line.deductible ?? "",
    schedule_suggestion:
      line.kind === "auto_liability" ? scheduleSuggestion(line.schedule_type) : "",
    use_schedule: false,
    covers_units: "",
    needs_window: false,
    newly_acquired_days: "",
    newly_acquired_confirmed: false,
  }));

  // The window each line needs with its default target, and the days on file.
  const targets = resolveCertificateTargets(lines, coverages);
  lines.forEach((line, index) => {
    const target = targets[index] ?? { type: "skipped" };
    line.needs_window = lineNeedsWindow(line, target);
    if (target.type === "existing" && target.coverage.newly_acquired_days !== undefined) {
      line.newly_acquired_days = String(target.coverage.newly_acquired_days);
    }
  });

  return { lines, notice: noticeDefaults(terms.producer) };
};

const noticeDefaults = (
  producer: CertificateProducer | null | undefined,
): InsuranceCertificateFormValues["notice"] => ({
  use: Boolean(producer?.email),
  name: producer?.contact_name ?? "",
  company_name: producer?.agency ?? "",
  email: producer?.email ?? "",
  phone: producer?.phone ?? "",
});

const orNull = (value: string): string | null => (value.trim() === "" ? null : value.trim());
const moneyOrNull = (value: string): string | null => {
  const clean = value.replace(/[$,\s]/g, "");
  return clean === "" ? null : clean;
};

const lineToItem = (
  line: InsuranceCertificateLineValues,
  kind: CoverageKind,
  target: CertificateTarget,
): CoverageTermsConfirm => {
  const limits = Object.fromEntries(
    line.limits.flatMap(({ key, value }) => {
      const amount = moneyOrNull(value);
      return amount === null ? [] : [[key, amount]];
    }),
  );
  const days = line.newly_acquired_days.trim() === "" ? null : Number(line.newly_acquired_days);
  return {
    // The coverage the screen showed — sent so the save writes exactly there.
    ...(target.type === "existing" ? { uuid: target.coverage.uuid } : {}),
    // "New coverage" always creates, even where Rooler's rule would match one.
    ...(line.target === CERTIFICATE_TARGET_NEW ? { create_new: true } : {}),
    kind,
    insurer_name: orNull(line.insurer_name),
    naic_number: orNull(line.naic_number),
    policy_number: orNull(line.policy_number),
    effective_from: orNull(line.effective_from),
    effective_to: orNull(line.effective_to),
    // `limits` replaces the coverage's: left out when none is filled in.
    ...(Object.keys(limits).length > 0 ? { limits } : {}),
    deductible: moneyOrNull(line.deductible),
    ...(line.use_schedule && line.schedule_suggestion
      ? { schedule_type: line.schedule_suggestion }
      : {}),
    ...(line.covers_units ? { covers_units: line.covers_units } : {}),
    ...(line.needs_window && line.newly_acquired_confirmed && days !== null
      ? { newly_acquired_days: days, newly_acquired_confirmed: true }
      : {}),
  };
};

/** `POST …/confirm` for a certificate: one item per ticked line, the producer as notice contact. */
export const certificateFormToBody = (
  values: InsuranceCertificateFormValues,
  targets: readonly CertificateTarget[],
): DocumentConfirm => ({
  ...(values.notice.use
    ? {
        notice_contact: {
          name: values.notice.name.trim(),
          company_name: values.notice.company_name.trim(),
          email: values.notice.email.trim(),
          phone: orNull(values.notice.phone),
        },
      }
    : {}),
  // A kind Rooler doesn't keep can't be ticked; the guard keeps the body typed.
  coverages: values.lines.flatMap((line, index) =>
    line.include && isTrackedCoverageKind(line.kind)
      ? [lineToItem(line, line.kind, targets[index] ?? { type: "unknown" })]
      : [],
  ),
});

export type CertificateSaveSummary = { created: string[]; updated: string[] };

/** "Auto liability · Highlander · DC910100-02" — a coverage the save wrote. */
export const confirmedCoverageLabel = (coverage: ConfirmedCoverage): string =>
  [coverageKindLabel(coverage.kind), coverage.insurer_name, coverage.policy_number]
    .filter(Boolean)
    .join(" · ");

/**
 * What the save did, for the result card — the backend's own answer
 * (`confirmed_coverages`, on the confirm response and on the document after),
 * not the screen's prediction.
 */
export const certificateSaveSummary = (
  confirmed: readonly ConfirmedCoverage[] | null | undefined,
): CertificateSaveSummary => {
  const summary: CertificateSaveSummary = { created: [], updated: [] };
  for (const coverage of confirmed ?? []) {
    summary[coverage.action === "created" ? "created" : "updated"].push(
      confirmedCoverageLabel(coverage),
    );
  }
  return summary;
};

/** Ticked lines — the count on the save button and in the toast. */
export const includedLineCount = (values: Pick<InsuranceCertificateFormValues, "lines">): number =>
  values.lines.filter((line) => line.include).length;
