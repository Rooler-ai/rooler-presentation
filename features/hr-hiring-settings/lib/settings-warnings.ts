import type { SettingsProblem } from "@/shared/api/generated/models";

import { isFormPath, toFormPath } from "./server-errors";

/**
 * The form paths whose row shows a warning next to the field: the rule numbers
 * (an MVR limit's window over 7 years is the backend's own warning). Anything
 * else — a path with no control on the page (`rules.mvr_max_age_days`) or no path
 * at all — goes to the page's callout.
 */
const FIELD_WARNING_PATH =
  /^(?:rules\.limits\.[a-z_]+(?:\.(?:max|years))?|rules\.(?:cdl_min_years|psp_max_crashes_5y|psp_max_driver_oos_pct|bg_lookback_years))$/;

/**
 * Shown live elsewhere, so the saved warning is dropped: `insurance.level` ("No
 * contact gets new-hire notices yet") is the insurance callout, which follows the
 * form's level and the contacts count — a stale copy would outlive "Add contact".
 */
const LIVE_WARNING_PATHS = new Set(["insurance.level"]);

export type SettingsWarnings = {
  /** Form path → its message(s), joined. */
  byField: Readonly<Record<string, string>>;
  /** Messages with no field row on the page, unique, in order. */
  general: readonly string[];
};

export const NO_SETTINGS_WARNINGS: SettingsWarnings = { byField: {}, general: [] };

/** A settings read's / save's `warnings` → per-field messages and the callout's list. */
export const splitSettingsWarnings = (
  warnings: readonly SettingsProblem[] | null | undefined,
  values: unknown,
): SettingsWarnings => {
  const byField: Record<string, string> = {};
  const general: string[] = [];
  for (const warning of warnings ?? []) {
    const message = warning.message?.trim();
    if (!message) continue;
    const path = toFormPath(warning.field ?? "");
    if (LIVE_WARNING_PATHS.has(path)) continue;
    if (FIELD_WARNING_PATH.test(path) && isFormPath(values, path)) {
      const current = byField[path];
      if (!current) byField[path] = message;
      else if (!current.includes(message)) byField[path] = `${current} ${message}`;
    } else if (!general.includes(message)) {
      general.push(message);
    }
  }
  return { byField, general };
};
