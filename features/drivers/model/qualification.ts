import type { SafetyTone } from "@/entities/safety";
import type {
  QualificationCellLevel,
  DriverQualificationRead,
} from "@/shared/api/generated/models";

/**
 * Drivers list qualification (docs/guides/hr/15-drivers-list.md): the list's
 * `group` pills and `sort` values, and the cell level → colour role table.
 * The server picks every level; the client only maps it to a colour.
 */

export type DriverQualification = DriverQualificationRead;

/** `group` query parameter values, in pill order. */
export const DRIVERS_GROUPS = ["all", "attention", "active", "onboarding", "leave"] as const;
export type DriversGroup = (typeof DRIVERS_GROUPS)[number];

export const DRIVERS_GROUP_LABEL: Record<DriversGroup, string> = {
  all: "All",
  attention: "Needs attention",
  active: "Active",
  onboarding: "Onboarding",
  leave: "On leave",
};

/** `sort` values with `include=qualification` — anything else is a 422. */
export const DRIVERS_QUALIFICATION_SORTS = ["attention", "name", "score"] as const;
export type DriversQualificationSort = (typeof DRIVERS_QUALIFICATION_SORTS)[number];

export const DRIVERS_QUALIFICATION_SORT_LABEL: Record<DriversQualificationSort, string> = {
  attention: "Needs attention first",
  name: "Name, A to Z",
  score: "Safety score, lowest first",
};

/** `ok` green, `soon` amber, `bad` red, `review` purple, `info` blue, `neutral` grey. */
export const QUALIFICATION_LEVEL_TONE: Record<QualificationCellLevel, SafetyTone> = {
  ok: "success",
  soon: "warning",
  bad: "danger",
  review: "attention",
  info: "info",
  neutral: "neutral",
};

/** The four qualification cells, in column order. */
export const QUALIFICATION_CELLS = [
  { key: "cdl", label: "CDL" },
  { key: "medical_card", label: "Medical card" },
  { key: "annual_mvr", label: "Annual MVR" },
  { key: "clearinghouse", label: "Clearinghouse" },
] as const satisfies ReadonlyArray<{ key: keyof DriverQualificationRead; label: string }>;

export type QualificationCellKey = (typeof QUALIFICATION_CELLS)[number]["key"];
