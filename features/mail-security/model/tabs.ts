import { tenantSettingsPath } from "@/shared/lib/tenant-settings-path";

/** Every mail security page with tabs switches them with `?tab=`. */
export const MAIL_SECURITY_TAB_PARAM = "tab";

const withTab = (base: string, tab: string | null | undefined, defaultTab: string): string =>
  tab && tab !== defaultTab
    ? `${base}?${MAIL_SECURITY_TAB_PARAM}=${encodeURIComponent(tab)}`
    : base;

// ── Cyber defense (`/cyber-defense`, the main sidebar) ─────────────────────

export const CYBER_DEFENSE_TABS = ["overview", "advisories"] as const;
export type CyberDefenseTab = (typeof CYBER_DEFENSE_TABS)[number];

export const CYBER_DEFENSE_TAB_LABELS: Record<CyberDefenseTab, string> = {
  overview: "Overview",
  advisories: "Advisories",
};

export const DEFAULT_CYBER_DEFENSE_TAB: CyberDefenseTab = "overview";

export const isCyberDefenseTab = (value: string | null | undefined): value is CyberDefenseTab =>
  typeof value === "string" && (CYBER_DEFENSE_TABS as readonly string[]).includes(value);

/** The tab to render: the requested one when known, else Overview. */
export const pickCyberDefenseTab = (requested: string | null | undefined): CyberDefenseTab =>
  isCyberDefenseTab(requested) ? requested : DEFAULT_CYBER_DEFENSE_TAB;

const CYBER_DEFENSE_PATH = "/cyber-defense";

/**
 * `/cyber-defense[?tab=…]` — app-relative (wrap with `ScopedLink` /
 * `useScopedRouter`). Where the weekly digest links; the default tab drops the
 * param.
 */
export const cyberDefenseHref = (tab?: CyberDefenseTab | null): string =>
  withTab(CYBER_DEFENSE_PATH, tab, DEFAULT_CYBER_DEFENSE_TAB);

/** `/cyber-defense/advisories/{slug}` — where the advisory announcement links. */
export const cyberDefenseAdvisoryHref = (slug: string): string =>
  `${CYBER_DEFENSE_PATH}/advisories/${encodeURIComponent(slug)}`;

// ── Administration › Mail security (`mail_security:read`) ──────────────────

/** `/company-settings/mail-security` — the organization's policy and lists. */
export const MAIL_SECURITY_ADMIN_PATH = "/company-settings/mail-security";

// ── Settings › Mail security (personal) ────────────────────────────────────

export const MAIL_SECURITY_TABS = ["mailbox", "verdicts"] as const;
export type MailSecurityTab = (typeof MAIL_SECURITY_TABS)[number];

export const MAIL_SECURITY_TAB_LABELS: Record<MailSecurityTab, string> = {
  mailbox: "My mailbox",
  verdicts: "Verdicts",
};

export const DEFAULT_MAIL_SECURITY_TAB: MailSecurityTab = "mailbox";

export const isMailSecurityTab = (value: string | null | undefined): value is MailSecurityTab =>
  typeof value === "string" && (MAIL_SECURITY_TABS as readonly string[]).includes(value);

/** The tab to render: the requested one when known, else My mailbox. */
export const pickMailSecurityTab = (requested: string | null | undefined): MailSecurityTab =>
  isMailSecurityTab(requested) ? requested : DEFAULT_MAIL_SECURITY_TAB;

/** `/settings/mail-security[?tab=…]` — app-relative; the default tab drops the param. */
export const mailSecuritySettingsHref = (tab?: MailSecurityTab | null): string =>
  withTab(tenantSettingsPath("mail-security"), tab, DEFAULT_MAIL_SECURITY_TAB);

/**
 * Where an old `/settings/mail-security?tab=…` link now lives (the tabs that
 * moved out of personal settings), app-relative; `null` = stay on the page.
 */
export const movedMailSecurityTabHref = (tab: string | null | undefined): string | null => {
  if (tab === "overview" || tab === "advisories") return cyberDefenseHref(tab);
  if (tab === "organization") return MAIL_SECURITY_ADMIN_PATH;
  return null;
};
