import { z } from "zod";

// Deep import: the `entities/safety` barrel pulls the UI kit and its auth hooks (`next/server`) into vitest graphs.
import { SAFETY_BASICS, type SafetyBasic } from "@/entities/safety/model/basics";
import { InspectionLevel } from "@/shared/api/generated/models";
import type {
  PayRuleInput,
  PayRuleOutput,
  RuleSetPage,
  RuleSetPageDraft,
  RuleSetRead,
  RuleSetSave,
} from "@/shared/api/generated/models";
import { parseIsoDate, toIsoDate } from "@/shared/lib/format";
import { CONTRACT_TYPE_LABELS, CONTRACT_TYPE_VALUES } from "@/shared/schemas";

/**
 * The inspection pay rules form (handoff safety 12 §1): one `RuleSetSave`
 * covering every rule kind (`clean_bonus`, `per_point_rate`, `late_report`,
 * `code_override`, `cap_per_inspection`, `basic_multiplier`). Saving always
 * posts the WHOLE form as a new version — unlike a settings `PUT`, there is no
 * "only what changed" diff here. Amounts are kept as strings so "250.00"
 * round-trips untouched, same convention as `discipline-ladder.ts`.
 *
 * Load → form → save is lossless: a rule's `contract_type: null` ("every type
 * without its own row") is the form's `"all"` scope, and a row the form has no
 * field for rides along unchanged in `otherRules`.
 */

export type ContractType = (typeof CONTRACT_TYPE_VALUES)[number];

/** `contract_type: null` on a rule row — "every contract type without its own row". */
export const ALL_CONTRACT_TYPES = "all" as const;
export const CONTRACT_SCOPE_VALUES = [ALL_CONTRACT_TYPES, ...CONTRACT_TYPE_VALUES] as const;
export type ContractScope = (typeof CONTRACT_SCOPE_VALUES)[number];
export const CONTRACT_SCOPE_LABELS: Record<ContractScope, string> = {
  all: "All types",
  ...CONTRACT_TYPE_LABELS,
};

export const isContractType = (value: unknown): value is ContractType =>
  typeof value === "string" && (CONTRACT_TYPE_VALUES as readonly string[]).includes(value);

export const isContractScope = (value: unknown): value is ContractScope =>
  typeof value === "string" && (CONTRACT_SCOPE_VALUES as readonly string[]).includes(value);

/** A rule's `contract_type` → the form's scope; `undefined` for a value the form doesn't know. */
const scopeOf = (contractType: unknown): ContractScope | undefined =>
  contractType === null || contractType === undefined
    ? ALL_CONTRACT_TYPES
    : isContractType(contractType)
      ? contractType
      : undefined;

const contractTypeOf = (scope: ContractScope): ContractType | null =>
  scope === ALL_CONTRACT_TYPES ? null : scope;

/** Clean-bonus rows the lease switch governs (handoff §"Lease and owner-operator bonus switch"). */
export const LEASE_CONTRACT_TYPES = [
  "lease_operator",
  "lease_owner",
  "owner_operator",
] as const satisfies readonly ContractType[];
type LeaseContractType = (typeof LEASE_CONTRACT_TYPES)[number];

export const isLeaseContractType = (value: ContractScope): value is LeaseContractType =>
  (LEASE_CONTRACT_TYPES as readonly string[]).includes(value);

/** The clean-bonus table rows, always all of them: the lease rows are read-only while the switch is off. */
export const CLEAN_BONUS_ROWS: readonly ContractScope[] = CONTRACT_SCOPE_VALUES;

export const INSPECTION_LEVEL_VALUES = Object.values(InspectionLevel);
export type InspectionLevelValue = (typeof INSPECTION_LEVEL_VALUES)[number];

export const INSPECTION_LEVEL_LABELS: Record<InspectionLevelValue, string> = {
  level_1: "Level 1",
  level_2: "Level 2",
  level_3: "Level 3",
  level_4: "Level 4",
  level_5: "Level 5",
  level_6: "Level 6",
};

