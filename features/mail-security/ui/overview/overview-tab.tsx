"use client";

import { useState } from "react";

import { useEmailGrantsQuery } from "@/entities/email";
import { ScanModeNotice, useMailboxPolicyQuery, useOrgPolicyQuery } from "@/entities/mail-security";
import type { MailSecurityMailSecurityStatsScope } from "@/shared/api/generated/models";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { SegmentedControl } from "@/shared/ui";
import { ReportingBoundary } from "@/shared/ui/error-boundary";

import { StatsCurrentWeek } from "./stats-current-week";
import { StatsLatestDigest } from "./stats-latest-digest";
import { StatsTrendChart } from "./stats-trend-chart";
import { StatsWeekVectors } from "./stats-week-vectors";

const SCOPE_OPTIONS: { value: MailSecurityMailSecurityStatsScope; label: string }[] = [
  { value: "me", label: "My mail" },
  { value: "org", label: "Organization" },
];

/**
 * Why the page may be quiet: admins read the org policy's `scan_mode`;
 * everyone else the first mailbox's policy (the org policy is a 403 for them,
 * and every mailbox carries the org's mode).
 */
function OverviewScanModeNotice({ canReadOrg }: { canReadOrg: boolean }) {
  const orgPolicy = useOrgPolicyQuery({ enabled: canReadOrg });
  const grants = useEmailGrantsQuery(!canReadOrg);
  const firstGrant = canReadOrg ? undefined : grants.data?.[0]?.uuid;
  const mailboxPolicy = useMailboxPolicyQuery(firstGrant);
  const scanMode = canReadOrg ? orgPolicy.data?.scan_mode : mailboxPolicy.data?.scan_mode;
  return <ScanModeNotice scanMode={scanMode} />;
}

/**
 * Cyber defense › Overview (spec §5), in the order the questions come: is
 * anything wrong this week (the opening card), is it getting worse (the 12-week
 * trend) and how did they try (this week's attack types), then last Monday's
 * digest. The scan-mode notice leads when scanning is off or on trial — it
 * explains a quiet page. "Me / Organization" sits in the opening card and
 * switches the counts and the trend, only with `mail_security:read`
 * (`scope=org` is a 403 otherwise).
 */
export function OverviewTab() {
  const canReadOrg = useCan(PERMISSIONS.MAIL_SECURITY_READ);
  const [pickedScope, setPickedScope] = useState<MailSecurityMailSecurityStatsScope>("me");
  const scope = canReadOrg ? pickedScope : "me";

  return (
    <div className="flex flex-col gap-3">
      <ReportingBoundary name="mail-security-overview-scan-mode">
        <OverviewScanModeNotice canReadOrg={canReadOrg} />
      </ReportingBoundary>
      <ReportingBoundary name="mail-security-overview-current-week">
        <StatsCurrentWeek
          scope={scope}
          scopeSwitch={
            canReadOrg ? (
              <SegmentedControl
                ariaLabel="Whose mail"
                value={scope}
                onValueChange={(next) => setPickedScope(next === "org" ? "org" : "me")}
                options={SCOPE_OPTIONS}
              />
            ) : null
          }
        />
      </ReportingBoundary>
      <div className="grid gap-3 xl:grid-cols-3">
        <ReportingBoundary name="mail-security-overview-trend">
          <StatsTrendChart scope={scope} className="xl:col-span-2" />
        </ReportingBoundary>
        <ReportingBoundary name="mail-security-overview-vectors">
          <StatsWeekVectors scope={scope} />
        </ReportingBoundary>
      </div>
      <ReportingBoundary name="mail-security-overview-digest">
        <StatsLatestDigest />
      </ReportingBoundary>
    </div>
  );
}
