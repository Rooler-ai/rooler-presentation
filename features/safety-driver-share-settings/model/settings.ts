import { z } from "zod";

import type {
  ContractType,
  DamageShareRead,
  DamageShareUpdate,
  ShareRuleInput,
  ShareRuleOutput,
} from "@/shared/api/generated/models";
import {
  CLAIM_SHARED_FAULT_MAX_PERCENT,
  CLAIM_SHARED_FAULT_MIN_PERCENT,
  CONTRACT_TYPE_VALUES,
} from "@/shared/schemas";

/**
 * Administration › Safety › Driver's share (handoff safety 12 §3,
 * `GET/PUT /settings/safety/damage-share`): the rules that split a company's
 * damage cost with the driver, the default deductibles used until a policy is
 * on file, the cap per incident by contract type, and the driver's default
 * part of a shared fault — the same 1–99 range as Claim settings' own copy of
 * the field (`@/shared/schemas`'s `CLAIM_SHARED_FAULT_*` bounds), saved here
 * as this screen's own value. Money stays text so "2500.00" round-trips
 * untouched; `rules` always replaces the whole list on save (the backend's
 * own wording).
 */

// ── Coverage kinds (`ShareRuleInput`/`OutputCoverageKind`) ──────────────────

export const SHARE_COVERAGE_KIND_VALUES = [
  "auto_liability",
  "physical_damage_truck",
  "physical_damage_trailer",
  "cargo",
  "trailer_interchange",
] as const;
export type ShareCoverageKind = (typeof SHARE_COVERAGE_KIND_VALUES)[number];

export const SHARE_COVERAGE_KIND_LABELS: Record<ShareCoverageKind, string> = {
  auto_liability: "Auto liability",
  physical_damage_truck: "Physical damage — truck",
  physical_damage_trailer: "Physical damage — trailer",
  cargo: "Cargo",
  trailer_interchange: "Trailer interchange",
};

export const CAP_KIND_VALUES = ["deductible", "fixed"] as const;
export type CapKind = (typeof CAP_KIND_VALUES)[number];

export const CAP_KIND_LABELS: Record<CapKind, string> = {
  deductible: "The coverage's deductible",
  fixed: "A fixed amount",
};

/** `ShareRuleInput.share_percent` is 0–100: 0 = the driver pays nothing under that rule. */
export const SHARE_PERCENT_MIN = 0;
export const SHARE_PERCENT_MAX = 100;
/** `shared_fault_share_percent` — same bounds as Claim settings' copy of the field. */
export const SHARED_FAULT_MIN_PERCENT = CLAIM_SHARED_FAULT_MIN_PERCENT;
export const SHARED_FAULT_MAX_PERCENT = CLAIM_SHARED_FAULT_MAX_PERCENT;

const AMOUNT_RE = /^\d+(\.\d{1,2})?$/;

const isAmount = (raw: string) => {
  const amount = raw.trim();
  return AMOUNT_RE.test(amount) && Number(amount) > 0;
};

/** "25" → "25.00"; anything unparsable is sent as typed (the schema already rejected it). */
const normalizeAmount = (raw: string): string => {
  const value = Number(raw.trim());
  return Number.isFinite(value) ? value.toFixed(2) : raw.trim();
};

// ── Rules ────────────────────────────────────────────────────────────────

export type ShareRuleFormRow = {
  /** `null` = every contract type. */
  contractType: ContractType | null;
  /** `null` = every coverage. */
  coverageKind: ShareCoverageKind | null;
  capKind: CapKind;
  /** Only read/sent while `capKind` is "fixed". */
  fixedCap: string;
  sharePercent: number;
};

export const emptyShareRuleRow = (): ShareRuleFormRow => ({
  contractType: null,
  coverageKind: null,
  capKind: "deductible",
  fixedCap: "",
  sharePercent: 100,
});

const ruleToFormRow = (rule: ShareRuleOutput): ShareRuleFormRow => ({
  contractType: rule.contract_type ?? null,
  coverageKind: (rule.coverage_kind as ShareCoverageKind | null | undefined) ?? null,
  capKind: (rule.cap_kind as CapKind | undefined) ?? "deductible",
  fixedCap: rule.fixed_cap !== null && rule.fixed_cap !== undefined ? String(rule.fixed_cap) : "",
  sharePercent: rule.share_percent ?? 100,
});

