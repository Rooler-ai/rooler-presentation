"use client";

import { PERMISSIONS, useCan } from "@/shared/rbac";
import { showApiErrorToast, showSuccessToast, ScopedLink } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Spinner } from "@/shared/ui/components/spinner";
import { IconRefreshCw, IconSettings01 } from "@/shared/ui/icons";

import { useRunComplianceScan } from "../hooks/use-compliance-mutations";

import { ComplianceGuideButton } from "./compliance-guide";

/**
 * The Compliance page header's actions (right of the title): the info button
 * (how the board works — everyone), "Run now" starts the compliance scan
 * (`system_job:run`), "Settings" links to Administration › Safety ›
 * Compliance rules (`compliance:update`).
 */
export function ComplianceHeaderActions() {
  const canUpdate = useCan(PERMISSIONS.COMPLIANCE_UPDATE);
  const canRunJob = useCan(PERMISSIONS.SYSTEM_JOB_RUN);
  const scan = useRunComplianceScan();

  const runScan = () =>
    scan.mutate(undefined, {
      onSuccess: () => showSuccessToast("Compliance check started"),
      onError: (error) => showApiErrorToast(error, "Couldn't start the compliance check."),
    });

  return (
    <div className="flex items-center gap-2">
      <ComplianceGuideButton />
      {canRunJob ? (
        <Button variant="outline" disabled={scan.isPending} onClick={runScan}>
          {scan.isPending ? (
            <Spinner className="size-4" />
          ) : (
            <IconRefreshCw className="size-4" aria-hidden />
          )}
          Run now
        </Button>
      ) : null}
      {canUpdate ? (
        <Button variant="outline" asChild>
          <ScopedLink href={`/company-settings/compliance-rules`}>
            <IconSettings01 className="size-4" aria-hidden />
            Settings
          </ScopedLink>
        </Button>
      ) : null}
    </div>
  );
}
