import type { DriverContractRead, DriverRead } from "@/shared/api/generated/models";
import { formatDate } from "@/shared/lib/format";
import type { InfoGridItem } from "@/shared/ui";

import { CONTRACT_TYPE_OPTIONS } from "./driver-detail-view";
import { isPoolAsset } from "@/shared/lib";

const RATE_TYPE_LABELS: Record<string, string> = {
  percentage: "Percentage",
  cpm: "CPM",
};

const contractTypeLabel = (value: string | null | undefined) =>
  CONTRACT_TYPE_OPTIONS.find((option) => option.value === value)?.label ?? null;

const contractRate = (contract: DriverContractRead | null | undefined) => {
  if (!contract) return null;
  if (contract.rate_type === "percentage") {
    return contract.rate_value == null ? null : `${contract.rate_value}%`;
  }
  // cpm_rates is in dollars; the legacy rate_value on cpm contracts is in
  // CENTS (60 = $0.60/mi) — API asymmetry, see BAC-300. It reads as a decimal
  // STRING, the API's convention for money, so it has to be coerced before the
  // division; a non-numeric one is treated as absent rather than rendered NaN.
  const legacyCents = contract.rate_value == null ? NaN : Number(contract.rate_value);
  const loaded =
    contract.cpm_rates?.loaded ?? (Number.isNaN(legacyCents) ? null : legacyCents / 100);
  return loaded == null ? null : `$${loaded}/mi`;
};

const boolYesNo = (value: boolean | null | undefined): string | null =>
  value == null ? null : value ? "Yes" : "No";

/** Same key fallback the contract form reads (`deadhead`, legacy `empty`). */
const emptyCpm = (contract: DriverContractRead) => {
  const rate = contract.cpm_rates?.deadhead ?? contract.cpm_rates?.empty;
  return rate == null ? null : `$${rate}/mi`;
};

const contractDate = (value: string | null | undefined) => (value ? formatDate(value) : null);

/**
 * Rows of the driver Contract card — shared between the Main tab's info card
 * and the HR tab's sidebar (Figma 1729:124292), so the two never drift. Every
 * term the Contract edit card writes has a row here, so saving never makes a
 * value disappear from view.
 * Dispatch-visibility flags live on the DRIVER, not the contract (BAC-300) —
 * and since ADR 0007 they are views of the open EMPLOYMENT, so a pool driver
 * (no employer) has none to show: `employmentTermItems` is empty for one.
 */
export const contractCardItems = (
  driver: DriverRead,
  contract: DriverContractRead | null | undefined,
): InfoGridItem[] => [...contractTermItems(driver, contract), ...employmentTermItems(driver)];

/** "Employment terms · <company>" — the heading the term rows sit under; `null` in the pool. */
export const employmentTermsLabel = (driver: DriverRead): string | null =>
  driver.company ? `Employment terms · ${driver.company.name}` : null;

/** The four dispatch-visibility terms of the open employment; none for a pool driver. */
export const employmentTermItems = (driver: DriverRead): InfoGridItem[] =>
  isPoolAsset(driver)
    ? []
    : [
        { label: "Show trip rates", value: boolYesNo(driver.show_trip_rates) },
        { label: "Show loaded miles", value: boolYesNo(driver.show_loaded_miles) },
        { label: "Show empty miles", value: boolYesNo(driver.show_empty_miles) },
        { label: "Attach RC on dispatch", value: boolYesNo(driver.attach_rc_on_dispatch) },
      ];

const contractTermItems = (
  driver: DriverRead,
  contract: DriverContractRead | null | undefined,
): InfoGridItem[] => [
  {
    label: "Contract type",
    value: contractTypeLabel(contract?.contract_type ?? driver.driver_contract_type),
  },
  {
    label: "Payment type",
    value: contract?.rate_type ? RATE_TYPE_LABELS[contract.rate_type] : null,
  },
  { label: "Payment", value: contractRate(contract) },
  // Gross share IS rate_value on percentage contracts; a cpm contract shows
  // its empty-mile rate instead ("Payment" already carries the loaded one).
  ...(contract?.rate_type === "percentage"
    ? [
        {
          label: "Gross share",
          value: contract.rate_value == null ? null : `${contract.rate_value}%`,
        },
      ]
    : contract?.rate_type === "cpm"
      ? [{ label: "Empty CPM", value: emptyCpm(contract) }]
      : []),
  { label: "Contract number", value: contract?.contract_number },
  { label: "Hold weeks", value: contract?.hold_weeks },
  { label: "Start date", value: contractDate(contract?.contract_start_date) },
  { label: "End date", value: contractDate(contract?.contract_end_date) },
  { label: "Driver type", value: driver.co_driver ? "Team" : "Solo", span: "full" as const },
];