export const isInspectionLevel = (value: unknown): value is InspectionLevelValue =>
  typeof value === "string" && (INSPECTION_LEVEL_VALUES as readonly string[]).includes(value);

const CLEAN_DEFINITIONS = ["no_violations", "no_counted_points"] as const;
export type CleanDefinition = (typeof CLEAN_DEFINITIONS)[number];
export const CLEAN_DEFINITION_LABELS: Record<CleanDefinition, string> = {
  no_violations: "No violation still on the record",
  no_counted_points: "No violation adding points",
};
const isCleanDefinition = (value: unknown): value is CleanDefinition =>
  typeof value === "string" && (CLEAN_DEFINITIONS as readonly string[]).includes(value);

const POINTS_BASES = ["severity_plus_oos", "severity_only"] as const;
export type PointsBasis = (typeof POINTS_BASES)[number];
export const POINTS_BASIS_LABELS: Record<PointsBasis, string> = {
  severity_plus_oos: "Severity + 2 when out of service",
  severity_only: "Severity only",
};
const isPointsBasis = (value: unknown): value is PointsBasis =>
  typeof value === "string" && (POINTS_BASES as readonly string[]).includes(value);

const TEAM_BONUSES = ["driving_driver", "both", "split"] as const;
export type TeamBonus = (typeof TEAM_BONUSES)[number];
export const TEAM_BONUS_LABELS: Record<TeamBonus, string> = {
  driving_driver: "The driver who was driving",
  both: "Both drivers",
  split: "Split between both drivers",
};
const isTeamBonus = (value: unknown): value is TeamBonus =>
  typeof value === "string" && (TEAM_BONUSES as readonly string[]).includes(value);

/**
 * BASICs a multiplier row can target (handoff §1 "`basic`: UD, HOS, DF, CS, VM
 * or HM"): `SAFETY_BASICS` minus `CI` (not an inspection BASIC) and `none`
 * (not scored, so no multiplier applies) — filtered, not re-listed, so the
 * canonical order in `entities/safety` still wins.
 */
export const MULTIPLIER_BASICS = SAFETY_BASICS.filter(
  (basic): basic is Exclude<SafetyBasic, "CI" | "none"> => basic !== "CI" && basic !== "none",
);
export type MultiplierBasic = (typeof MULTIPLIER_BASICS)[number];
const isMultiplierBasic = (value: unknown): value is MultiplierBasic =>
  typeof value === "string" && (MULTIPLIER_BASICS as readonly string[]).includes(value);

export type ContractAmounts = Record<ContractScope, string>;
export type CleanBonusAmounts = Record<ContractScope, Record<InspectionLevelValue, string>>;
export type BasicMultipliers = Record<MultiplierBasic, string>;
export type CodeOverrideRow = { contractType: ContractScope; codePrefix: string; amount: string };

export interface RuleSetFormValues {
  effectiveFrom: string;
  cleanDefinition: CleanDefinition;
  levelsWithBonus: InspectionLevelValue[];
  pointsBasis: PointsBasis;
  teamBonus: TeamBonus;
  reportDeadlineHours: number;
  separateLeaseBonus: boolean;
  autoApproveBonus: boolean;
  takeCurrentFmcsaWeights: boolean;
  note: string;
  cleanBonus: CleanBonusAmounts;
  lateReport: ContractAmounts;
  perPointRate: ContractAmounts;
  capPerInspection: ContractAmounts;
  codeOverrides: CodeOverrideRow[];
  basicMultiplier: BasicMultipliers;
  /** Rows the form has no field for (a multiplier per contract type, a kind added later) — re-sent as they came. */
  otherRules: PayRuleInput[];
}

export const emptyContractAmounts = (): ContractAmounts =>
  Object.fromEntries(CONTRACT_SCOPE_VALUES.map((key) => [key, ""])) as ContractAmounts;

