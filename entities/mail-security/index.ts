/**
 * `mail-security` entity — organization-level inbound mail scanning
 * (docs/guides/cyber_sec/mail-security-frontend.md). Shared by
 * `features/mail-security` (Settings › Mail security) and `features/email`
 * (the inbox banner, "Report as phishing"). Keys are organization-keyed
 * (`mailSecurityKeys`, `orgUuid` first — never the company scope key).
 * Import from `@/entities/mail-security` only.
 */
export * from "./model";
export * from "./lib";
export * from "./hooks";
export * from "./ui";
export { mailSecurityKeys, MAIL_SECURITY_QUERY_CONFIG_ENTITIES } from "./api";
