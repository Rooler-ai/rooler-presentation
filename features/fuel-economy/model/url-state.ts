import type { MapStatus } from "@/shared/api/generated/models";
import { MAP_STATUSES } from "@/shared/config/map-status";

import {
  DEFAULT_PERIOD,
  FUEL_ECONOMY_PERIODS,
  MPG_SOURCES,
  type FuelEconomyPeriod,
  type MpgSource,
} from "./fuel-economy";

/**
 * The board's URL contract:
 *
 *   /fuel/economy
 *   ?period=7d|30d|90d              the window the MPG covers (default 30d)
 *   ?status=available|home|shop|in_transit   one fleet-map badge
 *   ?source=eld|fuel_cards|manual|none       where the MPG comes from
 *   ?gap=1                          only trucks whose gap is over the threshold
 *   ?fuel=1                         only trucks low on fuel
 *   ?def=1                          only trucks low on DEF
 *   ?sort=mpg:asc                   the server sort (`useUrlTableSort`)
 *
 * The search box is not in the URL.
 */
export const PERIOD_PARAM = "period";
export const STATUS_PARAM = "status";
export const SOURCE_PARAM = "source";
export const GAP_PARAM = "gap";
export const LOW_FUEL_PARAM = "fuel";
export const LOW_DEF_PARAM = "def";

type ParamReader = { get: (key: string) => string | null };

const oneOf = <T extends string>(values: readonly T[], value: string | null): T | null =>
  (values as readonly string[]).includes(value ?? "") ? (value as T) : null;

export const resolvePeriod = (params: ParamReader): FuelEconomyPeriod =>
  oneOf(FUEL_ECONOMY_PERIODS, params.get(PERIOD_PARAM)) ?? DEFAULT_PERIOD;

export const resolveStatus = (params: ParamReader): MapStatus | null =>
  oneOf(MAP_STATUSES, params.get(STATUS_PARAM));

export const resolveSource = (params: ParamReader): MpgSource | null =>
  oneOf(MPG_SOURCES, params.get(SOURCE_PARAM));

const flag = (params: ParamReader, key: string): boolean => params.get(key) === "1";

export const resolveGapOnly = (params: ParamReader): boolean => flag(params, GAP_PARAM);
export const resolveLowFuelOnly = (params: ParamReader): boolean => flag(params, LOW_FUEL_PARAM);
export const resolveLowDefOnly = (params: ParamReader): boolean => flag(params, LOW_DEF_PARAM);

/** The query string with these params set (`null` deletes one); every other param kept. */
export const withParams = (current: string, changes: Record<string, string | null>): string => {
  const params = new URLSearchParams(current);
  for (const [key, value] of Object.entries(changes)) {
    if (value === null || value === "") params.delete(key);
    else params.set(key, value);
  }
  return params.toString();
};
