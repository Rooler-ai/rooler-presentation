import type { FieldNamesMarkedBoolean } from "react-hook-form";

import type {
  PipelineSettingsRead,
  PipelineSettingsSave,
  StepSetting,
} from "@/shared/api/generated/models";
import type { HiringPipelineSettingsFormValues } from "@/shared/schemas";

import { OPEN_HIRING_STAGES } from "@/entities/hr-pipeline";

import {
  AI_NOTE_KEYS,
  DEFAULT_INSURANCE,
  DEFAULT_POSITION_TYPE,
  DEFAULT_RULES,
  DEFAULT_STAGE_TIME_LIMITS,
  isHiringPositionType,
  MVR_LIMIT_KEYS,
} from "../model/constants";
import type { HiringSettingsRead } from "../model/types";

type Loose = Record<string, unknown>;

const isObject = (value: unknown): value is Loose =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const objectOf = (value: unknown): Loose => (isObject(value) ? value : {});

const numberOr = (value: unknown, fallback: number): number =>
  typeof value === "number" && Number.isFinite(value) ? value : fallback;

const boolOr = (value: unknown, fallback: boolean): boolean =>
  typeof value === "boolean" ? value : fallback;

const oneOf = <T extends string>(value: unknown, allowed: readonly T[], fallback: T): T =>
  allowed.includes(value as T) ? (value as T) : fallback;

/**
 * The generated read with its loose documents typed. The backend always returns
 * every key (defaults merged in), so this is a cast; the mappers below still
 * fall back to the defaults key by key.
 */
export const asHiringSettingsRead = (read: PipelineSettingsRead): HiringSettingsRead =>
  read as unknown as HiringSettingsRead;

const stepsToForm = (steps: readonly StepSetting[]): HiringPipelineSettingsFormValues["steps"] =>
  [...steps]
    .map((step, index) => ({ step, index }))
    // Missing orders keep the backend's array order.
    .sort((a, b) => (a.step.order ?? a.index + 1) - (b.step.order ?? b.index + 1))
    .map(({ step }, index) => ({
      key: step.key,
      on: step.on,
      order: step.order ?? index + 1,
      children: (step.children ?? []).map((child) => ({ key: child.key, on: child.on })),
    }));

const rulesToForm = (raw: unknown): HiringPipelineSettingsFormValues["rules"] => {
  const rules = objectOf(raw);
  const limits = objectOf(rules.limits);
  const notes = objectOf(rules.ai_notes);
  const cdlClass = rules.required_cdl_class;
  return {
    required_cdl_class:
      cdlClass === null
        ? null
        : oneOf(cdlClass, ["A", "B", "C"] as const, DEFAULT_RULES.required_cdl_class ?? "A"),
    cdl_min_years: numberOr(rules.cdl_min_years, DEFAULT_RULES.cdl_min_years),
    mvr_max_age_days: numberOr(rules.mvr_max_age_days, DEFAULT_RULES.mvr_max_age_days),
    mvr_count_basis: oneOf(
      rules.mvr_count_basis,
      ["violation_date", "conviction_date", "most_recent"] as const,
      DEFAULT_RULES.mvr_count_basis,
    ),
    limits: Object.fromEntries(
      MVR_LIMIT_KEYS.map((key) => {
        const limit = objectOf(limits[key]);
        const fallback = DEFAULT_RULES.limits[key];
        return [
          key,
          { max: numberOr(limit.max, fallback.max), years: numberOr(limit.years, fallback.years) },
        ];
      }),
    ) as HiringPipelineSettingsFormValues["rules"]["limits"],
    disq_locked: true,
    psp_max_crashes_5y: numberOr(rules.psp_max_crashes_5y, DEFAULT_RULES.psp_max_crashes_5y),
    psp_max_driver_oos_pct: numberOr(
      rules.psp_max_driver_oos_pct,
      DEFAULT_RULES.psp_max_driver_oos_pct,
    ),
    ch_block_locked: true,
    bg_lookback_years: numberOr(rules.bg_lookback_years, DEFAULT_RULES.bg_lookback_years),
    bg_after_offer: boolOr(rules.bg_after_offer, DEFAULT_RULES.bg_after_offer),
    ai_notes: Object.fromEntries(
      AI_NOTE_KEYS.map((key) => [key, typeof notes[key] === "string" ? notes[key] : ""]),
    ) as HiringPipelineSettingsFormValues["rules"]["ai_notes"],
    documents_expiring_soon_days: numberOr(
      rules.documents_expiring_soon_days,
      DEFAULT_RULES.documents_expiring_soon_days,
    ),
  };
};

const insuranceToForm = (raw: unknown): HiringPipelineSettingsFormValues["insurance"] => {
  const insurance = objectOf(raw);
  const d = DEFAULT_INSURANCE;
  return {
    level: oneOf(insurance.level, ["required", "optional", "off"] as const, d.level),
    complete_when: oneOf(insurance.complete_when, ["sent", "approved"] as const, d.complete_when),
    trigger: oneOf(
      insurance.trigger,
      ["cdl_review", "mvr_received", "screening_passed"] as const,
      d.trigger,
    ),
    auto_send: boolOr(insurance.auto_send, d.auto_send),
    attach_mvr: boolOr(insurance.attach_mvr, d.attach_mvr),
  };
};

