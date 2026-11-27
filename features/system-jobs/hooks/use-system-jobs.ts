"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import {
  systemJobsListSystemJobs,
  systemJobsRunSystemJobNow,
  systemJobsSetSystemJobAlerts,
} from "@/shared/api/generated/system-jobs/system-jobs";
import type { SystemJobRead } from "@/shared/api/generated/models";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { showApiErrorToast, showInfoToast } from "@/shared/ui/toast-helpers";

import { systemJobsKeys } from "../api/query-keys";
import { anyJobRunning } from "../lib";
import { RUNNING_POLL_MS, type AlertChannel } from "../model";
import { useScopeKey } from "@/shared/tenancy";

const replaceJob = (jobs: SystemJobRead[] | undefined, next: SystemJobRead) =>
  jobs?.map((job) => (job.key === next.key ? next : job));

/**
 * `GET /core/system-jobs` — off without `system_job:read`. Polls while any job is
 * running so the pill and "last run" settle without a reload.
 */
export const useSystemJobsQuery = () => {
  const scopeKey = useScopeKey();
  const canRead = useCan(PERMISSIONS.SYSTEM_JOB_READ);
  return useQuery({
    queryKey: systemJobsKeys.jobs(scopeKey),
    queryFn: () => systemJobsListSystemJobs(),
    enabled: canRead && Boolean(scopeKey),
    refetchInterval: (query) => (anyJobRunning(query.state.data) ? RUNNING_POLL_MS : false),
  });
};

type SetAlertsVars = { jobKey: string; channels: AlertChannel[] };

/**
 * "Alerts go to" — `PUT /core/system-jobs/{job_key}/alerts`, saved on every toggle.
 * Optimistic: the pills flip at once and roll back if the backend refuses
 * (e.g. Telegram not connected → 422 with a sentence, shown as the toast).
 */
export const useSetSystemJobAlertsMutation = () => {
  const scopeKey = useScopeKey();
  const queryClient = useQueryClient();
  const key = systemJobsKeys.jobs(scopeKey);
  return useMutation({
    mutationKey: ["system-jobs", "alerts"],
    mutationFn: ({ jobKey, channels }: SetAlertsVars) =>
      systemJobsSetSystemJobAlerts(jobKey, { channels }),
    onMutate: async ({ jobKey, channels }) => {
      await queryClient.cancelQueries({ queryKey: key });
      const previous = queryClient.getQueryData<SystemJobRead[]>(key);
      queryClient.setQueryData<SystemJobRead[]>(key, (jobs) =>
        jobs?.map((job) => (job.key === jobKey ? { ...job, alert_channels: channels } : job)),
      );
      return { previous };
    },
    onError: (error, _vars, context) => {
      if (context?.previous) queryClient.setQueryData(key, context.previous);
      showApiErrorToast(error, "Could not save where the alerts go.");
    },
    onSuccess: (job) => {
      queryClient.setQueryData<SystemJobRead[]>(key, (jobs) => replaceJob(jobs, job));
    },
  });
};

/**
 * "Run now" — `POST /core/system-jobs/{job_key}/run` (202, the job comes back
 * `running`). 409 while one is already running, 503 when it couldn't be queued:
 * the backend's sentence is the toast.
 */
export const useRunSystemJobNowMutation = () => {
  const scopeKey = useScopeKey();
  const queryClient = useQueryClient();
  const key = systemJobsKeys.jobs(scopeKey);
  return useMutation({
    mutationKey: ["system-jobs", "run"],
    mutationFn: (jobKey: string) => systemJobsRunSystemJobNow(jobKey),
    onSuccess: (job) => {
      queryClient.setQueryData<SystemJobRead[]>(key, (jobs) => replaceJob(jobs, job));
      showInfoToast(`${job.title} started`, "We'll let you know when it finishes.");
    },
    onError: (error) => {
      showApiErrorToast(error, "Could not start the job.");
      void queryClient.invalidateQueries({ queryKey: key });
    },
  });
};
