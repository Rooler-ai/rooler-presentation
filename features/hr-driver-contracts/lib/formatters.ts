import type { DriverContractRead } from "@/shared/api/generated/models";
import { RateType } from "@/shared/api/generated/models";

import { RATE_TYPE_LABELS } from "./driver-contract-form.schema";

export { formatDate } from "@/shared/lib/format";

/** "$0.55" per-mile rate, two decimals. */
const formatCpm = (value: number): string => `$${value.toFixed(2)}`;

export const formatRateType = (rateType: DriverContractRead["rate_type"]): string =>
  rateType ? RATE_TYPE_LABELS[rateType] : "—";

/**
 * Human-readable rate value for the table: percentage contracts show `85%`,
 * CPM contracts show their loaded (+ deadhead) per-mile rates, falling back to
 * `rate_value` or an em dash when neither is set.
 */
export const formatRateValue = (contract: DriverContractRead): string => {
  if (contract.rate_type === RateType.percentage && contract.rate_value != null) {
    return `${contract.rate_value}%`;
  }

  if (contract.rate_type === RateType.cpm && contract.cpm_rates) {
    const { loaded, deadhead } = contract.cpm_rates;
    const parts: string[] = [];
    if (loaded != null) parts.push(`${formatCpm(loaded)} ld`);
    if (deadhead != null) parts.push(`${formatCpm(deadhead)} mt`);
    if (parts.length > 0) return parts.join(" · ");
  }

  return contract.rate_value != null ? String(contract.rate_value) : "—";
};