export const emptyCleanBonus = (): CleanBonusAmounts =>
  Object.fromEntries(
    CONTRACT_SCOPE_VALUES.map((ct) => [
      ct,
      Object.fromEntries(INSPECTION_LEVEL_VALUES.map((level) => [level, ""])),
    ]),
  ) as CleanBonusAmounts;

export const emptyBasicMultiplier = (): BasicMultipliers =>
  Object.fromEntries(MULTIPLIER_BASICS.map((basic) => [basic, ""])) as BasicMultipliers;

const cloneCleanBonus = (amounts: CleanBonusAmounts): CleanBonusAmounts =>
  Object.fromEntries(
    CONTRACT_SCOPE_VALUES.map((ct) => [ct, { ...amounts[ct] }]),
  ) as CleanBonusAmounts;

/** Any lease/owner-operator contract type already has an amount somewhere. */
export const hasAnyLeaseBonusAmount = (amounts: CleanBonusAmounts): boolean =>
  LEASE_CONTRACT_TYPES.some((ct) =>
    INSPECTION_LEVEL_VALUES.some((level) => amounts[ct][level].trim() !== ""),
  );

/** The company-driver bonus for a level — what lease drivers get while the switch is off. */
const companyBonusFor = (amounts: CleanBonusAmounts, level: InspectionLevelValue): string =>
  [amounts.company_cpm[level], amounts.company_percentage[level], amounts.all[level]].find(
    (value) => value.trim() !== "",
  ) ?? "";

/**
 * Turning `separate_lease_bonus` on with no lease rows yet (handoff §1): the
 * server's draft lease rows when it has some, else each selected level's
 * company-driver amount — never a number the frontend made up. A no-op once a
 * lease amount already exists (never overwrite).
 */
export const withLeaseBonusPrefill = (
  amounts: CleanBonusAmounts,
  levels: InspectionLevelValue[],
  draftCleanBonus?: CleanBonusAmounts | null,
): CleanBonusAmounts => {
  if (hasAnyLeaseBonusAmount(amounts)) return amounts;
  const next = cloneCleanBonus(amounts);
  if (draftCleanBonus && hasAnyLeaseBonusAmount(draftCleanBonus)) {
    LEASE_CONTRACT_TYPES.forEach((ct) => {
      next[ct] = { ...draftCleanBonus[ct] };
    });
    return next;
  }
  LEASE_CONTRACT_TYPES.forEach((ct) => {
    levels.forEach((level) => {
      next[ct][level] = companyBonusFor(amounts, level);
    });
  });
  return next;
};

const laterIsoDate = (a: string, b: string | null | undefined): string => (b && b > a ? b : a);

export const defaultFormValues = (): RuleSetFormValues => ({
  effectiveFrom: toIsoDate(new Date()),
  cleanDefinition: "no_violations",
  levelsWithBonus: ["level_1", "level_2", "level_3"],
  pointsBasis: "severity_plus_oos",
  teamBonus: "driving_driver",
  reportDeadlineHours: 24,
  separateLeaseBonus: false,
  autoApproveBonus: false,
  takeCurrentFmcsaWeights: false,
  note: "",
  cleanBonus: emptyCleanBonus(),
  lateReport: emptyContractAmounts(),
  perPointRate: emptyContractAmounts(),
  capPerInspection: emptyContractAmounts(),
  codeOverrides: [],
  basicMultiplier: emptyBasicMultiplier(),
  otherRules: [],
});

type LooseRule = {
  kind?: unknown;
  contract_type?: unknown;
  inspection_level?: unknown;
  code_prefix?: unknown;
  basic?: unknown;
  amount?: unknown;
  multiplier?: unknown;
};

const textOf = (value: unknown): string =>
  value === null || value === undefined ? "" : String(value);

