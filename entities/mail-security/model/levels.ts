import { MailSecurityLevelRuleMin } from "@/shared/api/generated/models";

/**
 * Verdict levels and policy actions. The read DTOs carry both as plain
 * `string` (only the write bodies are enums), so every reader narrows with the
 * guards here; an unknown value from a newer backend is never trusted.
 */

/** Every verdict level, least to most severe. `clean` is never flagged. */
export const MAIL_SECURITY_LEVELS = ["clean", "caution", "suspicious", "malicious"] as const;
export type MailSecurityLevel = (typeof MAIL_SECURITY_LEVELS)[number];

/** The levels a policy has a row for (and a flagged message can carry). */
export const MAIL_SECURITY_FLAGGED_LEVELS = ["caution", "suspicious", "malicious"] as const;
export type MailSecurityFlaggedLevel = (typeof MAIL_SECURITY_FLAGGED_LEVELS)[number];

export const MAIL_SECURITY_LEVEL_LABELS: Record<MailSecurityLevel, string> = {
  clean: "Clean",
  caution: "Caution",
  suspicious: "Suspicious",
  malicious: "Malicious",
};

export const isMailSecurityLevel = (value: string | null | undefined): value is MailSecurityLevel =>
  typeof value === "string" && (MAIL_SECURITY_LEVELS as readonly string[]).includes(value);

export const isMailSecurityFlaggedLevel = (
  value: string | null | undefined,
): value is MailSecurityFlaggedLevel =>
  typeof value === "string" && (MAIL_SECURITY_FLAGGED_LEVELS as readonly string[]).includes(value);

/** 0 (clean) … 3 (malicious); `-1` for an unknown level. */
export const mailSecurityLevelRank = (value: string | null | undefined): number =>
  isMailSecurityLevel(value) ? MAIL_SECURITY_LEVELS.indexOf(value) : -1;

/** Sort comparator, least severe first (unknown levels first). */
export const compareMailSecurityLevels = (
  a: string | null | undefined,
  b: string | null | undefined,
): number => mailSecurityLevelRank(a) - mailSecurityLevelRank(b);

/** The level's label; an unknown level reads verbatim, a missing one as an em dash. */
export const mailSecurityLevelLabel = (value: string | null | undefined): string =>
  isMailSecurityLevel(value) ? MAIL_SECURITY_LEVEL_LABELS[value] : value || "—";

/** Policy actions, mildest first: `none < label < spam < block` (the generated enum's order). */
export const MAIL_SECURITY_ACTIONS = Object.values(MailSecurityLevelRuleMin);
export type MailSecurityAction = MailSecurityLevelRuleMin;

/** The select option of a policy row (what WILL happen). */
export const MAIL_SECURITY_ACTION_LABELS: Record<MailSecurityAction, string> = {
  none: "Do nothing",
  label: "Label",
  spam: "Move to spam",
  block: "Block",
};

/** `action_taken` of a verdict (what DID happen). */
export const MAIL_SECURITY_ACTION_TAKEN_LABELS: Record<MailSecurityAction, string> = {
  none: "No action",
  label: "Labeled",
  spam: "Moved to spam",
  block: "Blocked",
};

export const isMailSecurityAction = (
  value: string | null | undefined,
): value is MailSecurityAction =>
  typeof value === "string" && (MAIL_SECURITY_ACTIONS as readonly string[]).includes(value);

/** 0 (none) … 3 (block); `-1` for an unknown action. */
export const mailSecurityActionRank = (value: string | null | undefined): number =>
  isMailSecurityAction(value) ? MAIL_SECURITY_ACTIONS.indexOf(value) : -1;

/**
 * Is `option` milder than the level's `min` — i.e. disabled in the select?
 * An unknown OPTION is always disabled (nothing to send); an unknown or missing
 * MIN disables nothing (the backend's 422 stays the enforcement).
 */
export const isActionBelowMin = (
  option: string | null | undefined,
  min: string | null | undefined,
): boolean => {
  if (!isMailSecurityAction(option)) return true;
  if (!isMailSecurityAction(min)) return false;
  return mailSecurityActionRank(option) < mailSecurityActionRank(min);
};

export type MailSecurityActionOption = {
  value: MailSecurityAction;
  label: string;
  disabled: boolean;
};

/** The four options of a level's select, the ones below `min` disabled. */
export const mailSecurityActionOptions = (
  min: string | null | undefined,
): MailSecurityActionOption[] =>
  MAIL_SECURITY_ACTIONS.map((value) => ({
    value,
    label: MAIL_SECURITY_ACTION_LABELS[value],
    disabled: isActionBelowMin(value, min),
  }));

export const mailSecurityActionLabel = (value: string | null | undefined): string =>
  isMailSecurityAction(value) ? MAIL_SECURITY_ACTION_LABELS[value] : value || "—";

export const mailSecurityActionTakenLabel = (value: string | null | undefined): string =>
  isMailSecurityAction(value) ? MAIL_SECURITY_ACTION_TAKEN_LABELS[value] : value || "—";
