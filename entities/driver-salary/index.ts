/**
 * Driver salary — the query keys of the driver salary report and payout grid,
 * shared by the report itself (`features/reports-driver-salary`) and Drivers
 * payable (`features/accounting/ap`), whose writes refresh it.
 * Import from `@/entities/driver-salary` only; deep imports forbidden.
 */
export { driverSalaryKeys } from "./api/query-keys";
