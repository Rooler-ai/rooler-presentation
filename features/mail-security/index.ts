/**
 * Mail security (docs/guides/cyber_sec/mail-security-frontend.md): Cyber
 * defense (overview + advisories) and its one-advisory page, Administration ›
 * Mail security (the organization's policy and lists) and Settings › Mail
 * security (my mailbox + verdicts). Data, labels and the shared verdict sheet
 * live in `@/entities/mail-security` (the inbox consumes them too). Import
 * from `@/features/mail-security` only.
 */
export {
  CyberDefensePage,
  MailSecurityAdminPage,
  MailSecuritySettingsPage,
  AdvisoryPage,
} from "./ui";
export {
  CYBER_DEFENSE_TABS,
  MAIL_SECURITY_TABS,
  MAIL_SECURITY_TAB_PARAM,
  MAIL_SECURITY_ADMIN_PATH,
  cyberDefenseHref,
  cyberDefenseAdvisoryHref,
  mailSecuritySettingsHref,
  movedMailSecurityTabHref,
  type CyberDefenseTab,
  type MailSecurityTab,
} from "./model";
