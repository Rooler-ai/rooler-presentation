/**
 * Driver salary report feature — public API.
 * Read-only, selection-wide: the salary report (`GET /reports/payroll/salary`,
 * one row per driver per company, by pay period), the salary payout grid
 * (`GET /reports/payroll/salary-payout-grid`, one column per pay date, with an
 * accounting note per row) and a driver's statements for the same dates
 * (`GET /reports/payroll/salary-payout`).
 */
export { DriverSalaryView, type DriverSalaryViewProps, type SalaryExportProps } from "./ui";
