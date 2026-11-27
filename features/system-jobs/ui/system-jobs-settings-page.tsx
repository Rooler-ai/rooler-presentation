"use client";

import { useEffect, useRef } from "react";

import type { SystemJobRead } from "@/shared/api/generated/models";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { ReportingBoundary } from "@/shared/ui";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { CompactErrorFallback } from "@/shared/ui/error-boundary";
import { SettingsPageHeader, SettingsSection } from "@/shared/ui/settings-page";
import { showErrorToast, showSuccessToast } from "@/shared/ui/toast-helpers";

import {
  useRunSystemJobNowMutation,
  useSetSystemJobAlertsMutation,
  useSystemJobsQuery,
} from "../hooks";
import { finishedRunToast, toggleAlertChannel } from "../lib";
import type { AlertChannel } from "../model";
import { SystemJobRow } from "./system-job-row";

/**
 * Toasts the result of each "Run now" started from this page once polling sees
 * the run finish.
 */
const useRunResultToasts = (jobs: SystemJobRead[] | undefined) => {
  const started = useRef(new Set<string>());
  useEffect(() => {
    if (!jobs) return;
    for (const job of jobs) {
      if (!started.current.has(job.key)) continue;
      const result = finishedRunToast(job);
      if (!result) continue;
      started.current.delete(job.key);
      if (result.tone === "success") showSuccessToast(result.message);
      else showErrorToast(result.message);
    }
  }, [jobs]);
  return started;
};

/**
 * Administration › General › System jobs (docs/guides/hr/12 "Always on"): the
 * jobs Rooler runs for the company and that can't be turned off — schedule, last
 * and next run, last event, "Alerts go to" (saved on each toggle) and "Run now"
 * where the job allows it. Actions need `system_job:run`.
 */
export function SystemJobsSettingsPage() {
  const canRun = useCan(PERMISSIONS.SYSTEM_JOB_RUN);
  const query = useSystemJobsQuery();
  const runNow = useRunSystemJobNowMutation();
  const setAlerts = useSetSystemJobAlertsMutation();
  const startedRuns = useRunResultToasts(query.data);

  const onRunNow = (job: SystemJobRead) => {
    runNow.mutate(job.key, {
      onSuccess: () => {
        startedRuns.current.add(job.key);
      },
    });
  };

  const onToggleChannel = (job: SystemJobRead, channel: AlertChannel) => {
    setAlerts.mutate({
      jobKey: job.key,
      channels: toggleAlertChannel(job.alert_channels, channel),
    });
  };

  return (
    <div className="flex min-h-full flex-col gap-3 px-4 pt-4 pb-4">
      <SettingsPageHeader
        title="System jobs"
        description="The jobs Rooler runs for your company: when each last ran, when it runs next, and who gets its alerts."
      />

      <ReportingBoundary name="system-jobs-list" variant="compact">
        {query.isPending ? (
          <div className="flex flex-col gap-3" aria-busy>
            <Skeleton className="h-80 rounded-2xl" />
          </div>
        ) : query.isError || !query.data ? (
          <CompactErrorFallback
            message="Couldn't load the system jobs."
            onRetry={() => void query.refetch()}
          />
        ) : (
          <SettingsSection
            id="system-jobs-always-on"
            title="Always on"
            description="These run for every carrier and can't be turned off. Results always show in Tasks."
          >
            {query.data.length === 0 ? (
              <p className="px-3 py-2.5 text-sm text-label-secondary">No system jobs.</p>
            ) : (
              query.data.map((job) => (
                <SystemJobRow
                  key={job.key}
                  job={job}
                  canRun={canRun}
                  isStarting={runNow.isPending && runNow.variables === job.key}
                  onRunNow={onRunNow}
                  onToggleChannel={onToggleChannel}
                />
              ))
            )}
          </SettingsSection>
        )}
      </ReportingBoundary>
    </div>
  );
}
