import { z } from "zod";

import {
  MailSecurityLevelRuleMin,
  MailSecurityOrgPolicyReadScanMode,
  MailSecurityOrgPolicyUpdateBlockDestination,
  MailSecurityOrgPolicyUpdateDomainMode,
  type MailSecurityOrgPolicyUpdate,
} from "@/shared/api/generated/models";

/**
 * Administration › Mail security — the org policy form
 * (`PUT /mail-security/policy`). The form is seeded from the PUT body that
 * `toOrgPolicyUpdate(read)` (`@/entities/mail-security`) builds from the GET;
 * this file only maps that body ↔ form values and validates. Kept free of the
 * entity barrel so it unit-tests without the app's runtime.
 */

/**
 * The PUT body with the org admin's on / off switch (`scan_mode`; omitted =
 * keep the current value). Structurally the entity's `MailSecurityOrgPolicyWrite`
 * — the generated PUT type does not carry `scan_mode` yet.
 */
export type OrgPolicyWriteBody = MailSecurityOrgPolicyUpdate & {
  scan_mode?: MailSecurityOrgPolicyReadScanMode;
};

export const ORG_POLICY_LEVELS = ["caution", "suspicious", "malicious"] as const;
export type OrgPolicyLevel = (typeof ORG_POLICY_LEVELS)[number];

/** Policy actions, mildest first: `none < label < spam < block`. */
const ACTIONS = Object.values(MailSecurityLevelRuleMin);
type Action = MailSecurityLevelRuleMin;

const actionRank = (value: Action): number => ACTIONS.indexOf(value);

/** Is `min` stricter than `default` — what the backend answers 422 for. */
export const isMinAboveDefault = (min: Action, fallback: Action): boolean =>
  actionRank(min) > actionRank(fallback);

export const MIN_ABOVE_DEFAULT_MESSAGE = "The minimum can't be stricter than the default action.";

const actionSchema = z.enum(MailSecurityLevelRuleMin);
const levelRuleSchema = z.object({ default: actionSchema, min: actionSchema });

/**
 * `""` on an enum = the GET carried a value this app doesn't know; the PUT then
 * leaves the field out so the backend keeps it (see `toOrgPolicyUpdate`).
 */
const optionalEnum = <T extends Record<string, string>>(values: T) =>
  z.union([z.enum(values), z.literal("")]);

export const orgPolicyFormSchema = z
  .object({
    scan_mode: optionalEnum(MailSecurityOrgPolicyReadScanMode),
    level_actions: z.object({
      caution: levelRuleSchema,
      suspicious: levelRuleSchema,
      malicious: levelRuleSchema,
    }),
    allow_user_override: z.boolean(),
    domain_mode: optionalEnum(MailSecurityOrgPolicyUpdateDomainMode),
    allowed_extensions: z.array(z.string()),
    file_action: optionalEnum(MailSecurityLevelRuleMin),
    block_destination: optionalEnum(MailSecurityOrgPolicyUpdateBlockDestination),
    llm_enabled: z.boolean(),
  })
  .superRefine((values, ctx) => {
    for (const level of ORG_POLICY_LEVELS) {
      const rule = values.level_actions[level];
      if (isMinAboveDefault(rule.min, rule.default)) {
        ctx.addIssue({
          code: "custom",
          path: ["level_actions", level, "min"],
          message: MIN_ABOVE_DEFAULT_MESSAGE,
        });
      }
    }
  });

export type OrgPolicyFormValues = z.infer<typeof orgPolicyFormSchema>;

/**
 * One typed extension as the backend stores it: trimmed, lower case, no
 * leading dot (`" .PDF "` → `"pdf"`); `""` when nothing is left.
 */
export const normalizeExtension = (raw: string): string =>
  raw.trim().replace(/^\.+/, "").trim().toLowerCase();

/** Normalised, empties dropped, duplicates removed (first occurrence kept). */
export const normalizeExtensions = (values: readonly string[]): string[] => {
  const out: string[] = [];
  for (const value of values) {
    const ext = normalizeExtension(value);
    if (ext && !out.includes(ext)) out.push(ext);
  }
  return out;
};

/** The PUT body (from `toOrgPolicyUpdate`) → form values. */
export const orgPolicyToFormValues = (body: OrgPolicyWriteBody): OrgPolicyFormValues => ({
  scan_mode: body.scan_mode ?? "",
  level_actions: {
    caution: { ...body.level_actions.caution },
    suspicious: { ...body.level_actions.suspicious },
    malicious: { ...body.level_actions.malicious },
  },
  allow_user_override: body.allow_user_override ?? false,
  domain_mode: body.domain_mode ?? "",
  allowed_extensions: normalizeExtensions(body.allowed_extensions ?? []),
  file_action: body.file_action ?? "",
  block_destination: body.block_destination ?? "",
  llm_enabled: body.llm_enabled ?? false,
});

/** Form values → the `PUT /mail-security/policy` body (unknown enums left out). */
export const orgPolicyFormValuesToUpdate = (values: OrgPolicyFormValues): OrgPolicyWriteBody => {
  const body: OrgPolicyWriteBody = {
    level_actions: {
      caution: { ...values.level_actions.caution },
      suspicious: { ...values.level_actions.suspicious },
      malicious: { ...values.level_actions.malicious },
    },
    allow_user_override: values.allow_user_override,
    allowed_extensions: normalizeExtensions(values.allowed_extensions),
    llm_enabled: values.llm_enabled,
  };
  if (values.scan_mode) body.scan_mode = values.scan_mode;
  if (values.domain_mode) body.domain_mode = values.domain_mode;
  if (values.file_action) body.file_action = values.file_action;
  if (values.block_destination) body.block_destination = values.block_destination;
  return body;
};

/** What each `domain_mode` does — the select's hint. */
export const DOMAIN_MODE_HINTS: Record<MailSecurityOrgPolicyUpdateDomainMode, string> = {
  off: "A sender's domain is not checked against your known partners.",
  flag: "Mail from a domain your organization hasn't dealt with before adds a caution signal.",
  strict: "Mail from a domain your organization hasn't dealt with before is at least suspicious.",
};

/** The on / off switch, mildest first: Off / Trial / On. */
export const SCAN_MODE_VALUES = [
  "off",
  "shadow",
  "enforce",
] as const satisfies readonly MailSecurityOrgPolicyReadScanMode[];

export const SCAN_MODE_OPTION_LABELS: Record<MailSecurityOrgPolicyReadScanMode, string> = {
  off: "Off",
  shadow: "Trial",
  enforce: "On",
};

/** What each `scan_mode` does — shown under the switch. */
export const SCAN_MODE_HINTS: Record<MailSecurityOrgPolicyReadScanMode, string> = {
  off: "Incoming mail is not scanned.",
  shadow:
    "A trial run: incoming mail is scanned and verdicts are recorded in the verdict log, but people see no warnings, live alerts, weekly digest or actions.",
  enforce: "Incoming mail is scanned and people see warnings, live alerts and the weekly digest.",
};

export const DOMAIN_MODE_VALUES = Object.values(MailSecurityOrgPolicyUpdateDomainMode);
export const BLOCK_DESTINATION_VALUES = Object.values(MailSecurityOrgPolicyUpdateBlockDestination);
