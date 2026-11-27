import type { CompanySummary } from "@/shared/api/generated/models";

/** The slice of a `TruckRead` / `TrailerRead` / `DriverRead` the pool check reads. */
export type CompanyAssignable = { company?: CompanySummary | null };

/**
 * Is the asset in the organization's unassigned pool? `company: null` is the
 * backend's one signal for it (ADR 0007); every pool guard — drivers, trucks,
 * trailers, their widgets and wizards — reads this instead of re-checking the
 * field, so the rule has exactly one home.
 */
export const isPoolAsset = (asset: CompanyAssignable | null | undefined): boolean =>
  asset != null && (asset.company ?? null) === null;
