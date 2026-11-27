"use client";

import { useMemo, useState } from "react";

import type { PayableMethod, PayableMethodsRead } from "@/shared/api/generated/models";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { ReportingBoundary } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { CompactErrorFallback } from "@/shared/ui/error-boundary";
import { IconEdit02, IconPlus } from "@/shared/ui/icons";
import { SettingRow, SettingsSection } from "@/shared/ui/settings-page";

import { ALL_PAYABLE_METHODS } from "../../lib/all-payable-methods";
import { usePayableMethodsListQuery } from "../../hooks/use-company-payable-methods-query";
import { PayableMethodEditDialog } from "./payable-method-edit-dialog";

/** The bordered 32px icon button of the settings cards. */
const iconButtonClass =
  "size-8 shrink-0 rounded-lg border border-line bg-surface p-0 text-label hover:text-primary [&_svg]:size-4";

const StatusChip = ({ configured }: { configured: boolean }) => (
  <span className="inline-flex h-6 items-center rounded-[14px] bg-surface-secondary px-2 text-xs leading-[18px] font-medium text-label-secondary">
    {configured ? "Configured" : "Not configured"}
  </span>
);

function PayableMethodsContent() {
  const listQuery = usePayableMethodsListQuery();
  const canUpdate = useCan(PERMISSIONS.COMPANY_CONFIG_UPDATE);
  const [editingMethod, setEditingMethod] = useState<PayableMethod | null>(null);

  const byMethod = useMemo(() => {
    const rows = listQuery.data ?? [];
    const map: Partial<Record<PayableMethod, PayableMethodsRead>> = {};
    for (const row of rows) {
      map[row.methods] = row;
    }
    return map;
  }, [listQuery.data]);

  return (
    <SettingsSection
      id="company-payable-methods"
      title="Payable methods"
      description="Configure payment resources per method. Use Configure if the row does not exist yet."
    >
      {listQuery.data ? (
        ALL_PAYABLE_METHODS.map((method) => {
          const isConfigured = Boolean(byMethod[method]);
          return (
            <SettingRow
              key={method}
              label={method}
              badge={<StatusChip configured={isConfigured} />}
              control={
                canUpdate ? (
                  <Button
                    type="button"
                    variant="ghost"
                    className={iconButtonClass}
                    aria-label={isConfigured ? `Edit ${method}` : `Configure ${method}`}
                    title={isConfigured ? "Edit" : "Configure"}
                    onClick={() => setEditingMethod(method)}
                  >
                    {isConfigured ? <IconEdit02 aria-hidden /> : <IconPlus aria-hidden />}
                  </Button>
                ) : null
              }
            />
          );
        })
      ) : listQuery.isError ? (
        <div className="p-3">
          <CompactErrorFallback
            message="Couldn't load the payable methods."
            onRetry={() => void listQuery.refetch()}
          />
        </div>
      ) : (
        <div className="flex flex-col gap-2 p-3" aria-busy>
          {ALL_PAYABLE_METHODS.map((method) => (
            <Skeleton key={method} className="h-9 rounded-xl" />
          ))}
        </div>
      )}

      {editingMethod !== null ? (
        <PayableMethodEditDialog
          method={editingMethod}
          existing={byMethod[editingMethod]}
          onClose={() => setEditingMethod(null)}
        />
      ) : null}
    </SettingsSection>
  );
}

/**
 * Administration › Accounting › Payable methods — one row per supported method
 * (a fixed list, so no "Add") with its Configured / Not configured chip and, with
 * `company_config:update`, an icon button that opens the method's edit dialog
 * (Configure when the row does not exist yet, Edit otherwise).
 */
export const CompanyPayableMethodsSection = () => (
  <ReportingBoundary name="company-payable-methods" variant="compact">
    <PayableMethodsContent />
  </ReportingBoundary>
);