/** Reads a loosely-typed rule row (a read's `PayRuleOutput`, or a record pulled off the draft) onto the form. */
const applyRuleRow = (values: RuleSetFormValues, rule: LooseRule): void => {
  const amount = textOf(rule.amount);
  const scope = scopeOf(rule.contract_type);
  const keep = () => values.otherRules.push(rule as PayRuleInput);
  switch (rule.kind) {
    case "clean_bonus":
      if (scope && isInspectionLevel(rule.inspection_level)) {
        values.cleanBonus[scope][rule.inspection_level] = amount;
      } else keep();
      return;
    case "per_point_rate":
      if (scope) values.perPointRate[scope] = amount;
      else keep();
      return;
    case "late_report":
      if (scope) values.lateReport[scope] = amount;
      else keep();
      return;
    case "cap_per_inspection":
      if (scope) values.capPerInspection[scope] = amount;
      else keep();
      return;
    case "code_override":
      if (scope && typeof rule.code_prefix === "string" && rule.code_prefix) {
        values.codeOverrides.push({ contractType: scope, codePrefix: rule.code_prefix, amount });
      } else keep();
      return;
    case "basic_multiplier":
      // The form has one multiplier per BASIC (every type); a per-type row rides along untouched.
      if (scope === ALL_CONTRACT_TYPES && isMultiplierBasic(rule.basic)) {
        values.basicMultiplier[rule.basic] = textOf(rule.multiplier);
      } else keep();
      return;
    default:
      keep();
  }
};

/**
 * A saved version's read → the form (the editor is seeded from the latest
 * version, `upcoming ?? active`). The start date defaults to today, or the
 * version's own start when that is later — a new version can't start before it.
 */
export const ruleSetReadToFormValues = (read: RuleSetRead): RuleSetFormValues => {
  const values: RuleSetFormValues = {
    ...defaultFormValues(),
    effectiveFrom: laterIsoDate(toIsoDate(new Date()), read.effective_from),
    cleanDefinition: isCleanDefinition(read.clean_definition)
      ? read.clean_definition
      : "no_violations",
    levelsWithBonus: read.levels_with_bonus.filter(isInspectionLevel),
    pointsBasis: isPointsBasis(read.points_basis) ? read.points_basis : "severity_plus_oos",
    teamBonus: isTeamBonus(read.team_bonus) ? read.team_bonus : "driving_driver",
    reportDeadlineHours: read.report_deadline_hours,
    separateLeaseBonus: read.separate_lease_bonus,
    autoApproveBonus: read.auto_approve_bonus,
  };
  (read.rules as PayRuleOutput[]).forEach((rule) => applyRuleRow(values, rule));
  return values;
};

/**
 * The page's `draft` (`RuleSetPageDraft`, an untyped record — the backend has not
 * pinned its shape in the OpenAPI schema) → the form, before any version is saved.
 * Reads known field names defensively; anything missing or malformed falls back
 * to `defaultFormValues()`. The lease rows come from the draft's own rules.
 */
export const draftToFormValues = (draft: RuleSetPageDraft | undefined): RuleSetFormValues => {
  const base = defaultFormValues();
  if (!draft || typeof draft !== "object") return base;
  const record = draft as Record<string, unknown>;

  const values: RuleSetFormValues = {
    ...base,
    cleanDefinition: isCleanDefinition(record.clean_definition)
      ? record.clean_definition
      : base.cleanDefinition,
    levelsWithBonus: Array.isArray(record.levels_with_bonus)
      ? record.levels_with_bonus.filter(isInspectionLevel)
      : base.levelsWithBonus,
    pointsBasis: isPointsBasis(record.points_basis) ? record.points_basis : base.pointsBasis,
    teamBonus: isTeamBonus(record.team_bonus) ? record.team_bonus : base.teamBonus,
    reportDeadlineHours:
      typeof record.report_deadline_hours === "number"
        ? record.report_deadline_hours
        : base.reportDeadlineHours,
    separateLeaseBonus:
      typeof record.separate_lease_bonus === "boolean"
        ? record.separate_lease_bonus
        : base.separateLeaseBonus,
    autoApproveBonus:
      typeof record.auto_approve_bonus === "boolean"
        ? record.auto_approve_bonus
        : base.autoApproveBonus,
  };
  if (Array.isArray(record.rules)) {
    (record.rules as unknown[])
      .filter((rule): rule is LooseRule => typeof rule === "object" && rule !== null)
      .forEach((rule) => applyRuleRow(values, rule));
  }
  if (values.separateLeaseBonus) {
    values.cleanBonus = withLeaseBonusPrefill(values.cleanBonus, values.levelsWithBonus);
  }
  return values;
};

