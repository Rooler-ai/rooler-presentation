import type {
  DriverPayNoteRead,
  PayoutGridRow,
  SalaryPayoutGrid,
} from "@/shared/api/generated/models";
import { applyPayoutNote, buildPayoutGrid, type PayoutGridModel } from "@/shared/ui/payout-grid";

/** The drivers' grid as the shared table draws it: a driver has one row per company. */
export const buildDriverPayoutGrid = (
  grid: SalaryPayoutGrid | null | undefined,
): PayoutGridModel<PayoutGridRow> =>
  buildPayoutGrid(grid, (row) => ({
    id: `${row.company.uuid}:${row.driver.uuid}`,
    name: row.driver.full_name,
  }));

/** The grid with a saved note written onto its row (the driver's row in that company). */
export const applyPayNote = (grid: SalaryPayoutGrid, saved: DriverPayNoteRead): SalaryPayoutGrid =>
  applyPayoutNote(
    grid,
    (row) => row.driver.uuid === saved.driver.uuid && row.company.uuid === saved.company.uuid,
    saved.note,
  );

/** "30%" for a percentage contract; any other rate as the backend names it ("0.60 Cpm"). */
export const formatPayoutRate = (
  rateType: string | null | undefined,
  rateValue: string | null | undefined,
): string => {
  if (rateValue === null || rateValue === undefined || rateValue === "") return "—";
  const parsed = Number(rateValue);
  const value = Number.isFinite(parsed)
    ? parsed.toLocaleString("en-US", { maximumFractionDigits: 4 })
    : rateValue;
  if (rateType === "percentage") return `${value}%`;
  if (rateType === "cpm") return `${value} CPM`;
  return rateType ? `${value} (${rateType.replace(/_/g, " ")})` : value;
};
