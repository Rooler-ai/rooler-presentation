import { RecurringChargedPer } from "@/shared/api/generated/models";

import { formatRate } from "@/shared/lib/format";

export { formatDate, formatMoney, formatRate, titleCase } from "@/shared/lib/format";

const RATE_UNITS: Record<RecurringChargedPer, string | null> = {
  [RecurringChargedPer.flat]: null,
  [RecurringChargedPer.mile]: "mi",
  [RecurringChargedPer.loaded_mile]: "loaded mi",
  [RecurringChargedPer.empty_mile]: "empty mi",
};

/** A per-mile charge's rate with what it is charged over: "$0.1234 / mi", "$0.05 / loaded mi". */
export const formatChargedPerRate = (
  rate: string | number | null | undefined,
  chargedPer: RecurringChargedPer,
): string => {
  const unit = RATE_UNITS[chargedPer];
  return unit ? `${formatRate(rate)} / ${unit}` : formatRate(rate);
};