/** The version a new one must start on or after: the latest saved (`upcoming ?? active`). */
export const latestVersion = (page: Pick<RuleSetPage, "active" | "upcoming">): RuleSetRead | null =>
  page.upcoming ?? page.active ?? null;

/** The editor's starting values: the latest version, else the draft, else the defaults. */
export const seedFormValues = (
  page: Pick<RuleSetPage, "active" | "upcoming" | "draft">,
): RuleSetFormValues => {
  const latest = latestVersion(page);
  if (latest) return ruleSetReadToFormValues(latest);
  return page.draft ? draftToFormValues(page.draft) : defaultFormValues();
};

const trimmed = (value: string) => value.trim() !== "";

/** "25" → "25.00"; anything unparsable is sent as typed (the schema rejects it first). */
const normalizeAmount = (raw: string): string => {
  const value = Number(raw.trim());
  return Number.isFinite(value) ? value.toFixed(2) : raw.trim();
};

/** "0.5" stays "0.5" — the backend reads a plain decimal, not a currency amount. */
const normalizeMultiplier = (raw: string): string => raw.trim();

const AMOUNT_RE = /^\d+(\.\d{1,2})?$/;
const isOptionalAmount = (raw: string) =>
  raw.trim() === "" || (AMOUNT_RE.test(raw.trim()) && Number(raw) >= 0);

const MULTIPLIER_RE = /^(0(\.\d{1,3})?|1(\.0{1,3})?)$/;
const isOptionalMultiplier = (raw: string) => raw.trim() === "" || MULTIPLIER_RE.test(raw.trim());

export interface RuleSetSaveWithPaths {
  body: RuleSetSave;
  /** `body.rules[i]` came from this form field (for a 422 `loc` on `rules[i]`); `null` = no field. */
  rulePaths: (string | null)[];
}

/** The form → the full `POST` body, plus where each rule came from on the form. */
export const formValuesToSaveWithPaths = (values: RuleSetFormValues): RuleSetSaveWithPaths => {
  const rules: PayRuleInput[] = [];
  const rulePaths: (string | null)[] = [];
  const add = (rule: PayRuleInput, path: string | null) => {
    rules.push(rule);
    rulePaths.push(path);
  };

  CLEAN_BONUS_ROWS.forEach((ct) => {
    values.levelsWithBonus.forEach((level) => {
      const amount = values.cleanBonus[ct][level];
      if (!trimmed(amount)) return;
      // A lease row stays as saved while the switch is off (read-only, not validated) — skip one that can't be sent.
      if (isLeaseContractType(ct) && !values.separateLeaseBonus && !isOptionalAmount(amount))
        return;
      add(
        {
          kind: "clean_bonus",
          contract_type: contractTypeOf(ct),
          inspection_level: level,
          amount: normalizeAmount(amount),
        },
        `cleanBonus.${ct}.${level}`,
      );
    });
  });

  const perScope = (
    kind: "late_report" | "per_point_rate" | "cap_per_inspection",
    field: "lateReport" | "perPointRate" | "capPerInspection",
  ) => {
    const amounts = values[field];
    CONTRACT_SCOPE_VALUES.forEach((ct) => {
      const amount = amounts[ct];
      if (trimmed(amount)) {
        add(
          { kind, contract_type: contractTypeOf(ct), amount: normalizeAmount(amount) },
          `${field}.${ct}`,
        );
      }
    });
  };
  perScope("late_report", "lateReport");
  perScope("per_point_rate", "perPointRate");
  perScope("cap_per_inspection", "capPerInspection");

  values.codeOverrides.forEach((row, index) => {
    if (trimmed(row.codePrefix) && trimmed(row.amount)) {
      add(
        {
          kind: "code_override",
          contract_type: contractTypeOf(row.contractType),
          code_prefix: row.codePrefix.trim(),
          amount: normalizeAmount(row.amount),
        },
        `codeOverrides.${index}.amount`,
      );
    }
  });

  MULTIPLIER_BASICS.forEach((basic) => {
    const multiplier = values.basicMultiplier[basic];
    if (trimmed(multiplier)) {
      add(
        {
          kind: "basic_multiplier",
          contract_type: null,
          basic,
          multiplier: normalizeMultiplier(multiplier),
        },
        `basicMultiplier.${basic}`,
      );
    }
  });

  values.otherRules.forEach((rule) => add(rule, null));

  return {
    body: {
      effective_from: values.effectiveFrom || undefined,
      clean_definition: values.cleanDefinition,
      levels_with_bonus: values.levelsWithBonus,
      points_basis: values.pointsBasis,
      team_bonus: values.teamBonus,
      report_deadline_hours: values.reportDeadlineHours,
      separate_lease_bonus: values.separateLeaseBonus,
      auto_approve_bonus: values.autoApproveBonus,
      take_current_fmcsa_weights: values.takeCurrentFmcsaWeights,
      note: trimmed(values.note) ? values.note.trim() : null,
      rules,
    },
    rulePaths,
  };
};

