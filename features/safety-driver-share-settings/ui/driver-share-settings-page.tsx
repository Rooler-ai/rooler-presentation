"use client";

import { PERMISSIONS, useCan } from "@/shared/rbac";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { CompactErrorFallback } from "@/shared/ui/error-boundary";
import { SettingsPageHeader } from "@/shared/ui/settings-page";

import { useDriverShareSettings } from "../hooks/use-driver-share-settings";
import { DriverShareSettingsForm } from "./driver-share-settings-form";

/**
 * Administration › Safety › Driver's share (handoff safety 12 §3): the rules
 * that split a company's damage cost with the driver, the default
 * deductibles, the cap per incident by contract type, and the driver's part
 * of a shared fault. Route guard: `pay_decision:read`; saving needs
 * `pay_rule:manage`. Per company — the route wraps it in `RequireSingleCompany`.
 */
export function DriverShareSettingsPage() {
  const query = useDriverShareSettings();
  const canEdit = useCan(PERMISSIONS.PAY_RULE_MANAGE);

  return (
    <div className="flex min-h-full flex-col gap-3 px-4 pt-4 pb-6">
      <SettingsPageHeader
        title="Driver's share"
        description="Set how a company's damage cost splits with the driver: the rules, the default deductibles, and the cap per incident."
      />
      {query.isPending ? (
        <div className="flex flex-col gap-3" aria-busy>
          <Skeleton className="h-64 rounded-2xl" />
          <Skeleton className="h-40 rounded-2xl" />
          <Skeleton className="h-40 rounded-2xl" />
        </div>
      ) : query.isError || !query.data ? (
        <CompactErrorFallback
          message="Couldn't load the driver's share settings."
          onRetry={() => void query.refetch()}
        />
      ) : (
        <DriverShareSettingsForm settings={query.data} canEdit={canEdit} />
      )}
    </div>
  );
}
