import type { PayrollRunRow } from "../../model/payroll-run";

export interface PayrollRunColumnActions {
  /** Ask to delete the run — opens the table-level confirm dialog. */
  onRequestDelete: (row: PayrollRunRow) => void;
}
