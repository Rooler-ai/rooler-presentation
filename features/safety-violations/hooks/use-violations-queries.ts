import { keepPreviousData, useQuery } from "@tanstack/react-query";

import { safetyKeys } from "@/entities/safety";
import { useInfiniteListQuery } from "@/shared/api/create-infinite-query";
import { fleetPtiListPtiTemplates } from "@/shared/api/generated/fleet-pti/fleet-pti";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { useScopeKey } from "@/shared/tenancy";

import {
  fetchViolationCodeGroups,
  fetchViolationInsights,
  fetchViolationInspectionGrid,
  fetchViolationRows,
  fetchViolationsSummary,
} from "../api/violations-requests";
import type { ViolationCalendar } from "../lib/violation-calendar";
import { VIOLATIONS_PAGE_SIZE, type ViolationTableFilters } from "../model/types";

const useCanRead = () => {
  const scopeKey = useScopeKey();
  const canRead = useCan(PERMISSIONS.INSPECTION_READ);
  return { scopeKey, enabled: Boolean(scopeKey) && canRead };
};

/** `GET /safety/violations/summary` for the calendar's month or year — BASIC cards, chart, top drivers and units. */
export const useViolationsSummaryQuery = (calendar: ViolationCalendar) => {
  const { scopeKey, enabled } = useCanRead();
  return useQuery({
    queryKey: safetyKeys.sub(scopeKey, "violations", "summary", calendar),
    queryFn: () => fetchViolationsSummary(calendar),
    enabled,
    placeholderData: keepPreviousData,
  });
};

/** `GET /safety/violations/insights` — the repeat-code and DVIR-repeat cards. */
export const useViolationInsightsQuery = () => {
  const { scopeKey, enabled } = useCanRead();
  return useQuery({
    queryKey: safetyKeys.sub(scopeKey, "violations", "insights"),
    queryFn: fetchViolationInsights,
    enabled,
  });
};

/**
 * The active pre-trip checklists, for a code card's "Add to a checklist" when
 * the card names none. Read only once the picker opens (`enabled`).
 */
export const useActivePtiTemplatesQuery = (enabled: boolean) => {
  const scopeKey = useScopeKey();
  const canRead = useCan(PERMISSIONS.PTI_READ);
  return useQuery({
    queryKey: safetyKeys.sub(scopeKey, "violations", "pti-templates"),
    queryFn: () => fleetPtiListPtiTemplates({ is_active: true }),
    enabled: Boolean(scopeKey) && canRead && enabled,
  });
};

/** "By code" (`group_by=code`), only while that view is open. */
export const useViolationCodeGroupsQuery = (filters: ViolationTableFilters, active: boolean) => {
  const { scopeKey, enabled } = useCanRead();
  return useQuery({
    queryKey: safetyKeys.list(scopeKey, "violations", { view: "code", ...filters }),
    queryFn: () => fetchViolationCodeGroups(filters),
    enabled: enabled && active,
    placeholderData: keepPreviousData,
  });
};

/** "By inspection" (`group_by=inspection`), only while that view is open. */
export const useViolationInspectionGridQuery = (
  filters: ViolationTableFilters,
  active: boolean,
) => {
  const { scopeKey, enabled } = useCanRead();
  return useQuery({
    queryKey: safetyKeys.list(scopeKey, "violations", { view: "inspection", ...filters }),
    queryFn: () => fetchViolationInspectionGrid(filters),
    enabled: enabled && active,
    placeholderData: keepPreviousData,
  });
};

/** "Every violation" (`group_by=none`), one page at a time. */
/** "Every violation", paged as the grid scrolls; resets with the filters (query key). */
export const useViolationRowsQuery = (filters: ViolationTableFilters, active: boolean) => {
  const { scopeKey, enabled } = useCanRead();
  return useInfiniteListQuery({
    queryKey: safetyKeys.list(scopeKey, "violations", { view: "none", ...filters }),
    queryFn: (page) => fetchViolationRows(filters, page, VIOLATIONS_PAGE_SIZE),
    enabled: enabled && active,
  });
};