/** The form → the full `POST` body (also the preview's `rules`). Always the WHOLE rule set. */
export const formValuesToSave = (values: RuleSetFormValues): RuleSetSave =>
  formValuesToSaveWithPaths(values).body;

/** The earliest start a new version may take: the latest saved version's start. */
export type StartFloor = { effectiveFrom: string; version: number };

export const startFloorOf = (read: RuleSetRead | null | undefined): StartFloor | null =>
  read ? { effectiveFrom: read.effective_from, version: read.version } : null;

const dayFormatter = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
});

/** "2026-11-01" → "Nov 1, 2026" — the server's own way of writing the start in its 422. */
export const formatStartDay = (isoDate: string): string => {
  const date = parseIsoDate(isoDate);
  return date ? dayFormatter.format(date) : isoDate;
};

/** Same words as the server's 422. */
export const startTooEarlyMessage = (floor: StartFloor): string =>
  `Start on or after ${formatStartDay(floor.effectiveFrom)}, when version ${floor.version} starts.`;

export const buildRuleSetFormSchema = (floor: StartFloor | null = null) =>
  z
    .object({
      effectiveFrom: z.string().min(1, "Choose a start date."),
      cleanDefinition: z.enum(CLEAN_DEFINITIONS),
      levelsWithBonus: z.array(z.enum(INSPECTION_LEVEL_VALUES)),
      pointsBasis: z.enum(POINTS_BASES),
      teamBonus: z.enum(TEAM_BONUSES),
      reportDeadlineHours: z
        .number({ error: "Enter the report deadline." })
        .int("Whole hours only.")
        .min(1, "At least 1 hour.")
        .max(720, "At most 720 hours."),
      separateLeaseBonus: z.boolean(),
      autoApproveBonus: z.boolean(),
      takeCurrentFmcsaWeights: z.boolean(),
      note: z.string(),
      cleanBonus: z.record(
        z.enum(CONTRACT_SCOPE_VALUES),
        z.record(z.enum(INSPECTION_LEVEL_VALUES), z.string()),
      ),
      lateReport: z.record(z.enum(CONTRACT_SCOPE_VALUES), z.string()),
      perPointRate: z.record(z.enum(CONTRACT_SCOPE_VALUES), z.string()),
      capPerInspection: z.record(z.enum(CONTRACT_SCOPE_VALUES), z.string()),
      codeOverrides: z.array(
        z.object({
          contractType: z.enum(CONTRACT_SCOPE_VALUES),
          codePrefix: z.string(),
          amount: z.string(),
        }),
      ),
      basicMultiplier: z.record(z.enum(MULTIPLIER_BASICS), z.string()),
      otherRules: z.array(z.custom<PayRuleInput>()),
    })
    .superRefine((values, ctx) => {
      if (floor && values.effectiveFrom && values.effectiveFrom < floor.effectiveFrom) {
        ctx.addIssue({
          code: "custom",
          path: ["effectiveFrom"],
          message: startTooEarlyMessage(floor),
        });
      }
      CLEAN_BONUS_ROWS.forEach((ct) => {
        if (isLeaseContractType(ct) && !values.separateLeaseBonus) return;
        values.levelsWithBonus.forEach((level) => {
          const amount = values.cleanBonus[ct]?.[level] ?? "";
          if (isOptionalAmount(amount)) return;
          ctx.addIssue({
            code: "custom",
            path: ["cleanBonus", ct, level],
            message: `Enter the ${CONTRACT_SCOPE_LABELS[ct]} bonus for ${INSPECTION_LEVEL_LABELS[level]} in dollars, or leave it empty.`,
          });
        });
      });
      CONTRACT_SCOPE_VALUES.forEach((ct) => {
        if (!isOptionalAmount(values.lateReport[ct] ?? "")) {
          ctx.addIssue({
            code: "custom",
            path: ["lateReport", ct],
            message: `Enter the late-report charge for ${CONTRACT_SCOPE_LABELS[ct]} in dollars, or leave it empty.`,
          });
        }
        if (!isOptionalAmount(values.perPointRate[ct] ?? "")) {
          ctx.addIssue({
            code: "custom",
            path: ["perPointRate", ct],
            message: `Enter the rate per point for ${CONTRACT_SCOPE_LABELS[ct]} in dollars, or leave it empty.`,
          });
        }
        if (!isOptionalAmount(values.capPerInspection[ct] ?? "")) {
          ctx.addIssue({
            code: "custom",
            path: ["capPerInspection", ct],
            message: `Enter the cap for ${CONTRACT_SCOPE_LABELS[ct]} in dollars, or leave it empty.`,
          });
        }
      });
      values.codeOverrides.forEach((row, index) => {
        const hasPrefix = trimmed(row.codePrefix);
        const hasAmount = trimmed(row.amount);
        if (!hasPrefix && !hasAmount) return;
        if (!hasPrefix) {
          ctx.addIssue({
            code: "custom",
            path: ["codeOverrides", index, "codePrefix"],
            message: `Row ${index + 1}: enter the violation code (at least the section, like 393.9).`,
          });
        }
        if (!hasAmount || !isOptionalAmount(row.amount)) {
          ctx.addIssue({
            code: "custom",
            path: ["codeOverrides", index, "amount"],
            message: `Row ${index + 1}: enter the flat amount in dollars.`,
          });
        }
      });
      MULTIPLIER_BASICS.forEach((basic) => {
        if (!isOptionalMultiplier(values.basicMultiplier[basic] ?? "")) {
          ctx.addIssue({
            code: "custom",
            path: ["basicMultiplier", basic],
            message: `${basic}: enter a multiplier from 0 to 1 (0 = nothing, 1 = full), or leave it empty.`,
          });
        }
      });
    });