const ruleRowToBody = (row: ShareRuleFormRow): ShareRuleInput => ({
  contract_type: row.contractType,
  coverage_kind: row.coverageKind,
  cap_kind: row.capKind,
  fixed_cap: row.capKind === "fixed" ? normalizeAmount(row.fixedCap) : null,
  share_percent: row.sharePercent,
});

const sameRule = (a: ShareRuleInput, b: ShareRuleInput) =>
  (a.contract_type ?? null) === (b.contract_type ?? null) &&
  (a.coverage_kind ?? null) === (b.coverage_kind ?? null) &&
  (a.cap_kind ?? null) === (b.cap_kind ?? null) &&
  String(a.fixed_cap ?? "") === String(b.fixed_cap ?? "") &&
  (a.share_percent ?? null) === (b.share_percent ?? null);

const sameRules = (a: ShareRuleInput[], b: ShareRuleInput[]) =>
  a.length === b.length && a.every((rule, index) => sameRule(rule, b[index]!));

// ── Money maps (default deductibles / incident cap by contract type) ───────

export type DeductiblesForm = Record<ShareCoverageKind, string>;
export type IncidentCapForm = Record<ContractType, string>;

export const emptyDeductibles = (): DeductiblesForm =>
  Object.fromEntries(SHARE_COVERAGE_KIND_VALUES.map((key) => [key, ""])) as DeductiblesForm;

export const emptyIncidentCap = (): IncidentCapForm =>
  Object.fromEntries(CONTRACT_TYPE_VALUES.map((key) => [key, ""])) as IncidentCapForm;

const moneyMapToForm = <K extends string>(
  keys: readonly K[],
  read: Record<string, string> | null | undefined,
): Record<K, string> => {
  const form = Object.fromEntries(keys.map((key) => [key, ""])) as Record<K, string>;
  if (!read) return form;
  for (const key of keys) {
    const value = read[key];
    if (value !== undefined && value !== null) form[key] = String(value);
  }
  return form;
};

/**
 * Only the keys that changed, each a 2-decimal string. `allowClear` (the
 * incident cap) sends `null` for a key cleared back to empty; the default
 * deductibles can't be unset through this endpoint, so a cleared one is left
 * out of the diff entirely (the schema requires them non-empty, so this only
 * matters while the form is mid-edit).
 */
const diffMoneyMap = <K extends string>(
  keys: readonly K[],
  current: Record<K, string>,
  loaded: Record<K, string>,
  allowClear: boolean,
): Partial<Record<K, string | null>> => {
  const diff: Partial<Record<K, string | null>> = {};
  for (const key of keys) {
    const value = (current[key] ?? "").trim();
    const was = (loaded[key] ?? "").trim();
    if (value === was) continue;
    if (value === "") {
      if (allowClear) diff[key] = null;
      continue;
    }
    diff[key] = normalizeAmount(value);
  }
  return diff;
};

// ── The form ────────────────────────────────────────────────────────────

const rangeMessage = (min: number, max: number) => `Enter a whole number from ${min} to ${max}.`;

