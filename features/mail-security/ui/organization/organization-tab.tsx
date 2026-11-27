"use client";

import { ScanModeNotice, useOrgPolicyQuery } from "@/entities/mail-security";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { CompactErrorFallback, ReportingBoundary } from "@/shared/ui/error-boundary";

import { OrgListsSection } from "./org-lists-section";
import { OrgPolicyForm } from "./org-policy-form";

/**
 * Administration › Mail security (`mail_security:read`; editable with
 * `mail_security:manage`): the organization's policy — the on / off switch at
 * the top, actions by level, unknown domains, attachments, handling — then the
 * organization's approve / block lists. The policy and the lists each sit in
 * their own boundary.
 */
export function OrganizationTab() {
  const policy = useOrgPolicyQuery();

  return (
    <div className="flex flex-col gap-3 pb-20">
      <ScanModeNotice scanMode={policy.data?.scan_mode} />
      <ReportingBoundary name="mail-security-org-policy" variant="compact">
        {/* Data first: a failed background refetch keeps the data and must not unmount a dirty form. */}
        {policy.data ? (
          <OrgPolicyForm policy={policy.data} />
        ) : policy.isError ? (
          <CompactErrorFallback
            message="Couldn't load the mail security policy."
            onRetry={() => void policy.refetch()}
          />
        ) : (
          <div className="flex flex-col gap-3" aria-busy>
            <Skeleton className="h-24 rounded-2xl" />
            <Skeleton className="h-48 rounded-2xl" />
          </div>
        )}
      </ReportingBoundary>
      <ReportingBoundary name="mail-security-org-lists" variant="compact">
        <OrgListsSection />
      </ReportingBoundary>
    </div>
  );
}
