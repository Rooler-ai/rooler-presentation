"use client";

import { useMemo, useState } from "react";
import { ArrowLeft, Plus } from "lucide-react";

import { Button } from "@/shared/ui/components/button";
import { DataGridTable } from "@/shared/ui/data-grid-table";
import { BulkActionButton } from "@/shared/ui/table-toolbar";
import { getApiErrorMessage } from "@/shared/lib/errors";
import { showErrorToast, showSuccessToast, toolbarIconButtonClass } from "@/shared/ui";
import { useEntityDetailUrlOpeners } from "@/shared/hooks";
import {
  QueryFilterButton,
  QueryFilterError,
  QueryFilterPanel,
  activeFieldCount,
  rulesToFiltersParam,
  useQueryConfig,
  scopeReferenceField,
  type FilterRule,
  type QueryConfig,
} from "@/shared/ui/query-filters";
import { FINANCIAL_TYPE_FIELD, financialTypeRefScope } from "@/shared/lib/financial-type-scope";
import { accountingApV2AccessoryLinesQueryConfig } from "@/shared/api/generated/accounting-—-ap-v2-accessory-lines/accounting-—-ap-v2-accessory-lines";

import {
  useIncludeAccessoryLineMutation,
  usePendingAccessoryLinesQuery,
} from "../../hooks/use-accessory-lines";
import { getPendingAccessoryColumns } from "./pending-accessory-columns";

export interface IncludeAccessoryPanelProps {
  dplUuid: string;
  driverUuid: string;
  payrollRunUuid: string;
  /** Fired after a successful include (e.g. to switch back to the included view). */
  onIncluded?: () => void;
  /** Renders a "Back" button in the toolbar that returns to the included view. */
  onBack?: () => void;
}

/**
 * Fields the picker already fixes or that a pending line can't have: the driver
 * is this settlement's, and a pending line sits on no statement and was never
 * included — filtering on any of these could only empty the list.
 */
const isScopedField = (field: string) =>
  field.startsWith("driver.") ||
  field.startsWith("driver_payroll_line.") ||
  field.startsWith("included_by_user.") ||
  field === "included_at";

const panelFields = (config: QueryConfig | undefined): string[] | undefined => {
  if (!config) return undefined;
  const fields = new Set([...(config.order ?? []), ...Object.keys(config.filterable ?? {})]);
  return [...fields].filter((field) => !isScopedField(field));
};

/**
 * Pending accessorials this driver earned but that no settlement has picked up —
 * any period, so a missed detention or layover can still be paid. Ticked lines
 * are included into this settlement. Opened from the Accessories section.
 */
export function IncludeAccessoryPanel({
  dplUuid,
  driverUuid,
  payrollRunUuid,
  onIncluded,
  onBack,
}: IncludeAccessoryPanelProps) {
  const { data: rawQueryConfig, isLoading: isConfigLoading } = useQueryConfig(
    "ap-accessory-lines",
    accountingApV2AccessoryLinesQueryConfig,
  );
  // The picker behind `financial_type.uuid` searches one table holding every
  // category, so this board says it means the accessory types.
  const queryConfig = useMemo(
    () =>
      scopeReferenceField(rawQueryConfig, FINANCIAL_TYPE_FIELD, financialTypeRefScope("accessory")),
    [rawQueryConfig],
  );
  // Local-only filter state — the picker lives inside a settlement detail view.
  const [rules, setRules] = useState<FilterRule[]>([]);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const extraFilters = useMemo(() => rulesToFiltersParam(rules, queryConfig), [rules, queryConfig]);
  const fields = useMemo(() => panelFields(queryConfig), [queryConfig]);

  const linesQuery = usePendingAccessoryLinesQuery({ driverUuid, extraFilters });

  const { onOpenLoad } = useEntityDetailUrlOpeners();
  const columns = useMemo(() => getPendingAccessoryColumns(onOpenLoad), [onOpenLoad]);

  const includeMutation = useIncludeAccessoryLineMutation();

  const include = async (lineUuids: string[]) => {
    if (!lineUuids.length) return;
    try {
      for (const lineUuid of lineUuids) {
        await includeMutation.mutateAsync({ lineUuid, dplUuid, payrollRunUuid });
      }
      showSuccessToast(
        `Included ${lineUuids.length} accessor${lineUuids.length === 1 ? "y" : "ies"}.`,
      );
      onIncluded?.();
    } catch (error) {
      showErrorToast(getApiErrorMessage(error, "Could not include the selected accessories."));
    }
  };

  // Rendered both in normal mode (toolbar-left) and selection mode (alongside
  // the Include button), so "Back" stays put while rows are selected.
  const backButton = onBack ? (
    <Button size="sm" variant="ghost" className="h-9" onClick={onBack}>
      <ArrowLeft className="mr-1.5 h-3.5 w-3.5" /> Back
    </Button>
  ) : null;

  return (
    <div className="flex max-h-[min(720px,70vh)] min-h-[320px] flex-col">
      <DataGridTable
        tableId={`include-accessory-${dplUuid}`}
        columns={columns}
        data={linesQuery.rows}
        getRowId={(row) => row.uuid}
        isLoading={linesQuery.isLoading}
        toolbarVariant="bar"
        renderToolbarLeft={() => (
          <div className="flex items-center gap-2">
            {backButton}
            <QueryFilterButton
              config={queryConfig}
              isLoading={isConfigLoading}
              activeCount={activeFieldCount(rules)}
              open={filtersOpen}
              onOpenChange={setFiltersOpen}
              className={toolbarIconButtonClass}
            />
          </div>
        )}
        renderBeforeBody={
          <>
            <QueryFilterError
              isError={linesQuery.isError}
              error={linesQuery.error}
              fallback="Failed to load pending accessories"
              onRetry={() => void linesQuery.refetch()}
              isRetrying={linesQuery.isFetching}
            />
            <QueryFilterPanel
              config={queryConfig}
              rules={rules}
              onChange={setRules}
              fields={fields}
              open={filtersOpen}
            />
          </>
        }
        enableSelection
        renderBulkActions={(selected, _table, { clearSelection }) => (
          <div className="flex items-center gap-2">
            {backButton}
            <BulkActionButton
              tone="success"
              selectedCount={selected.length}
              onClearSelection={clearSelection}
              label={includeMutation.isPending ? "Including…" : "Include"}
              icon={<Plus className="h-4 w-4" />}
              disabled={includeMutation.isPending}
              onClick={() => void include(selected.map((line) => line.uuid))}
            />
          </div>
        )}
        compactLayout
        flushToolbar
        unclippedToolbar
        virtualized={false}
        estimatedRowHeight={44}
        enableUserColumnPinLeft={false}
        enableUserColumnPinRight={false}
      />
    </div>
  );
}
