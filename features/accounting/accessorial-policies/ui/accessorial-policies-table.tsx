"use client";

import React, { useCallback, useMemo, useState } from "react";

import { Button } from "@/shared/ui/components/button";
import { IconPlus } from "@/shared/ui/icons";
import { DataGridTable } from "@/shared/ui/data-grid-table";
import {
  ConfirmDialog,
  showApiErrorToast,
  showSuccessToast,
  useShowCompanyColumn,
} from "@/shared/ui";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import {
  QueryFilterButton,
  QueryFilterError,
  QueryFilterPanel,
  QueryQuickFilters,
  activeFieldCount,
  rulesToFiltersParam,
  useQueryConfig,
  useUrlFilterRules,
} from "@/shared/ui/query-filters";
import type { AccessorialPolicyRead } from "@/shared/api/generated/models";
import { accountingAccessorialPoliciesPoliciesQueryConfig } from "@/shared/api/generated/accounting-accessorial-policies/accounting-accessorial-policies";

import { useInfiniteAccessorialPoliciesQuery } from "../hooks/use-accessorial-policies-query";
import {
  useDeleteAccessorialPolicyMutation,
  useUpdateAccessorialPolicyMutation,
} from "../hooks/use-accessorial-policy-mutations";
import { getAccessorialPolicyColumns } from "./accessorial-policies-columns";
import { AccessorialPolicyFormDialog } from "./accessorial-policy-form-dialog";

export type AccessorialPoliciesTableProps = {
  /**
   * Distinct `?`-param key for the filter rules. Required when this table
   * shares a route with another `useUrlFilterRules` table (e.g. the
   * Tariffs & Policies tabs) — otherwise both tabs fight over `?filters=`
   * and a rule set for one field list gets replayed against the other's.
   */
  filtersParamKey?: string;
};

/**
 * Accessorial policies — one driver-cut rule per accessorial type (TONU /
 * Detention / Layover / Lumper). Never sets the amount, only the split.
 */
export function AccessorialPoliciesTable({ filtersParamKey }: AccessorialPoliciesTableProps = {}) {
  const canCreate = useCan(PERMISSIONS.ACCESSORIAL_POLICY_CREATE);
  const canUpdate = useCan(PERMISSIONS.ACCESSORIAL_POLICY_UPDATE);
  const canDelete = useCan(PERMISSIONS.ACCESSORIAL_POLICY_DELETE);

  const { data: queryConfig, isLoading: isConfigLoading } = useQueryConfig(
    "accessorial-policies",
    accountingAccessorialPoliciesPoliciesQueryConfig,
  );
  const { rules, setRules } = useUrlFilterRules(filtersParamKey);
  const filters = useMemo(() => rulesToFiltersParam(rules, queryConfig), [rules, queryConfig]);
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
  } = useInfiniteAccessorialPoliciesQuery({
    filters,
  });

  const deleteMutation = useDeleteAccessorialPolicyMutation();
  const updateMutation = useUpdateAccessorialPolicyMutation();

  const [dialog, setDialog] = useState<{ open: boolean; policy: AccessorialPolicyRead | null }>({
    open: false,
    policy: null,
  });
  const [deleteTarget, setDeleteTarget] = useState<AccessorialPolicyRead | null>(null);

  const openForm = useCallback(
    (policy: AccessorialPolicyRead | null) => setDialog({ open: true, policy }),
    [],
  );

  const handleToggleActive = useCallback(
    (policy: AccessorialPolicyRead, isActive: boolean) => {
      updateMutation.mutate(
        { policyUuid: policy.uuid, data: { is_active: isActive } },
        {
          onSuccess: () =>
            showSuccessToast(`Accessorial policy ${isActive ? "activated" : "deactivated"}.`),
          onError: (error: unknown) => showApiErrorToast(error, "Couldn't update the policy."),
        },
      );
    },
    [updateMutation],
  );

  const showCompany = useShowCompanyColumn();
  const columns = useMemo(
    () =>
      getAccessorialPolicyColumns({
        isMutating: deleteMutation.isPending || updateMutation.isPending,
        canUpdate,
        canDelete,
        onEdit: openForm,
        onToggleActive: handleToggleActive,
        onDelete: setDeleteTarget,
        showCompany,
      }),
    [
      deleteMutation.isPending,
      updateMutation.isPending,
      canUpdate,
      canDelete,
      openForm,
      handleToggleActive,
      showCompany,
    ],
  );

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteMutation.mutateAsync(deleteTarget.uuid);
      showSuccessToast(
        "Accessorial policy deleted. New accessorials of this type pay $0 until a new one is set.",
      );
      setDeleteTarget(null);
    } catch (error: unknown) {
      showApiErrorToast(error, "Couldn't delete the policy.");
    }
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <DataGridTable
        showToolbarSort
        /* The left cluster now holds `query-config.quick_filters`, and
           `renderLeft` replaces the toolbar's start-aligned Sort. Moving Sort to
           the right cluster keeps both controls. */
        toolbarSortAlign="end"
        tableId="accessorial-policies"
        autoHeight
        columns={columns}
        data={rows}
        getRowId={(row) => row.uuid}
        isLoading={isLoading}
        fetchNextPage={() => void fetchNextPage()}
        hasNextPage={Boolean(hasNextPage)}
        isFetchingNextPage={isFetchingNextPage}
        renderToolbarAfterSettings={
          canCreate ? (
            <Button className="h-8" onClick={() => openForm(null)}>
              <IconPlus className="mr-1.5 size-4" /> New policy
            </Button>
          ) : null
        }
        /* `query-config.quick_filters` — the dimensions the backend ranks first
           for this entity. Renders nothing when it declares none. */
        renderToolbarLeft={() => (
          <QueryQuickFilters config={queryConfig} rules={rules} onChange={setRules} />
        )}
        renderToolbarEnd={
          <QueryFilterButton
            config={queryConfig}
            isLoading={isConfigLoading}
            activeCount={activeFieldCount(rules)}
            open={filtersOpen}
            onOpenChange={setFiltersOpen}
          />
        }
        renderBeforeBody={
          <>
            <QueryFilterError
              isError={isListError}
              error={listError}
              fallback="Failed to load accessorial policies"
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
      />

      <AccessorialPolicyFormDialog
        key={dialog.policy?.uuid ?? "create"}
        policy={dialog.policy}
        open={dialog.open}
        onOpenChange={(open) => setDialog((prev) => ({ ...prev, open }))}
      />

      <ConfirmDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title="Delete this accessorial policy?"
        description={
          <>
            Removes the policy for{" "}
            <span className="font-medium text-label">
              {deleteTarget?.financial_type.name ?? ""}
            </span>
            . Accessorials already raised keep the figure they were created with — this only affects
            new ones, which fall back to the driver getting $0 until a new policy is set.
          </>
        }
        confirmLabel="Delete"
        pendingLabel="Deleting…"
        isPending={deleteMutation.isPending}
        onConfirm={() => void handleConfirmDelete()}
      />
    </div>
  );
}

export default React.memo(AccessorialPoliciesTable);
