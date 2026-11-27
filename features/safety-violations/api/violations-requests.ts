import type {
  SafetyViolationsListViolationsParams,
  SafetyViolationsViolationsSummaryParams,
  PTITemplateStepCreate,
  ViolationCodeGroups,
  ViolationInsights,
  ViolationInspectionGrid,
  ViolationPage,
  ViolationSummary,
} from "@/shared/api/generated/models";
import { fleetPtiAddPtiTemplateStep } from "@/shared/api/generated/fleet-pti/fleet-pti";
import {
  safetyViolationsListViolations,
  safetyViolationsViolationsInsights,
  safetyViolationsViolationsSummary,
} from "@/shared/api/generated/safety-violations/safety-violations";

import {
  calendarParams,
  type ViolationCalendar,
  type ViolationDateRange,
} from "../lib/violation-calendar";
import type { ViolationTableFilters } from "../model/types";

/**
 * Both reads take `date_from` / `date_to` since BAC-484 / 485 (the stand's
 * spec, 2026-11-04); spelled out beside the generated params while the local
 * client predates them — the same type once it is regenerated.
 */
type RangeListParams = SafetyViolationsListViolationsParams & ViolationDateRange;
type RangeSummaryParams = SafetyViolationsViolationsSummaryParams & ViolationDateRange;

/** `GET /safety/violations/summary` for the calendar's month or year. */
export function fetchViolationsSummary(calendar: ViolationCalendar): Promise<ViolationSummary> {
  const params: RangeSummaryParams = calendarParams(calendar);
  return safetyViolationsViolationsSummary(params);
}

type ListResult = ViolationPage | ViolationCodeGroups | ViolationInspectionGrid;

const isPage = (r: ListResult): r is ViolationPage => "meta" in r;
const isGrid = (r: ListResult): r is ViolationInspectionGrid => "totals" in r;

/** The table filters as query params (no `group_by`, no paging) — shared with the CSV. */
export function violationFilterParams(filters: ViolationTableFilters): RangeListParams {
  const search = filters.search.trim();
  return {
    ...calendarParams(filters.calendar),
    ...(filters.basic ? { basic: filters.basic } : {}),
    ...(filters.unitKind ? { unit_kind: filters.unitKind } : {}),
    ...(search ? { search } : {}),
  };
}

/** `group_by=code` — the whole filtered set, one group per code. */
export async function fetchViolationCodeGroups(
  filters: ViolationTableFilters,
): Promise<ViolationCodeGroups> {
  const result = await safetyViolationsListViolations({
    ...violationFilterParams(filters),
    group_by: "code",
  });
  if (isPage(result) || isGrid(result)) throw new Error("Expected violation code groups");
  return result;
}

/** `group_by=inspection` — the points-per-BASIC grid with its totals row. */
export async function fetchViolationInspectionGrid(
  filters: ViolationTableFilters,
): Promise<ViolationInspectionGrid> {
  const result = await safetyViolationsListViolations({
    ...violationFilterParams(filters),
    group_by: "inspection",
  });
  if (!isGrid(result)) throw new Error("Expected the violation inspection grid");
  return result;
}

/** `group_by=none` — one page of rows, newest first (the server's default sort). */
export async function fetchViolationRows(
  filters: ViolationTableFilters,
  page: number,
  limit: number,
): Promise<ViolationPage> {
  const result = await safetyViolationsListViolations({
    ...violationFilterParams(filters),
    group_by: "none",
    page,
    limit,
  });
  if (!isPage(result)) throw new Error("Expected a page of violations");
  return result;
}

export { safetyViolationsListViolations as listViolations };

/** `GET /safety/violations/insights` — the daily job's cards, at the backend's default period. */
export const fetchViolationInsights = (): Promise<ViolationInsights> =>
  safetyViolationsViolationsInsights();

/** A code card's "Add …": exactly `{label, is_required, applies_to}` on one checklist. */
export const addPtiTemplateStep = (
  templateUuid: string,
  step: Required<Pick<PTITemplateStepCreate, "label" | "is_required" | "applies_to">>,
) =>
  fleetPtiAddPtiTemplateStep(templateUuid, {
    label: step.label,
    is_required: step.is_required,
    applies_to: step.applies_to,
  });
