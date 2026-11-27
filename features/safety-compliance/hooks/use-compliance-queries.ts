import {
  keepPreviousData,
  useInfiniteQuery,
  useQuery,
  useQueryClient,
  type InfiniteData,
} from "@tanstack/react-query";

import {
  safetyComplianceComplianceChecks,
  safetyComplianceComplianceItemHistory,
  safetyComplianceComplianceSummary,
  safetyComplianceGetComplianceItem,
  safetyComplianceGetComplianceSettings,
  safetyComplianceListComplianceItems,
} from "@/shared/api/generated/safety-compliance/safety-compliance";
import type { ComplianceItemList } from "@/shared/api/generated/models";
import { PERMISSIONS, useCan } from "@/shared/rbac";

import { complianceKeys } from "../api/compliance-keys";
import { complianceNextPage } from "../lib/board";
import type { ComplianceGroup, ComplianceScope } from "../model/board";
import { useScopeKey } from "@/shared/tenancy";

/** Items per page of a board column. */
export const COMPLIANCE_COLUMN_PAGE_SIZE = 50;

export type ComplianceColumnPages = InfiniteData<ComplianceItemList>;

/**
 * One board column's open items in a scope (`?group=` is the item's `column`),
 * `COMPLIANCE_COLUMN_PAGE_SIZE` a page — "Load more" asks for the next. Every
 * page carries `counts` (the scope switch) and `columns` (this scope's column
 * counts); a refetch reloads every loaded page.
 */
export const useComplianceColumnItems = (scope: ComplianceScope, group: ComplianceGroup) => {
  const scopeKey = useScopeKey();
  const canRead = useCan(PERMISSIONS.COMPLIANCE_READ);
  return useInfiniteQuery({
    queryKey: complianceKeys.items(scopeKey, scope, group),
    queryFn: ({ pageParam }) =>
      safetyComplianceListComplianceItems({
        scope,
        group,
        page: pageParam,
        limit: COMPLIANCE_COLUMN_PAGE_SIZE,
      }),
    initialPageParam: 1,
    getNextPageParam: (_last, pages) => complianceNextPage(pages),
    enabled: Boolean(scopeKey) && canRead,
    // Switching the scope keeps the last column on screen until the next arrives.
    placeholderData: keepPreviousData,
  });
};

/** `GET /compliance/summary` (company-wide): the board reads its `overdue_count`. */
export const useComplianceSummary = (enabled = true) => {
  const scopeKey = useScopeKey();
  const canRead = useCan(PERMISSIONS.COMPLIANCE_READ);
  return useQuery({
    queryKey: complianceKeys.summary(scopeKey),
    queryFn: () => safetyComplianceComplianceSummary(),
    enabled: Boolean(scopeKey) && canRead && enabled,
  });
};

/**
 * One item for the item dialog (`GET /compliance/items/{uuid}`, open or
 * resolved). Until it lands, the row from any cached list stands in, so the
 * dialog opens filled.
 */
export const useComplianceItem = (itemUuid: string | null) => {
  const scopeKey = useScopeKey();
  const canRead = useCan(PERMISSIONS.COMPLIANCE_READ);
  const queryClient = useQueryClient();
  return useQuery({
    queryKey: complianceKeys.item(scopeKey, itemUuid ?? ""),
    queryFn: () => safetyComplianceGetComplianceItem(itemUuid ?? ""),
    enabled: Boolean(scopeKey) && canRead && Boolean(itemUuid),
    placeholderData: () => {
      if (!itemUuid) return undefined;
      const lists = queryClient.getQueriesData<ComplianceColumnPages>({
        queryKey: complianceKeys.lists(scopeKey),
      });
      for (const [, data] of lists) {
        for (const page of data?.pages ?? []) {
          const found = page.items.find((row) => row.uuid === itemUuid);
          if (found) return found;
        }
      }
      return undefined;
    },
  });
};

/** "Checked and fine": passing checks, then the items fixed today. */
export const useComplianceChecks = () => {
  const scopeKey = useScopeKey();
  const canRead = useCan(PERMISSIONS.COMPLIANCE_READ);
  return useQuery({
    queryKey: complianceKeys.checks(scopeKey),
    queryFn: () => safetyComplianceComplianceChecks(),
    enabled: Boolean(scopeKey) && canRead,
  });
};

/** An item's events and team comments, newest first — read only while its panel is open. */
export const useComplianceItemHistory = (itemUuid: string, open: boolean) => {
  const scopeKey = useScopeKey();
  const canRead = useCan(PERMISSIONS.COMPLIANCE_READ);
  return useQuery({
    queryKey: complianceKeys.history(scopeKey, itemUuid),
    queryFn: () => safetyComplianceComplianceItemHistory(itemUuid),
    enabled: Boolean(scopeKey) && canRead && open,
  });
};

/** The company's compliance settings — the Compliance rules settings page. */
export const useComplianceSettings = (enabled = true) => {
  const scopeKey = useScopeKey();
  const canRead = useCan(PERMISSIONS.COMPLIANCE_READ);
  return useQuery({
    queryKey: complianceKeys.settings(scopeKey),
    queryFn: () => safetyComplianceGetComplianceSettings(),
    enabled: Boolean(scopeKey) && canRead && enabled,
  });
};
