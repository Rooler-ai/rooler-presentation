import type {
  MailSecurityLevelActions,
  MailSecurityLevelRule,
  MailSecurityMailboxPolicyRead,
  MailSecurityOrgPolicyRead,
  MailSecurityOrgPolicyReadScanMode,
  MailSecurityOrgPolicyUpdate,
  MailSecurityOrgPolicyUpdateBlockDestination,
  MailSecurityOrgPolicyUpdateDomainMode,
} from "@/shared/api/generated/models";

import {
  MAIL_SECURITY_BLOCK_DESTINATION_LABELS,
  MAIL_SECURITY_DOMAIN_MODE_LABELS,
  isKeyOf,
} from "./labels";
import {
  MAIL_SECURITY_FLAGGED_LEVELS,
  isMailSecurityAction,
  type MailSecurityAction,
  type MailSecurityFlaggedLevel,
} from "./levels";

/* ---------------------------------------------------------------- scan mode */

export type MailSecurityScanMode = MailSecurityOrgPolicyReadScanMode;

export const isMailSecurityScanMode = (
  value: string | null | undefined,
): value is MailSecurityScanMode => value === "off" || value === "shadow" || value === "enforce";

/** Users see banners, realtime, the digest and can act (`enforce`). */
export const isMailSecurityActive = (scanMode: string | null | undefined): boolean =>
  scanMode === "enforce";

/** Verdicts are being recorded (`shadow` or `enforce`) — the admin verdict log has rows. */
export const isMailSecurityRecording = (scanMode: string | null | undefined): boolean =>
  scanMode === "shadow" || scanMode === "enforce";

/**
 * The `PUT /mail-security/policy` body. `scan_mode` is the org admin's on/off
 * switch (omit it to keep the current value); the generated
 * `MailSecurityOrgPolicyUpdate` doesn't carry it yet — drop the intersection
 * once `pnpm api:generate` brings it in.
 */
export type MailSecurityOrgPolicyWrite = MailSecurityOrgPolicyUpdate & {
  scan_mode?: MailSecurityScanMode;
};

/* ------------------------------------------------------------ mailbox policy */

/** One level row of `GET /mail-security/mailboxes/{uuid}/policy`, narrowed. */
export type MailboxLevelRow = {
  level: MailSecurityFlaggedLevel;
  /** The org minimum — options below it are disabled. */
  min: MailSecurityAction;
  /** The org default ("organization default"). */
  default: MailSecurityAction;
  /** The owner's own choice; `null` = follows the org default. */
  choice: MailSecurityAction | null;
  /** What applies now — the select's value. */
  effective: MailSecurityAction;
};

/**
 * The policy's `levels` record (typed `Record<string, …>` of strings) as one row
 * per flagged level, mildest first. A level the backend did not send, or one
 * with an unknown action, is left out rather than guessed.
 */
export const mailboxLevelRows = (
  policy: Pick<MailSecurityMailboxPolicyRead, "levels"> | null | undefined,
): MailboxLevelRow[] => {
  if (!policy) return [];
  const rows: MailboxLevelRow[] = [];
  for (const level of MAIL_SECURITY_FLAGGED_LEVELS) {
    const resolution = policy.levels[level];
    if (!resolution) continue;
    const { min, default: fallback, choice, effective } = resolution;
    if (!isMailSecurityAction(min) || !isMailSecurityAction(fallback)) continue;
    if (!isMailSecurityAction(effective)) continue;
    rows.push({
      level,
      min,
      default: fallback,
      choice: isMailSecurityAction(choice) ? choice : null,
      effective,
    });
  }
  return rows;
};

/* ---------------------------------------------------------------- org policy */

/**
 * The GET's `level_actions` (`Record<string, Record<string, string>>`) narrowed
 * to the PUT's strict `MailSecurityLevelActions` — `null` when a level is
 * missing or carries an unknown action (never invent a default for it).
 */
export const toLevelActions = (
  value: MailSecurityOrgPolicyRead["level_actions"] | null | undefined,
): MailSecurityLevelActions | null => {
  if (!value) return null;
  const out: Partial<Record<MailSecurityFlaggedLevel, MailSecurityLevelRule>> = {};
  for (const level of MAIL_SECURITY_FLAGGED_LEVELS) {
    const rule = value[level];
    const min = rule?.min;
    const fallback = rule?.default;
    if (!isMailSecurityAction(min) || !isMailSecurityAction(fallback)) return null;
    out[level] = { min, default: fallback };
  }
  return out as MailSecurityLevelActions;
};

/**
 * A `PUT /mail-security/policy` body from the GET — the starting point of the
 * Organization form. `uuid` / `updated_at` dropped; the loose string enums
 * narrowed (an unknown `scan_mode` / `domain_mode` / `file_action` /
 * `block_destination` is omitted, so the backend keeps its value). `null`
 * when `level_actions` cannot be narrowed (see {@link toLevelActions}).
 */
export const toOrgPolicyUpdate = (
  policy: MailSecurityOrgPolicyRead,
): MailSecurityOrgPolicyWrite | null => {
  const levelActions = toLevelActions(policy.level_actions);
  if (!levelActions) return null;
  const body: MailSecurityOrgPolicyWrite = {
    level_actions: levelActions,
    allow_user_override: policy.allow_user_override,
    allowed_extensions: [...policy.allowed_extensions],
    llm_enabled: policy.llm_enabled,
  };
  if (isMailSecurityScanMode(policy.scan_mode)) body.scan_mode = policy.scan_mode;
  if (isKeyOf(MAIL_SECURITY_DOMAIN_MODE_LABELS, policy.domain_mode)) {
    body.domain_mode = policy.domain_mode satisfies MailSecurityOrgPolicyUpdateDomainMode;
  }
  if (isMailSecurityAction(policy.file_action)) body.file_action = policy.file_action;
  if (isKeyOf(MAIL_SECURITY_BLOCK_DESTINATION_LABELS, policy.block_destination)) {
    body.block_destination =
      policy.block_destination satisfies MailSecurityOrgPolicyUpdateBlockDestination;
  }
  return body;
};