export const driverShareSettingsFormSchema = z
  .object({
    rules: z.array(
      z.object({
        contractType: z.enum(CONTRACT_TYPE_VALUES).nullable(),
        coverageKind: z.enum(SHARE_COVERAGE_KIND_VALUES).nullable(),
        capKind: z.enum(CAP_KIND_VALUES),
        fixedCap: z.string(),
        sharePercent: z
          .number({ error: rangeMessage(SHARE_PERCENT_MIN, SHARE_PERCENT_MAX) })
          .int(rangeMessage(SHARE_PERCENT_MIN, SHARE_PERCENT_MAX))
          .min(SHARE_PERCENT_MIN, rangeMessage(SHARE_PERCENT_MIN, SHARE_PERCENT_MAX))
          .max(SHARE_PERCENT_MAX, rangeMessage(SHARE_PERCENT_MIN, SHARE_PERCENT_MAX)),
      }),
    ),
    /** Every coverage key present; a fallback used until a policy's deductible is known. */
    defaultDeductibles: z.record(z.enum(SHARE_COVERAGE_KIND_VALUES), z.string()),
    /** Every contract-type key present; `""` = no cap for that type. */
    incidentCapByContractType: z.record(z.enum(CONTRACT_TYPE_VALUES), z.string()),
    sharedFaultSharePercent: z
      .number({ error: rangeMessage(SHARED_FAULT_MIN_PERCENT, SHARED_FAULT_MAX_PERCENT) })
      .int(rangeMessage(SHARED_FAULT_MIN_PERCENT, SHARED_FAULT_MAX_PERCENT))
      .min(
        SHARED_FAULT_MIN_PERCENT,
        rangeMessage(SHARED_FAULT_MIN_PERCENT, SHARED_FAULT_MAX_PERCENT),
      )
      .max(
        SHARED_FAULT_MAX_PERCENT,
        rangeMessage(SHARED_FAULT_MIN_PERCENT, SHARED_FAULT_MAX_PERCENT),
      ),
  })
  .superRefine((values, ctx) => {
    // One rule per (contract type, coverage) pair: the most specific rule wins,
    // so two rules for the same pair would leave the outcome to list order.
    const seen = new Set<string>();
    values.rules.forEach((rule, index) => {
      const key = `${rule.contractType ?? "*"}|${rule.coverageKind ?? "*"}`;
      if (seen.has(key)) {
        ctx.addIssue({
          code: "custom",
          path: ["rules", index, "coverageKind"],
          message: "Another rule already covers this contract type and coverage — keep one.",
        });
      } else {
        seen.add(key);
      }
    });
    values.rules.forEach((rule, index) => {
      if (rule.capKind === "fixed" && !isAmount(rule.fixedCap)) {
        ctx.addIssue({
          code: "custom",
          path: ["rules", index, "fixedCap"],
          message: "Enter an amount above $0.",
        });
      }
    });
    SHARE_COVERAGE_KIND_VALUES.forEach((key) => {
      const value = values.defaultDeductibles[key] ?? "";
      if (isAmount(value)) return;
      ctx.addIssue({
        code: "custom",
        path: ["defaultDeductibles", key],
        message: "Enter an amount above $0.",
      });
    });
    CONTRACT_TYPE_VALUES.forEach((key) => {
      const value = values.incidentCapByContractType[key] ?? "";
      if (value.trim() === "" || isAmount(value)) return;
      ctx.addIssue({
        code: "custom",
        path: ["incidentCapByContractType", key],
        message: "Enter an amount above $0, or leave it empty.",
      });
    });
  });

export type DriverShareSettingsFormValues = z.infer<typeof driverShareSettingsFormSchema>;

/** A read → the form. */
export const driverShareSettingsToFormValues = (
  settings: DamageShareRead,
): DriverShareSettingsFormValues => ({
  rules: settings.rules.map(ruleToFormRow),
  defaultDeductibles: moneyMapToForm(SHARE_COVERAGE_KIND_VALUES, settings.default_deductibles),
  incidentCapByContractType: moneyMapToForm(
    CONTRACT_TYPE_VALUES,
    settings.incident_cap_by_contract_type,
  ),
  sharedFaultSharePercent: settings.shared_fault_share_percent,
});

/**
 * The PUT body: only what changed against the loaded settings. `rules` goes
 * out whole when any row differs (the backend replaces the list); the two
 * money maps go out with only their changed keys (`{}` = nothing to save).
 */
