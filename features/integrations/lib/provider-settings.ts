/**
 * How a provider's rows read on its connection page — what the catalog's
 * `settings_schema` can't say. Keyed by the exact provider key. Display only: a
 * choice still saves as its bare value (the backend checks `value in choices`),
 * and a hidden setting is never a row yet survives every save, because
 * `buildSectionPatch` rebuilds `settings` from the stored overrides.
 */
import { CONTRACT_TYPE_LABELS } from "@/shared/schemas";

export interface SettingsPresentation {
  /** Settings that are never a row — the provider changes them some other way. */
  hidden?: readonly string[];
  /** A readable label for each choice value, by setting name. */
  choiceLabels?: Readonly<Record<string, Readonly<Record<string, string>>>>;
  /** Help under the row, by setting name, when the catalog sends none. */
  help?: Readonly<Record<string, string>>;
}

/**
 * The accounting sync's settings — the same rows on QuickBooks Online and on its
 * sandbox, which are one integration under two catalog keys. The contract types
 * read the way the driver contract form names them.
 */
const QUICKBOOKS: SettingsPresentation = {
  choiceLabels: {
    push_mode: { manual: "Manual", automatic: "Automatic" },
    settlement_contract_types: CONTRACT_TYPE_LABELS,
  },
};

const SETTINGS_PRESENTATION: Readonly<Record<string, SettingsPresentation>> = {
  quickbooks: QUICKBOOKS,
  "quickbooks-sandbox": QUICKBOOKS,
  "telegram-bot": {
    // The company the bot answers for — the user switches it in the bot with /company.
    hidden: ["active_company_uuid"],
    choiceLabels: {
      language: { en: "English", ru: "Русский", uz: "Oʻzbekcha" },
    },
    help: {
      language: "The bot's replies, menus and buttons. Notifications are still sent in English.",
    },
  },
};

/** The provider's presentation, when it has one — the exact key, never a prefix. */
export const settingsPresentationOf = (
  providerKey: string | null | undefined,
): SettingsPresentation | undefined =>
  providerKey && Object.hasOwn(SETTINGS_PRESENTATION, providerKey)
    ? SETTINGS_PRESENTATION[providerKey]
    : undefined;
