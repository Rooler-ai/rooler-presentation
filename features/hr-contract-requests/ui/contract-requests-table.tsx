"use client";

import { useCallback, useMemo, useState } from "react";

import { hrContractRequestsContractRequestsQueryConfig } from "@/shared/api/generated/hr-contract-requests/hr-contract-requests";
import type { ContractRequestRead, ContractRequestReadStatus } from "@/shared/api/generated/models";
import { useEntityDetailUrlOpeners } from "@/shared/hooks";
import { usePermissions } from "@/shared/rbac";
import { toolbarIconButtonClass, useShowCompanyColumn } from "@/shared/ui";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/components/select";
import { DataGridTable } from "@/shared/ui/data-grid-table";
import {
  QueryFilterButton,
  QueryFilterError,
  QueryFilterPanel,
  activeFieldCount,
  mergeFiltersJson,
  rulesToFiltersParam,
  useQueryConfig,
  useUrlFilterRules,
} from "@/shared/ui/query-filters";

import { useInfiniteContractRequestsQuery } from "../hooks/use-contract-requests-query";
import { contractRequestActionGate } from "../lib/permissions";
import { CONTRACT_REQUEST_STATUS_CONFIG, CONTRACT_REQUEST_STATUS_VALUES } from "../model/labels";
import { ApproveContractRequestDialog } from "./approve-contract-request-dialog";
import { getContractRequestColumns } from "./contract-requests-columns";
import { DeclineContractRequestDialog } from "./decline-contract-request-dialog";

/** Own URL key: the Contracts tabs share one URL, and the other tabs' rules must not leak in. */
const FILTERS_PARAM = "contract_request_filters";

type StatusChoice = ContractRequestReadStatus | "all";

/**
 * HR › Contracts › Requests: drivers' and owners' requests to extend, end or
 * change their contracts. Opens on the pending ones; a pending row is
 * approved (which applies it) or declined from its own buttons.
 */
export function ContractRequestsTable() {
  const [status, setStatus] = useState<StatusChoice>("pending");

  const { data: queryConfig, isLoading: isConfigLoading } = useQueryConfig(
    "contract-requests",
    hrContractRequestsContractRequestsQueryConfig,
  );
  const { rules, setRules } = useUrlFilterRules(FILTERS_PARAM);
  const panelFilters = useMemo(() => rulesToFiltersParam(rules, queryConfig), [rules, queryConfig]);
  const statusFilter = status === "all" ? undefined : JSON.stringify({ status: { $eq: status } });
  const filters = mergeFiltersJson(statusFilter, panelFilters);
  const [filtersOpen, setFiltersOpen] = useState(() => rules.length > 0);

  const {
    isError: isListError,
    error: listError,
    refetch: refetchList,
    isFetching: isListFetching,
    rows,
    isLoading,
    hasNextPage,
    fetchNextPage,
    isFetchingNextPage,
  } = useInfiniteContractRequestsQuery({ filters });

  const [approving, setApproving] = useState<ContractRequestRead | null>(null);
  const [declining, setDeclining] = useState<ContractRequestRead | null>(null);

  const granted = usePermissions();
  const gateFor = useCallback(
    (request: ContractRequestRead) => contractRequestActionGate(request, granted),
    [granted],
  );
  const { vendorPageHref } = useEntityDetailUrlOpeners();
  const showCompany = useShowCompanyColumn();
  const columns = useMemo(
    () =>
      getContractRequestColumns({
        showCompany,
        vendorPageHref,
        gateFor,
        onApprove: setApproving,
        onDecline: setDeclining,
      }),
    [showCompany, vendorPageHref, gateFor],
  );

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <DataGridTable
        tableId="contract-requests"
        autoHeight
        toolbarVariant="bar"
        compactLayout
        flushToolbar
        columns={columns}
        data={rows}
        getRowId={(row) => row.uuid}
        isLoading={isLoading}
        fetchNextPage={() => void fetchNextPage()}
        hasNextPage={Boolean(hasNextPage)}
        isFetchingNextPage={isFetchingNextPage}
        renderToolbarRight={() => (
          <Select value={status} onValueChange={(v) => setStatus(v as StatusChoice)}>
            <SelectTrigger
              className="h-9 w-44 rounded-[10px] border-line shadow-none"
              aria-label="Filter by status"
            >
              <SelectValue placeholder="All statuses" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All statuses</SelectItem>
              {CONTRACT_REQUEST_STATUS_VALUES.map((option) => (
                <SelectItem key={option} value={option}>
                  {CONTRACT_REQUEST_STATUS_CONFIG[option].label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
        renderToolbarEnd={
          <QueryFilterButton
            config={queryConfig}
            isLoading={isConfigLoading}
            activeCount={activeFieldCount(rules)}
            open={filtersOpen}
            onOpenChange={setFiltersOpen}
            className={toolbarIconButtonClass}
          />
        }
        renderBeforeBody={
          <>
            <QueryFilterError
              isError={isListError}
              error={listError}
              fallback="Failed to load contract requests"
              onRetry={() => void refetchList()}
              isRetrying={isListFetching}
            />
            <QueryFilterPanel
              config={queryConfig}
              rules={rules}
              onChange={setRules}
              open={filtersOpen}
            />
          </>
        }
        emptyState={
          <p className="py-8 text-center text-sm text-label-tertiary">
            {status === "pending"
              ? "No requests are waiting — drivers and owners ask from their apps."
              : "No contract requests match."}
          </p>
        }
      />

      {approving ? (
        <ApproveContractRequestDialog request={approving} onClose={() => setApproving(null)} />
      ) : null}
      {declining ? (
        <DeclineContractRequestDialog request={declining} onClose={() => setDeclining(null)} />
      ) : null}
    </div>
  );
}
