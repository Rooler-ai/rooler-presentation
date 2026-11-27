import type { CarrierProfileResponse } from "@/shared/api/generated/models";

/**
 * The sub-sections of the Public Safety Record tab, in strip order. The value
 * is what `?section=` holds; the first one is the default.
 */
export const CARRIER_SECTIONS = [
  { value: "overview", label: "Overview" },
  { value: "risk", label: "Risk factors" },
  { value: "inspections", label: "Inspections" },
  { value: "crashes", label: "Crashes" },
  { value: "violations", label: "Violations" },
  { value: "equipment", label: "Equipment" },
  { value: "authority", label: "Authority" },
  { value: "insurance", label: "Insurance" },
  { value: "associations", label: "Associations" },
  { value: "activity", label: "Activity" },
  { value: "shippers", label: "Shippers" },
  { value: "map", label: "Map" },
] as const;

export type CarrierSectionKey = (typeof CARRIER_SECTIONS)[number]["value"];

export const DEFAULT_CARRIER_SECTION: CarrierSectionKey = "overview";

export const isCarrierSectionKey = (value: string | null | undefined): value is CarrierSectionKey =>
  CARRIER_SECTIONS.some((section) => section.value === value);

/** URL params the tab owns (read/written with `useUrlParam(…, { native: true })`). */
export const CARRIER_DOT_PARAM = "dot";
export const CARRIER_SECTION_PARAM = "section";

/** Navigation the tab shell hands down — the same two callbacks everywhere. */
export interface CarrierNavigation {
  /** Open another carrier (an association row, a search hit); keeps the current section. */
  onOpenCarrier: (dotNumber: string | number) => void;
  /** Switch the sub-section strip (a header chip linking to Associations, …). */
  onOpenSection: (section: CarrierSectionKey) => void;
}

/**
 * Props every section component receives from the shell. A section fetches its
 * own data with the slice's hooks; it is only mounted while it is the active
 * section, so its queries run only then.
 */
export interface CarrierSectionProps extends CarrierNavigation {
  /** Digits-only USDOT number (`normalizeDot`) — pass it straight to the hooks. */
  dotNumber: string;
  /** §2 profile once loaded; `null` while it loads or when it failed (the shell shows that state). */
  profile: CarrierProfileResponse | null;
}
