import type { AssetVehicleKind, CompanySummary } from "@/shared/api/generated/models";

/**
 * One row of an `EntitySelect` source. Its own module so the pure helpers
 * (`company-options.ts`) can type their rows without importing the sources
 * themselves — that import closed a cycle back through `entity-sources.ts`.
 */
export interface EntityOption {
  value: string;
  label: string;
  /** Listed but not selectable — a driver with no active contract, a truck already spoken for. */
  disabled?: boolean;
  /** Small line under the label, usually why it cannot be picked. */
  hint?: string;
  /** Drivers only: feeds the `DriverContractIndicator` chip in the dropdown. */
  contractType?: string | null;
  /** Drivers only: `false` renders the "No active contract" warning. */
  hasActiveContract?: boolean;
  /**
   * Asset types only: which vehicle kind(s) the type may be installed on —
   * callers (the Inventory Asset form) use this to gate the truck/trailer
   * picker without a second round-trip.
   */
  appliesTo?: AssetVehicleKind;
  /**
   * Company-owned rows: the company the row belongs to (`null` = none — a
   * pool unit, a system financial type). Shown as a secondary line only while
   * the selection spans several companies; `undefined` = the source has none.
   */
  company?: CompanySummary | null;
}
