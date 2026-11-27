"use client";

import { PERMISSIONS, useCan } from "@/shared/rbac";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { CompactErrorFallback } from "@/shared/ui/error-boundary";
import { SettingsPageHeader } from "@/shared/ui/settings-page";

import { useClaimSettings } from "../hooks/use-claim-settings";
import { ClaimSettingsForm } from "./claim-settings-form";

/**
 * Administration › Safety › Claim settings › Fault decision (handoff safety 11
 * "Settings"): days to decide fault and the driver's part of a shared fault,
 * per company. The tab wraps it in `RequireSingleCompany`; the route guard is
 * `claim:read`; saving needs `claim:settings`.
 */
export function ClaimSettingsPage() {
  const query = useClaimSettings();
  const canEdit = useCan(PERMISSIONS.CLAIM_SETTINGS);

  return (
    <div className="flex min-h-full flex-col gap-3 px-4 pt-4">
      <SettingsPageHeader
        title="Fault decision"
        description="Set how long safety has to decide fault on an incident, and the driver's default part of a shared fault."
      />
      {query.isPending ? (
        <Skeleton className="h-48 rounded-2xl" aria-busy />
      ) : query.isError || !query.data ? (
        <CompactErrorFallback
          message="Couldn't load the claim settings."
          onRetry={() => void query.refetch()}
        />
      ) : (
        <ClaimSettingsForm settings={query.data} canEdit={canEdit} />
      )}
    </div>
  );
}
