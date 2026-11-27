"use client";

import { hasAnyPermission, PERMISSIONS, usePermissions } from "@/shared/rbac";

import type { AnalyticsPeriod } from "../../model/types";
import { ReportGroup } from "../report-group";
import { CandidateCorrelationCard } from "./candidate-correlation-card";
import { DriverTerminationsChart } from "./driver-terminations-chart.lazy";
import { PayComparisonCard } from "./pay-comparison-card";
import { RecruiterFrequencyCard } from "./recruiter-frequency-card";
import { RecruiterScoreCard } from "./recruiter-score-card";

/**
 * People analytics: everything about the workforce rather than the freight.
 *
 * Two permission tiers live on this one tab. Workforce (terminations, pay
 * comparison) answers to the `analytics:read` that already guards the whole
 * section, so it is always here. The recruiter-call reports sit behind the
 * narrower `analytics_recruiter_calls:read` (owner/admin only), so that group
 * disappears for everyone else instead of showing three refusals.
 */
export function AnalyticsHrTab({ period }: { period: AnalyticsPeriod }) {
  // Permissive while auth/me is unresolved, so the group doesn't flash in.
  const canReadRecruiterCalls = hasAnyPermission(usePermissions(), [
    PERMISSIONS.ANALYTICS_RECRUITER_CALLS_READ,
  ]);

  return (
    <div className="flex flex-col gap-8">
      <ReportGroup
        title="Workforce"
        caption="Who left, and what the company is paying the drivers who stayed."
      >
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <DriverTerminationsChart period={period} />
          <PayComparisonCard period={period} />
        </div>
      </ReportGroup>

      {canReadRecruiterCalls ? (
        <ReportGroup
          title="Recruiting calls"
          caption="Ingested from RingCentral and scored in the background — a period ending today keeps filling in for a while."
        >
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <RecruiterFrequencyCard period={period} />
            <RecruiterScoreCard period={period} />
            <div className="lg:col-span-2">
              <CandidateCorrelationCard period={period} />
            </div>
          </div>
        </ReportGroup>
      ) : null}
    </div>
  );
}
