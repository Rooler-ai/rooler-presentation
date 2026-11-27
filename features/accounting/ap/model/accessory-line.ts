import type { PayrollAccessoryLineRead } from "@/shared/api/generated/models";

export interface AccessoryLineRow {
  id: string;
  uuid: string;
  load_uuid: string;
  description: string | null;
  /**
   * What the accessorial is **worth** — no longer the driver's pay.
   * `amount` changed meaning; the driver's cut is `driver_amount`.
   */
  amount: string;
  /** The driver's cut. 0 means the company keeps the accessorial. */
  driver_amount: string;
  /** Whether the broker is billed for it. Decided at creation. */
  adds_to_rate: boolean;
  is_included: boolean;
  driver_payroll_line_uuid: string | null;
}

export const mapAccessoryLineToRow = (line: PayrollAccessoryLineRead): AccessoryLineRow => ({
  id: line.uuid,
  uuid: line.uuid,
  load_uuid: line.load.uuid,
  description: line.description ?? null,
  amount: line.amount,
  // The migration back-filled `driver_amount = amount`, so a row created before
  // the split reads identically — the fallback keeps that true if it is absent.
  driver_amount: line.driver_amount ?? line.amount,
  adds_to_rate: line.adds_to_rate ?? false,
  is_included: line.is_included,
  driver_payroll_line_uuid: line.driver_payroll_line?.uuid ?? null,
});
