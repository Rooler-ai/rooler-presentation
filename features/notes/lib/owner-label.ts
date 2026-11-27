import type { NoteOwnerType } from "@/shared/lib/notes";

const OWNER_LABELS: Record<NoteOwnerType, string> = {
  loads: "load",
  drivers: "driver",
  dispatchers: "dispatcher",
  trucks: "truck",
  trailers: "trailer",
  brokers: "broker",
  claims: "claim",
  inspections: "inspection",
  transactions: "transaction",
  work_orders: "work order",
  candidates: "candidate",
  ar_batches: "batch",
  driver_payroll_lines: "settlement",
  employee_pay_statements: "statement",
  bills: "bill",
  fuel_cards: "card",
  vendors: "vendor",
  compliance_items: "compliance item",
};

/** "loads" → "load"; used in note placeholders and empty-state copy. */
export const getOwnerLabel = (ownerType: NoteOwnerType): string =>
  OWNER_LABELS[ownerType] || "item";
