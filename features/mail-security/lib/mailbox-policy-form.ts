import { z } from "zod";

import {
  MailSecurityLevelRuleMin,
  type MailSecurityMailboxLevelChoice,
  type MailSecurityMailboxPolicyRead,
  type MailSecurityMailboxPolicyUpdate,
} from "@/shared/api/generated/models";

// Type-only: the entity barrel reaches `@/shared/ui`, which vitest cannot load.
import type { MailboxLevelRow } from "@/entities/mail-security";

/**
 * Settings › Mail security › My mailbox — the policy form and its
 * `PUT /mail-security/mailboxes/{connection_uuid}/policy` body. Each level's
 * select starts at the backend's `effective`; a save sends only what changed.
 */

const action = z.enum(MailSecurityLevelRuleMin);

export const mailboxPolicyFormSchema = z.object({
  enabled: z.boolean(),
  levels: z.object({
    caution: action.optional(),
    suspicious: action.optional(),
    malicious: action.optional(),
  }),
});

export type MailboxPolicyFormValues = z.infer<typeof mailboxPolicyFormSchema>;

/** The form's starting values: `enabled` and each known level's `effective`. */
export const mailboxPolicyToFormValues = (
  policy: Pick<MailSecurityMailboxPolicyRead, "enabled">,
  rows: readonly MailboxLevelRow[],
): MailboxPolicyFormValues => {
  const levels: MailboxPolicyFormValues["levels"] = {};
  for (const row of rows) levels[row.level] = row.effective;
  return { enabled: policy.enabled, levels };
};

/** Does any row carry the owner's own choice — i.e. is there anything to reset? */
export const hasMailboxChoices = (rows: readonly MailboxLevelRow[]): boolean =>
  rows.some((row) => row.choice !== null);

/**
 * The PUT body for the submitted form, or `null` when nothing changed.
 *
 * - `enabled` only when it changed.
 * - `level_actions` only when a level changed — and then for every level,
 *   because the backend REPLACES the owner's choices with what is sent. A
 *   value equal to the organization default is left out (it follows the
 *   default). A toggle-only save never re-sends choices the user did not touch.
 */
export const mailboxPolicyFormToUpdate = (
  values: MailboxPolicyFormValues,
  policy: Pick<MailSecurityMailboxPolicyRead, "enabled">,
  rows: readonly MailboxLevelRow[],
): MailSecurityMailboxPolicyUpdate | null => {
  const body: MailSecurityMailboxPolicyUpdate = {};
  if (values.enabled !== policy.enabled) body.enabled = values.enabled;

  const levelsChanged = rows.some(
    (row) => values.levels[row.level] !== undefined && values.levels[row.level] !== row.effective,
  );
  if (levelsChanged) {
    const levelActions: MailSecurityMailboxLevelChoice = {};
    for (const row of rows) {
      const value = values.levels[row.level] ?? row.effective;
      if (value !== row.default) levelActions[row.level] = value;
    }
    body.level_actions = levelActions;
  }

  return Object.keys(body).length > 0 ? body : null;
};

/** "Reset to organization defaults" — every level back to the org default. */
export const MAILBOX_POLICY_RESET_BODY: MailSecurityMailboxPolicyUpdate = { level_actions: {} };