/** The schema without a start floor (before the first version). */
export const ruleSetFormSchema = buildRuleSetFormSchema();

/** Top-level `RuleSetSave` fields → the form field a 422 `loc` points at. */
const BODY_FIELD_PATHS: Record<string, string> = {
  effective_from: "effectiveFrom",
  clean_definition: "cleanDefinition",
  levels_with_bonus: "levelsWithBonus",
  points_basis: "pointsBasis",
  team_bonus: "teamBonus",
  report_deadline_hours: "reportDeadlineHours",
  separate_lease_bonus: "separateLeaseBonus",
  auto_approve_bonus: "autoApproveBonus",
  note: "note",
};

/** A code-override rule's own fields → its row's inputs. */
const CODE_OVERRIDE_FIELDS: Record<string, string> = {
  code_prefix: "codePrefix",
  contract_type: "contractType",
  amount: "amount",
};

export interface RuleSetSaveError {
  /** Messages a 422 `loc` could be pinned to a form field. */
  fields: { path: string; message: string }[];
  /** The message shown by the Save bar: the first one no field could take, else the first field's. */
  root: string | null;
}

const fieldPathOfLoc = (loc: unknown[], rulePaths: (string | null)[]): string | null => {
  const [where, field, index, subfield] = loc;
  if (where !== "body") return null;
  if (field === "rules" && typeof index === "number") {
    const path = rulePaths[index] ?? null;
    if (
      path &&
      path.startsWith("codeOverrides.") &&
      typeof subfield === "string" &&
      CODE_OVERRIDE_FIELDS[subfield]
    ) {
      return path.replace(/\.amount$/, `.${CODE_OVERRIDE_FIELDS[subfield]}`);
    }
    return path;
  }
  return typeof field === "string" ? (BODY_FIELD_PATHS[field] ?? null) : null;
};

