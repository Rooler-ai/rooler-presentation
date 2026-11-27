/**
 * Fuel and toll transactions as the settlement sees them.
 *
 * These are the *company-wide* endpoints, scoped down to one driver and a date
 * window by the caller — not the settlement-scoped `/driver-payroll-lines/{uuid}/fuel`
 * pair, which is fixed to the run's period and so cannot honour a date range the
 * operator picks.
 *
 * Wrapped here rather than reused from `features/fuel-transactions` /
 * `features/tolls`: those are sibling features, which AP may not import.
 */
import {
  fuelTransactionsChargeBulk,
  fuelTransactionsList,
  fuelTransactionsQueryConfig,
} from "@/shared/api/generated/fuel-transactions/fuel-transactions";
import {
  tollTransactionsChargeCompanyTollsBulk,
  tollTransactionsListCompanyTolls,
  tollTransactionsTollsQueryConfig,
} from "@/shared/api/generated/toll-transactions/toll-transactions";
import type {
  FuelTransactionsListParams,
  TollTransactionsListCompanyTollsParams,
} from "@/shared/api/generated/models";

/** The API refuses more than this per call; the UI chunks rather than 422s. */
export const BULK_CHARGE_MAX = 500;

export const apSettlementTransactionsApi = {
  listFuel: (params: FuelTransactionsListParams) => fuelTransactionsList(params),
  listTolls: (params: TollTransactionsListCompanyTollsParams) =>
    tollTransactionsListCompanyTolls(params),
  /** Runtime filter capabilities — the date-range picker is gated on these. */
  fuelQueryConfig: () => fuelTransactionsQueryConfig(),
  tollQueryConfig: () => tollTransactionsTollsQueryConfig(),
  /**
   * Charge many purchases, each to its own already-resolved driver — there is no
   * single `driver_uuid`, because a selection spans whoever fuelled. Partial
   * success by design: see `BulkChargeResult.refused`.
   */
  /**
   * `dplUuid` — the statement the charges are raised from. With it the backend
   * puts each charge line on that statement in the same request and recalculates
   * its totals (BAC-566); without it the line is left pending until the next
   * payroll generation, which on a statement that already exists never comes —
   * the purchase read "Charged" and the driver was paid without the deduction.
   */
  chargeFuel: (txnUuids: string[], dplUuid: string) =>
    fuelTransactionsChargeBulk({ txn_uuids: txnUuids, driver_payroll_line_uuid: dplUuid }),
  chargeTolls: (tollUuids: string[], dplUuid: string) =>
    tollTransactionsChargeCompanyTollsBulk({
      toll_uuids: tollUuids,
      driver_payroll_line_uuid: dplUuid,
    }),
};
