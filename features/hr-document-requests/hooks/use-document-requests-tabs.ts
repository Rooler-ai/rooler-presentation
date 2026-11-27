"use client";

import { useMemo } from "react";
import { useSearchParams } from "next/navigation";

import { hrHiringDocumentsCompanyDocumentRequestsQueryConfig } from "@/shared/api/generated/hr-hiring-documents/hr-hiring-documents";
import { rulesToFiltersParam, useQueryConfig, useUrlFilterRules } from "@/shared/ui/query-filters";

import { documentRequestsTabFilter, isDocumentRequestsTab } from "../lib/document-requests";
import {
  DOCUMENT_REQUESTS_QUERY_CONFIG_ENTITY,
  DOCUMENT_REQUESTS_TAB_PARAM,
  DOCUMENT_REQUESTS_TABS,
  type DocumentRequestsTab,
} from "../model/status";
import { useDocumentRequestsTabCounts } from "./use-document-requests";

/**
 * The board's status tabs with their counts — hand `tabs` to `useTabbedTableTabs`
 * for hrefs and `tabFilter` to `DocumentRequestsBoard`. Counts are over the panel's
 * filters only, so each tab keeps saying how many requests it holds.
 */
export function useDocumentRequestsTabs() {
  const searchParams = useSearchParams();
  const raw = searchParams.get(DOCUMENT_REQUESTS_TAB_PARAM);
  const activeTab: DocumentRequestsTab = isDocumentRequestsTab(raw) ? raw : "open";

  const { data: queryConfig } = useQueryConfig(
    DOCUMENT_REQUESTS_QUERY_CONFIG_ENTITY,
    hrHiringDocumentsCompanyDocumentRequestsQueryConfig,
  );
  const { rules } = useUrlFilterRules();
  const panelFilters = useMemo(() => rulesToFiltersParam(rules, queryConfig), [rules, queryConfig]);
  const counts = useDocumentRequestsTabCounts({ filters: panelFilters });

  const tabs = useMemo(
    () =>
      DOCUMENT_REQUESTS_TABS.map((tab) => ({
        value: tab.value,
        label: tab.label,
        count: counts[tab.value],
      })),
    [counts],
  );

  return { activeTab, tabs, tabFilter: documentRequestsTabFilter(activeTab) };
}
