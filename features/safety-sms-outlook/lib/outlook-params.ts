import type {
  OutlookDefaults,
  SafetySmsOutlookSmsOutlookParams,
} from "@/shared/api/generated/models";

/** What the user changed; `undefined` = left at the default. */
export interface OutlookOverrides {
  cleanInspectionsPerMonth?: number;
  powerUnits?: number;
  assumeWon: readonly string[];
}

export const NO_OVERRIDES: OutlookOverrides = { assumeWon: [] };

/** Backend bounds (handoff 09). */
export const CLEAN_INSPECTIONS_MIN = 0;
export const CLEAN_INSPECTIONS_MAX = 6;
export const POWER_UNITS_MIN = 1;
export const POWER_UNITS_MAX = 10_000;

export const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));

/**
 * The outlook's query params: a parameter goes out only when the user changed
 * it (a default sent explicitly is cached as a separate entry). `assume_won`
 * only with `dataqs:read` — without it the server answers 403. `months` is
 * never sent (the default 12).
 */
export function buildOutlookParams(
  overrides: OutlookOverrides,
  defaults: Pick<OutlookDefaults, "clean_inspections_per_month" | "power_units"> | undefined,
  canReadDisputes: boolean,
): SafetySmsOutlookSmsOutlookParams {
  const params: SafetySmsOutlookSmsOutlookParams = {};
  const clean = overrides.cleanInspectionsPerMonth;
  if (clean !== undefined && clean !== defaults?.clean_inspections_per_month) {
    params.clean_inspections_per_month = clean;
  }
  const power = overrides.powerUnits;
  if (power !== undefined && power !== defaults?.power_units) {
    params.power_units = power;
  }
  if (canReadDisputes && overrides.assumeWon.length > 0) {
    params.assume_won = [...overrides.assumeWon].sort().join(",");
  }
  return params;
}

/** True when the response is the no-new-inspections path (0 clean, no wins, today's power units). */
export const isBaselineScenario = (
  assumptions: {
    clean_inspections_per_month: number;
    power_units?: number | null;
    assume_won?: string[];
  },
  defaults: Pick<OutlookDefaults, "power_units">,
): boolean =>
  assumptions.clean_inspections_per_month === 0 &&
  (assumptions.assume_won?.length ?? 0) === 0 &&
  (assumptions.power_units ?? null) === (defaults.power_units ?? null);