/**
 * A failed save's 422 → field messages (FastAPI's list, each `loc` mapped onto
 * the form through `rulePaths`) and the sentence for the Save bar (a business
 * 422's string `detail`). `null` for anything but a 422.
 */
export const readRuleSetSaveError = (
  error: unknown,
  rulePaths: (string | null)[] = [],
): RuleSetSaveError | null => {
  const response = responseOf(error);
  if (response?.status !== 422) return null;
  const detail = (response.data as { detail?: unknown } | undefined)?.detail;
  if (typeof detail === "string" && detail.trim()) return { fields: [], root: detail };
  if (!Array.isArray(detail)) return null;
  const fields: RuleSetSaveError["fields"] = [];
  let unplaced: string | null = null;
  for (const item of detail as unknown[]) {
    if (typeof item !== "object" || item === null) continue;
    const { msg, loc } = item as { msg?: unknown; loc?: unknown };
    if (typeof msg !== "string") continue;
    const path = Array.isArray(loc) ? fieldPathOfLoc(loc, rulePaths) : null;
    if (path) fields.push({ path, message: msg });
    else unplaced ??= msg;
  }
  const root = unplaced ?? fields[0]?.message ?? null;
  return root ? { fields, root } : null;
};

type ResponseLike = { status?: number; data?: unknown };

const responseOf = (error: unknown): ResponseLike | undefined => {
  if (typeof error !== "object" || error === null) return undefined;
  const direct = (error as { response?: ResponseLike }).response;
  if (direct && typeof direct === "object") return direct;
  const original = (error as { originalError?: unknown }).originalError;
  return original && original !== error ? responseOf(original) : undefined;
};

/** What a version's badge says: a saved version that hasn't started yet is "Upcoming", never "Active". */
export type VersionState = "active" | "upcoming" | "superseded";

export const versionStateOf = (
  read: Pick<RuleSetRead, "status" | "effective_from">,
  today: string,
): VersionState =>
  read.status === "superseded" ? "superseded" : read.effective_from > today ? "upcoming" : "active";

export const VERSION_STATE_LABELS: Record<VersionState, string> = {
  active: "Active",
  upcoming: "Upcoming",
  superseded: "Superseded",
};

/**
 * The summary cards: the version in effect today, and the one that starts later.
 * `active` is "the latest, if it starts later" when nothing is in effect yet —
 * that one is shown as upcoming, never as in effect.
 */
export const summaryVersionsOf = (
  page: Pick<RuleSetPage, "active" | "upcoming">,
  today: string,
): { inEffect: RuleSetRead | null; upcoming: RuleSetRead | null } => {
  const active = page.active ?? null;
  const activeIsFuture = active ? active.effective_from > today : false;
  return {
    inEffect: active && !activeIsFuture ? active : null,
    upcoming: page.upcoming ?? (activeIsFuture ? active : null),
  };
};