/**
 * `stage_time_limits` → one value per open stage: the read's days, `null` when
 * the read says "no limit", the position type's default when it leaves a stage out.
 */
const stageTimeLimitsToForm = (
  raw: unknown,
  positionType: string,
): HiringPipelineSettingsFormValues["stage_time_limits"] => {
  const limits = objectOf(raw);
  const defaults =
    DEFAULT_STAGE_TIME_LIMITS[
      isHiringPositionType(positionType) ? positionType : DEFAULT_POSITION_TYPE
    ];
  return Object.fromEntries(
    OPEN_HIRING_STAGES.map((stage) => {
      const value = limits[stage];
      return [stage, value === null ? null : numberOr(value, defaults[stage] ?? 1)];
    }),
  ) as HiringPipelineSettingsFormValues["stage_time_limits"];
};

/** `GET …/hiring-pipeline` → the page form's values. */
export const settingsToFormValues = (
  read: PipelineSettingsRead,
): HiringPipelineSettingsFormValues => {
  const flags = objectOf(read.flags);
  return {
    flags: {
      sequential: boolOr(flags.sequential, false),
      auto_advance: boolOr(flags.auto_advance, false),
      ai_can_act: boolOr(flags.ai_can_act, true),
    },
    steps: stepsToForm(read.steps ?? []),
    rules: rulesToForm(read.rules),
    insurance: insuranceToForm(read.insurance),
    consent_email_message: read.consent_email_message ?? "",
    stage_time_limits: stageTimeLimitsToForm(read.stage_time_limits, read.position_type),
  };
};

type DirtyFields = Partial<Readonly<FieldNamesMarkedBoolean<HiringPipelineSettingsFormValues>>>;

/** Any `true` leaf in a dirty-fields subtree (RHF marks leaves; arrays hold sparse entries). */
export const hasDirtyLeaf = (node: unknown): boolean => {
  if (node === true) return true;
  if (Array.isArray(node)) return node.some(hasDirtyLeaf);
  if (isObject(node)) return Object.values(node).some(hasDirtyLeaf);
  return false;
};

/**
 * The page form → `PUT …/hiring-pipeline`. Sends only the documents that changed
 * (the backend keeps the rest) plus `base_version`:
 *
 * - `steps` goes whole, in the form's array order with `order = index + 1`, so a
 *   backend error at `steps[i]` is the form's `steps.i`;
 * - `rules`, `insurance`, `flags` go whole (the backend deep-merges them), except
 *   `rules.ai_notes`: only the notes that changed (the GET returns only the groups
 *   with a note; the form holds all five, so whole would send empty ones);
 * - `consent_email_message` `""` → `null` (clears it);
 * - `stage_time_limits`: only the stages that changed (the backend keeps the rest),
 *   `null` = no limit.
 */
export const formValuesToSave = (
  values: HiringPipelineSettingsFormValues,
  dirtyFields: DirtyFields,
  baseVersion: number | null | undefined,
): PipelineSettingsSave => {
  const body: PipelineSettingsSave = { base_version: baseVersion ?? null };

  if (hasDirtyLeaf(dirtyFields.flags)) body.flags = { ...values.flags };

  if (hasDirtyLeaf(dirtyFields.steps)) {
    body.steps = values.steps.map((step, index) => ({
      key: step.key,
      on: step.on,
      order: index + 1,
      children: step.children.map((child) => ({ key: child.key, on: child.on })),
    }));
  }

  if (hasDirtyLeaf(dirtyFields.rules)) {
    const { ai_notes, ...rules } = values.rules;
    const rulesBody: Record<string, unknown> = {
      ...rules,
      limits: Object.fromEntries(
        MVR_LIMIT_KEYS.map((key) => [key, { ...values.rules.limits[key] }]),
      ),
    };
    const dirtyNotes = AI_NOTE_KEYS.filter((key) =>
      hasDirtyLeaf(dirtyFields.rules?.ai_notes?.[key]),
    );
    if (dirtyNotes.length > 0) {
      rulesBody.ai_notes = Object.fromEntries(dirtyNotes.map((key) => [key, ai_notes[key]]));
    }
    body.rules = rulesBody;
  }

  if (hasDirtyLeaf(dirtyFields.insurance)) body.insurance = { ...values.insurance };

  if (hasDirtyLeaf(dirtyFields.consent_email_message)) {
    const message = values.consent_email_message.trim();
    body.consent_email_message = message ? values.consent_email_message : null;
  }

  const dirtyStages = OPEN_HIRING_STAGES.filter((stage) =>
    hasDirtyLeaf(dirtyFields.stage_time_limits?.[stage]),
  );
  if (dirtyStages.length > 0) {
    body.stage_time_limits = Object.fromEntries(
      dirtyStages.map((stage) => [stage, values.stage_time_limits[stage]]),
    );
  }

  return body;
};
