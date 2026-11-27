import type {
  MailSecurityAdvisoryReadAttackVector,
  MailSecurityAdvisoryReadScope,
  MailSecurityAdvisoryReadSeverity,
  MailSecurityAdvisoryReadStatus,
  MailSecurityBlockSenderRequestScope,
  MailSecurityListEntryCreateList,
  MailSecurityListEntryCreateMatch,
  MailSecurityOrgPolicyReadScanMode,
  MailSecurityOrgPolicyUpdateBlockDestination,
  MailSecurityOrgPolicyUpdateDomainMode,
} from "@/shared/api/generated/models";
import { capitalize } from "@/shared/lib/format";

/**
 * User-facing labels of the mail security enums. Read DTOs type most of these
 * as `string`, so every lookup goes through {@link labelOf}: a known value gets
 * its label, an unknown one (a newer backend) reads humanized, a missing one
 * as an em dash.
 */

const humanize = (value: string): string => {
  const spaced = value.replace(/[_-]+/g, " ").trim();
  return spaced ? capitalize(spaced) : value;
};

/** `map[value]`, else the value humanized (`payment_redirect` → "Payment redirect"), else "—". */
export const labelOf = (
  map: Readonly<Record<string, string>>,
  value: string | null | undefined,
): string => {
  if (!value) return "—";
  return Object.hasOwn(map, value) ? map[value]! : humanize(value);
};

/** Is `value` one of `map`'s keys — the narrowing twin of {@link labelOf}. */
export const isKeyOf = <K extends string>(
  map: Readonly<Record<K, string>>,
  value: string | null | undefined,
): value is K => typeof value === "string" && Object.hasOwn(map, value);

/** Verdict `categories[]` (also `top_vectors[].vector`). Open-ended on the backend. */
export const MAIL_SECURITY_CATEGORY_LABELS: Readonly<Record<string, string>> = {
  link: "Dangerous link",
  attachment: "Risky attachment",
  phishing: "Phishing",
  impersonation: "Impersonation",
  auth: "Failed sender checks",
  payment_redirect: "Payment redirect",
  credential: "Credential theft",
  other: "Other",
};
export const mailSecurityCategoryLabel = (value: string | null | undefined) =>
  labelOf(MAIL_SECURITY_CATEGORY_LABELS, value);

/** List entry `list`. */
export const MAIL_SECURITY_LIST_LABELS: Record<MailSecurityListEntryCreateList, string> = {
  approve: "Approved",
  block: "Blocked",
};
export const mailSecurityListLabel = (value: string | null | undefined) =>
  labelOf(MAIL_SECURITY_LIST_LABELS, value);

/** List entry / block-sender `match`. */
export const MAIL_SECURITY_MATCH_LABELS: Record<MailSecurityListEntryCreateMatch, string> = {
  address: "Address",
  domain: "Domain",
};
export const mailSecurityMatchLabel = (value: string | null | undefined) =>
  labelOf(MAIL_SECURITY_MATCH_LABELS, value);

/** List entry `source` — how the entry got there. */
export const MAIL_SECURITY_LIST_SOURCES = ["manual", "partner_seed", "release", "verdict"] as const;
export type MailSecurityListSource = (typeof MAIL_SECURITY_LIST_SOURCES)[number];
export const MAIL_SECURITY_SOURCE_LABELS: Record<MailSecurityListSource, string> = {
  manual: "Added manually",
  partner_seed: "Broker, vendor or contact",
  release: "Marked as safe",
  verdict: "Blocked from a message",
};
export const mailSecuritySourceLabel = (value: string | null | undefined) =>
  labelOf(MAIL_SECURITY_SOURCE_LABELS, value);

/** Block-sender `scope`. */
export const MAIL_SECURITY_BLOCK_SCOPE_LABELS: Record<MailSecurityBlockSenderRequestScope, string> =
  {
    mailbox: "This mailbox",
    org: "Whole organization",
  };

/** Org policy `domain_mode`. */
export const MAIL_SECURITY_DOMAIN_MODE_LABELS: Record<
  MailSecurityOrgPolicyUpdateDomainMode,
  string
> = {
  off: "Off",
  flag: "Flag unknown domains",
  strict: "Treat unknown domains as suspicious",
};
export const mailSecurityDomainModeLabel = (value: string | null | undefined) =>
  labelOf(MAIL_SECURITY_DOMAIN_MODE_LABELS, value);

/** Org policy `block_destination`. */
export const MAIL_SECURITY_BLOCK_DESTINATION_LABELS: Record<
  MailSecurityOrgPolicyUpdateBlockDestination,
  string
> = {
  spam: "Spam",
  trash: "Trash",
};
export const mailSecurityBlockDestinationLabel = (value: string | null | undefined) =>
  labelOf(MAIL_SECURITY_BLOCK_DESTINATION_LABELS, value);

/** `scan_mode` (org policy, mailbox policy) — the org admin's Off / Trial / On switch. */
export const MAIL_SECURITY_SCAN_MODE_LABELS: Record<MailSecurityOrgPolicyReadScanMode, string> = {
  off: "Off",
  shadow: "Trial",
  enforce: "On",
};
export const mailSecurityScanModeLabel = (value: string | null | undefined) =>
  labelOf(MAIL_SECURITY_SCAN_MODE_LABELS, value);

/** Verdict `mode` — the org's `scan_mode` when the message was scanned. */
export const MAIL_SECURITY_VERDICT_MODE_LABELS: Readonly<Record<"shadow" | "enforce", string>> = {
  shadow: "Shadow",
  enforce: "Enforced",
};
export const mailSecurityVerdictModeLabel = (value: string | null | undefined) =>
  labelOf(MAIL_SECURITY_VERDICT_MODE_LABELS, value);

/** Advisory `attack_vector`. */
export const MAIL_SECURITY_ATTACK_VECTOR_LABELS: Record<
  MailSecurityAdvisoryReadAttackVector,
  string
> = {
  link: "Malicious link",
  attachment: "Malicious attachment",
  phishing: "Phishing",
  impersonation: "Impersonation",
  payment_redirect: "Payment redirect",
  credential: "Credential theft",
  other: "Other",
};
export const mailSecurityAttackVectorLabel = (value: string | null | undefined) =>
  labelOf(MAIL_SECURITY_ATTACK_VECTOR_LABELS, value);

/** Advisory `severity`, lowest first. */
export const MAIL_SECURITY_SEVERITY_LABELS: Record<MailSecurityAdvisoryReadSeverity, string> = {
  low: "Low",
  medium: "Medium",
  high: "High",
  critical: "Critical",
};
export const mailSecuritySeverityLabel = (value: string | null | undefined) =>
  labelOf(MAIL_SECURITY_SEVERITY_LABELS, value);

/** Advisory `status`. */
export const MAIL_SECURITY_ADVISORY_STATUS_LABELS: Record<MailSecurityAdvisoryReadStatus, string> =
  {
    draft: "Draft",
    published: "Published",
    withdrawn: "Withdrawn",
  };
export const mailSecurityAdvisoryStatusLabel = (value: string | null | undefined) =>
  labelOf(MAIL_SECURITY_ADVISORY_STATUS_LABELS, value);

/** Advisory `scope`. */
export const MAIL_SECURITY_ADVISORY_SCOPE_LABELS: Record<MailSecurityAdvisoryReadScope, string> = {
  platform: "Rooler",
  organization: "Your organization",
};