export const driverShareFormValuesToBody = (
  values: DriverShareSettingsFormValues,
  loaded: DamageShareRead,
): DamageShareUpdate => {
  const body: DamageShareUpdate = {};

  const rules = values.rules.map(ruleRowToBody);
  const loadedRules = loaded.rules.map((rule) => ruleRowToBody(ruleToFormRow(rule)));
  if (!sameRules(rules, loadedRules)) body.rules = rules;

  const loadedDeductibles = moneyMapToForm(SHARE_COVERAGE_KIND_VALUES, loaded.default_deductibles);
  const deductiblesDiff = diffMoneyMap(
    SHARE_COVERAGE_KIND_VALUES,
    values.defaultDeductibles,
    loadedDeductibles,
    false,
  );
  if (Object.keys(deductiblesDiff).length > 0) {
    body.default_deductibles = deductiblesDiff as DamageShareUpdate["default_deductibles"];
  }

  const loadedCap = moneyMapToForm(CONTRACT_TYPE_VALUES, loaded.incident_cap_by_contract_type);
  const capDiff = diffMoneyMap(
    CONTRACT_TYPE_VALUES,
    values.incidentCapByContractType,
    loadedCap,
    true,
  );
  if (Object.keys(capDiff).length > 0) {
    body.incident_cap_by_contract_type =
      capDiff as DamageShareUpdate["incident_cap_by_contract_type"];
  }

  if (values.sharedFaultSharePercent !== loaded.shared_fault_share_percent) {
    body.shared_fault_share_percent = values.sharedFaultSharePercent;
  }

  return body;
};

type ResponseLike = { status?: number; data?: unknown };

/** The axios response behind an error (raw axios error, or an app error's `originalError`). */
const responseOf = (error: unknown): ResponseLike | undefined => {
  if (typeof error !== "object" || error === null) return undefined;
  const direct = (error as { response?: ResponseLike }).response;
  if (direct && typeof direct === "object") return direct;
  const original = (error as { originalError?: unknown }).originalError;
  return original && original !== error ? responseOf(original) : undefined;
};

/** A save's 422 message and the form path it lands on (`null` = the form as a whole). */
export type DriverShareSaveError = { path: string | null; message: string };

const RULE_FIELD_FOR_API: Record<string, keyof ShareRuleFormRow> = {
  contract_type: "contractType",
  coverage_kind: "coverageKind",
  cap_kind: "capKind",
  fixed_cap: "fixedCap",
  share_percent: "sharePercent",
};

const isOneOf = <K extends string>(keys: readonly K[], value: unknown): value is K =>
  typeof value === "string" && (keys as readonly string[]).includes(value);

/**
 * A FastAPI `loc` → the form path that renders it: a rule's field
 * (`rules.2.sharePercent`), the rule itself when no field is named (its first
 * select), the rules list, one default deductible / incident cap key, or the
 * shared fault percent. `null` when nothing on the form shows it.
 */
const pathForLoc = (loc: readonly unknown[]): string | null => {
  const parts = loc[0] === "body" ? loc.slice(1) : loc;
  const [head, second, third] = parts;
  if (head === "rules") {
    if (typeof second !== "number") return "rules";
    const field = typeof third === "string" ? RULE_FIELD_FOR_API[third] : undefined;
    return `rules.${second}.${field ?? "contractType"}`;
  }
  if (head === "default_deductibles") {
    return isOneOf(SHARE_COVERAGE_KIND_VALUES, second) ? `defaultDeductibles.${second}` : null;
  }
  if (head === "incident_cap_by_contract_type") {
    return isOneOf(CONTRACT_TYPE_VALUES, second) ? `incidentCapByContractType.${second}` : null;
  }
  if (head === "shared_fault_share_percent") return "sharedFaultSharePercent";
  return null;
};

/**
 * A failed save's 422 as messages on the form's fields: FastAPI's
 * `detail: [{loc, msg}]` lands where its `loc` points (`pathForLoc`), anything
 * else — a string `detail`, a `loc` the form has no place for — on the form
 * (`path: null`). `null` = not a 422; `[]` = a 422 with nothing readable.
 */
export const readDriverShareSaveErrors = (error: unknown): DriverShareSaveError[] | null => {
  const response = responseOf(error);
  if (response?.status !== 422) return null;
  const detail = (response.data as { detail?: unknown } | undefined)?.detail;
  if (typeof detail === "string" && detail.trim()) return [{ path: null, message: detail }];
  if (!Array.isArray(detail)) return [];
  return detail.flatMap((item): DriverShareSaveError[] => {
    if (typeof item !== "object" || item === null) return [];
    const { loc, msg } = item as { loc?: unknown; msg?: unknown };
    if (typeof msg !== "string") return [];
    return [{ path: Array.isArray(loc) ? pathForLoc(loc) : null, message: msg }];
  });
};
