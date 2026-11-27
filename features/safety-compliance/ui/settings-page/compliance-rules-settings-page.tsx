"use client";

import { Skeleton } from "@/shared/ui/components/skeleton";
import { CompactErrorFallback } from "@/shared/ui/error-boundary";
import { SettingsPageHeader } from "@/shared/ui/settings-page";

import { useComplianceSettings } from "../../hooks/use-compliance-queries";
import { ComplianceRulesSettingsForm } from "./compliance-rules-settings-form";

/**
 * Administration › Safety › Compliance rules (handoff 05 `GET` / `PUT
 * /compliance/settings`): whether compliance blocks refuse dispatch or only
 * warn, the operation type and insurance minimum, and the yearly random
 * testing rates. One form with a sticky Discard / Save bar.
 */
export function ComplianceRulesSettingsPage() {
  const query = useComplianceSettings();

  return (
    <div className="flex min-h-full flex-col gap-3 px-4 pt-4">
      <SettingsPageHeader
        title="Compliance rules"
        description="Decide whether compliance problems stop dispatch, which insurance minimum applies to you, and your random drug and alcohol testing rates."
      />

      {query.isPending ? (
        <div className="flex flex-col gap-3" aria-busy>
          <Skeleton className="h-48 rounded-2xl" />
          <Skeleton className="h-36 rounded-2xl" />
          <Skeleton className="h-40 rounded-2xl" />
        </div>
      ) : query.isError || !query.data ? (
        <CompactErrorFallback
          message="Couldn't load the compliance rules."
          onRetry={() => void query.refetch()}
        />
      ) : (
        <ComplianceRulesSettingsForm settings={query.data} />
      )}
    </div>
  );
}
