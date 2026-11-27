"use client";

import { PERMISSIONS, useCan } from "@/shared/rbac";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { CompactErrorFallback } from "@/shared/ui/error-boundary";
import { SettingsPageHeader } from "@/shared/ui/settings-page";

import { usePayDecisionSettings } from "../hooks/use-pay-decision-settings";
import { PayDecisionSettingsForm } from "./pay-decision-settings-form";

/**
 * Administration › Safety › Pay decisions (handoff safety 12 §2, distinct from
 * the `/safety/pay-decisions` queue page): overdue days, the driver-notice
 * auto-close, the minimum-wage warning and its wage table, the unsafe driving
 * review, and the financial type each kind of decision writes with. One
 * company at a time; the route guard is `pay_decision:read`, saving needs
 * `pay_rule:manage`.
 */
export function PayDecisionSettingsPage() {
  const query = usePayDecisionSettings();
  const canEdit = useCan(PERMISSIONS.PAY_RULE_MANAGE);

  return (
    <div className="flex min-h-full flex-col gap-3 px-4 pt-4">
      <SettingsPageHeader
        title="Pay decisions"
        description="Set due days, the minimum-wage warning, the unsafe driving review, and which financial type each kind of decision writes with."
      />
      {query.isPending ? (
        <Skeleton className="h-48 rounded-2xl" aria-busy />
      ) : query.isError || !query.data ? (
        <CompactErrorFallback
          message="Couldn't load the pay decision settings."
          onRetry={() => void query.refetch()}
        />
      ) : (
        <PayDecisionSettingsForm settings={query.data} canEdit={canEdit} />
      )}
    </div>
  );
}
