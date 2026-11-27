/**
 * The query-configs of the lists an analytics row drills into — one adapter
 * file to fix if the backend relocates a tag on a regen. The cache keys are
 * the ones the list pages themselves use (`useQueryConfig("trucks", …)`), so
 * a config a list already fetched is reused, never requested twice.
 */
import { accountingArInvoicesInvoicesQueryConfig } from "@/shared/api/generated/accounting-—-ar-invoices/accounting-—-ar-invoices";
import { brokersBrokersQueryConfig } from "@/shared/api/generated/brokers/brokers";
import { dispatchersDispatcherQueryConfig } from "@/shared/api/generated/dispatchers/dispatchers";
import { driversDriversQueryConfig } from "@/shared/api/generated/drivers/drivers";
import { trucksTrucksQueryConfig } from "@/shared/api/generated/trucks/trucks";

export const drillDownQueryConfigs = {
  trucks: { entity: "trucks", fetch: () => trucksTrucksQueryConfig() },
  drivers: { entity: "drivers", fetch: () => driversDriversQueryConfig() },
  brokers: { entity: "brokers", fetch: () => brokersBrokersQueryConfig() },
  dispatchers: { entity: "dispatchers", fetch: () => dispatchersDispatcherQueryConfig() },
  arInvoices: { entity: "ar-invoices", fetch: () => accountingArInvoicesInvoicesQueryConfig() },
} as const;
