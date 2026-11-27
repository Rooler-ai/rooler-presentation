import type {
  ComplianceSettingsRead,
  ComplianceSettingsUpdate,
} from "@/shared/api/generated/models";
import {
  COMPLIANCE_OPERATION_TYPE_VALUES,
  type ComplianceOperationType,
  type ComplianceSettingsFormValues,
} from "@/shared/schemas";

/**
 * The Compliance rules page (`GET` / `PUT /compliance/settings`): the server's
 * settings ↔ the form, and the partial PUT body. The schema lives in
 * `shared/schemas/compliance-settings-form.schema.ts`.
 */

/**
 * 49 CFR 387.9 minimum public liability per operation type — what an empty
 * `insurance_minimum` means. The read model doesn't send it; mirrors the
 * backend's `INSURANCE_MINIMUMS` (app/db/models/safety/enums.py).
 */
export const FEDERAL_INSURANCE_MINIMUMS: Record<ComplianceOperationType, number> = {
  general_freight: 750_000,
  oil_or_hazmat: 1_000_000,
  hazmat_high_risk: 5_000_000,
};

const isOperationType = (value: unknown): value is ComplianceOperationType =>
  COMPLIANCE_OPERATION_TYPE_VALUES.includes(value as ComplianceOperationType);

const asText = (value: unknown): string =>
  typeof value === "number" || typeof value === "string" ? String(value) : "";

/** `"1000000.00"` → `"1000000"`, `"1500.50"` stays; anything not a number → as-is. */
const trimAmount = (raw: string): string => {
  const amount = Number(raw);
  return raw.trim() !== "" && Number.isFinite(amount) ? String(amount) : raw;
};

/** The server's settings → the form (rows that aren't `{year, drug, alcohol}` read as blanks). */
export const settingsToFormValues = (
  settings: ComplianceSettingsRead,
): ComplianceSettingsFormValues => ({
  enforce_dispatch_blocks: settings.enforce_dispatch_blocks ?? false,
  operation_type: isOperationType(settings.operation_type)
    ? settings.operation_type
    : "general_freight",
  insurance_minimum: trimAmount(settings.insurance_minimum ?? ""),
  random_rates: (settings.random_rates ?? []).map((row) => {
    const record = (typeof row === "object" && row !== null ? row : {}) as Record<string, unknown>;
    return {
      year: asText(record.year),
      drug: asText(record.drug),
      alcohol: asText(record.alcohol),
    };
  }),
});

type RateRow = ComplianceSettingsFormValues["random_rates"][number];

const sameRates = (a: readonly RateRow[], b: readonly RateRow[]) =>
  a.length === b.length &&
  a.every(
    (row, index) =>
      row.year.trim() === b[index]?.year.trim() &&
      Number(row.drug) === Number(b[index]?.drug) &&
      Number(row.alcohol) === Number(b[index]?.alcohol),
  );

const sameAmount = (a: string, b: string) =>
  a.trim() === "" || b.trim() === "" ? a.trim() === b.trim() : Number(a) === Number(b);

/**
 * The PUT body: only the fields that differ from what the form was seeded with
 * (it is a partial update despite the verb). An emptied insurance minimum is
 * `null`, back to the federal minimum; rates go as numbers, sorted by year.
 */
export const settingsUpdateBody = (
  values: ComplianceSettingsFormValues,
  initial: ComplianceSettingsFormValues,
): ComplianceSettingsUpdate => {
  const body: ComplianceSettingsUpdate = {};
  if (values.enforce_dispatch_blocks !== initial.enforce_dispatch_blocks) {
    body.enforce_dispatch_blocks = values.enforce_dispatch_blocks;
  }
  if (values.operation_type !== initial.operation_type) {
    body.operation_type = values.operation_type;
  }
  if (!sameAmount(values.insurance_minimum, initial.insurance_minimum)) {
    const amount = values.insurance_minimum.trim();
    body.insurance_minimum = amount === "" ? null : amount;
  }
  if (!sameRates(values.random_rates, initial.random_rates)) {
    body.random_rates = values.random_rates
      .map((row) => ({
        year: Number(row.year),
        drug: Number(row.drug),
        alcohol: Number(row.alcohol),
      }))
      .sort((a, b) => a.year - b.year);
  }
  return body;
};

/**
 * The row "Add a year" appends: the year after the latest listed (this year
 * when none), prefilled with the latest row's rates (FMCSA's 50 % / 10 % when none).
 */
export const nextRateRow = (rows: readonly RateRow[], thisYear: number): RateRow => {
  const years = rows.map((row) => Number(row.year)).filter((year) => Number.isInteger(year));
  if (years.length === 0) return { year: String(thisYear), drug: "50", alcohol: "10" };
  const latest = Math.max(...years);
  const source = rows.find((row) => Number(row.year) === latest);
  return {
    year: String(latest + 1),
    drug: source?.drug ?? "50",
    alcohol: source?.alcohol ?? "10",
  };
};

/** `750000` → "$750,000". */
export const formatUsd = (amount: number): string =>
  new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 2,
    minimumFractionDigits: 0,
  }).format(amount);
