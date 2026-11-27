import type { SafetyTone } from "@/entities/safety";

/**
 * The scope switch — the values `GET /compliance/items?scope=` takes, which are
 * also the keys of `counts` / `scope_counts`. Not the same set as an item's own
 * `scope` (`driver | truck | trailer | company`).
 */
export type ComplianceScope = "all" | "drivers" | "units" | "company";

export const isComplianceScope = (value: string): value is ComplianceScope =>
  value === "all" || value === "drivers" || value === "units" || value === "company";

export const COMPLIANCE_SCOPES: ReadonlyArray<{ value: ComplianceScope; label: string }> = [
  { value: "all", label: "All" },
  { value: "drivers", label: "Drivers" },
  { value: "units", label: "Trucks and trailers" },
  { value: "company", label: "Company" },
];

/** The three sections, in the board's order (handoff 05: block, due, review). */
export type ComplianceGroup = "block" | "due" | "review";

export const COMPLIANCE_GROUPS: readonly ComplianceGroup[] = ["block", "due", "review"];

export const isComplianceGroup = (value: string): value is ComplianceGroup =>
  (COMPLIANCE_GROUPS as readonly string[]).includes(value);

/** Each group's colour role (the due label's colour on a card). */
export const COMPLIANCE_GROUP_TONE: Record<ComplianceGroup, SafetyTone> = {
  block: "danger",
  due: "warning",
  review: "attention",
};

/** An item's own `scope` → the chip on its card. */
export const COMPLIANCE_ITEM_SCOPE_LABEL: Record<string, string> = {
  driver: "Driver",
  truck: "Truck",
  trailer: "Trailer",
  company: "Company",
};

/** `ItemAction.kind` values (handoff 05 "Action keys and bodies"). */
export type ComplianceActionKind = "upload" | "command" | "confirm" | "link";

/** `operation_type` of the settings, with the 387.9 minimum it implies. */
export const COMPLIANCE_OPERATION_TYPES: ReadonlyArray<{ value: string; label: string }> = [
  { value: "general_freight", label: "General freight" },
  { value: "oil_or_hazmat", label: "Oil or hazardous materials" },
  { value: "hazmat_high_risk", label: "Hazardous materials, high risk" },
];
