import type { FinancialTypeCategory } from "@/shared/api/generated/models";

/**
 * The fixed `kind:category` slots `PaySettingsRead.financial_types` /
 * `PaySettingsUpdate.financial_types` key on (handoff safety 12 §2). `category`
 * drives which `EntitySelect entityType="financial_type"` category the slot's
 * picker is scoped to (the backend 422s a mismatch). `defaultName` is the name
 * Rooler creates the type with on first use (handoff safety 12 §4.3 / 11 §2) —
 * shown as "Rooler's default — {defaultName}" while the slot reads `null`; the
 * generated `PaySettingsReadFinancialTypes` value is `null` with no ref
 * attached, so this can't come from the read itself.
 */
export type PayDecisionFinancialTypeSlot = {
  slot: string;
  label: string;
  category: FinancialTypeCategory;
  defaultName: string;
};

export const PAY_DECISION_FINANCIAL_TYPE_SLOTS: readonly PayDecisionFinancialTypeSlot[] = [
  {
    slot: "clean_bonus:pay",
    label: "Inspection bonus",
    category: "pay",
    defaultName: "Inspection bonus",
  },
  {
    slot: "violation_charge:deduction",
    label: "Inspection violation charge (deduction)",
    category: "deduction",
    defaultName: "Inspection violation charge",
  },
  {
    slot: "violation_charge:balance",
    label: "Inspection violation charge (balance)",
    category: "balance",
    defaultName: "Inspection violation charge",
  },
  {
    slot: "late_report_charge:deduction",
    label: "Late inspection report (deduction)",
    category: "deduction",
    defaultName: "Late inspection report",
  },
  {
    slot: "late_report_charge:balance",
    label: "Late inspection report (balance)",
    category: "balance",
    defaultName: "Late inspection report",
  },
  {
    slot: "behavior_charge:deduction",
    label: "Telematics violation (deduction)",
    category: "deduction",
    defaultName: "Telematics violation",
  },
  {
    slot: "behavior_charge:balance",
    label: "Telematics violation (balance)",
    category: "balance",
    defaultName: "Telematics violation",
  },
  {
    slot: "damage_share:deduction",
    label: "Incident damage share (deduction)",
    category: "deduction",
    defaultName: "Incident damage share",
  },
  {
    slot: "damage_share:balance",
    label: "Incident damage share (balance)",
    category: "balance",
    defaultName: "Incident damage share",
  },
  {
    slot: "reversal:pay",
    label: "Safety charge reversal (pay)",
    category: "pay",
    defaultName: "Safety charge reversal",
  },
  {
    slot: "reversal:deduction",
    label: "Safety charge reversal (deduction)",
    category: "deduction",
    defaultName: "Safety charge reversal",
  },
] as const;
