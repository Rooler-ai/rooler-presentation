/**
 * Charge tariffs — reusable per-contract-type pay templates
 * (`/settings/accounting/charge-tariffs`). Enrolling a driver writes a real
 * `RecurringCharge` row, priced by their contract type. Not a revival of the
 * old (deleted) charge/pay tariffs — those were a hardcoded-category system
 * replaced outright by `financial_types`; this sits above both
 * `financial_types` and `recurring_charges` as an enrollment template.
 *
 * Known gap: `RecurringChargeRead` doesn't carry `charge_tariff_id` yet, so
 * a tariff's enrolled drivers aren't independently listable — only
 * `enrollment_count` and the not-yet-enrolled `candidates`.
 *
 * Import from `@features/accounting/charge-tariffs` only; avoid deep imports.
 */
export { ChargeTariffsTable, type ChargeTariffsTableProps } from "./ui";
export {
  useInfiniteChargeTariffsQuery,
  useChargeTariffDetailQuery,
  useChargeTariffCandidatesQuery,
  useChargeTariffReapplyPreviewQuery,
  type ChargeTariffsQueryParams,
} from "./hooks";
export { chargeTariffKeys } from "./api/query-keys";
