import type {
  HiringLimit,
  HiringLimits,
  HiringRules as GeneratedHiringRules,
  InsuranceContactRead,
  PipelineSettingsRead,
  PositionType,
  SettingsProblem,
} from "@/shared/api/generated/models";

/**
 * The settings documents as GET returns them. The generated `HiringRules` marks
 * every key optional (it doubles as a patch shape), but GET fills every key with
 * its default — except `rules.ai_notes`, which holds only the groups with a note. These are the generated types with that guarantee applied, so a backend
 * rename still breaks the typecheck. `flags` / `insurance` are still `{[k]: unknown}`
 * in the client, so they stay typed here (docs/guides/hr/11).
 */

export type HiringPositionType = PositionType;

export type CdlClass = NonNullable<GeneratedHiringRules["required_cdl_class"]>;

export type MvrCountBasis = NonNullable<GeneratedHiringRules["mvr_count_basis"]>;

/** The MVR limit groups — `rules.limits.<key>`. */
export type MvrLimitKey = keyof HiringLimits;

/** `max`: block when the record holds more than this many; `years`: 1–10 (a warning above 7). */
export type MvrLimit = HiringLimit;

/** `rules.ai_notes.<key>` — free text the AI reads, ≤ 2000 characters each. */
export type AiNoteKey = keyof NonNullable<GeneratedHiringRules["ai_notes"]>;

export type HiringRules = Required<
  Omit<
    GeneratedHiringRules,
    "required_cdl_class" | "limits" | "ai_notes" | "disq_locked" | "ch_block_locked"
  >
> & {
  /** `null` = no class requirement. */
  required_cdl_class: CdlClass | null;
  limits: Record<MvrLimitKey, MvrLimit>;
  /** Always true (federal, 49 CFR 391.15). */
  disq_locked: true;
  /** Always true (federal). */
  ch_block_locked: true;
  ai_notes: Partial<Record<AiNoteKey, string>>;
};

export type HiringFlags = {
  sequential: boolean;
  auto_advance: boolean;
  ai_can_act: boolean;
};

export type InsuranceLevel = "required" | "optional" | "off";
export type InsuranceCompleteWhen = "sent" | "approved";
export type InsuranceTrigger = "cdl_review" | "mvr_received" | "screening_passed";

export type HiringInsurance = {
  level: InsuranceLevel;
  complete_when: InsuranceCompleteWhen;
  trigger: InsuranceTrigger;
  auto_send: boolean;
  /** Forced to false by the backend when `trigger = cdl_review`. */
  attach_mvr: boolean;
};

/**
 * `PipelineSettingsRead` with its loose documents typed. Steps, summary, warnings
 * and the version fields are the generated types as-is.
 */
export type HiringSettingsRead = Omit<PipelineSettingsRead, "flags" | "rules" | "insurance"> & {
  flags: HiringFlags;
  rules: HiringRules;
  insurance: HiringInsurance;
};

/** The structured 422 `detail` of a Save / restore. */
export type SettingsSaveValidation = {
  message: string;
  errors: SettingsProblem[];
  warnings: SettingsProblem[];
};

export type InsuranceContact = InsuranceContactRead;

/** Insurance contact `coverage` values (guide 11). */
export type InsuranceCoverage =
  | "auto_liability"
  | "physical_damage"
  | "cargo"
  | "occupational_accident"
  | "workers_comp"
  | "general_liability";

/** Insurance contact `notices` values — `hire` is what the insurance step needs. */
export type InsuranceNoticeKind = "hire" | "leave";
