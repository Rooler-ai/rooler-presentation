"use client";

import type { ReactNode } from "react";

import type { SystemJobRead } from "@/shared/api/generated/models";
import { Button } from "@/shared/ui/components/button";
import { Spinner } from "@/shared/ui/components/spinner";
import { IconPlay } from "@/shared/ui/icons";
import { OutlineStatusBadge } from "@/shared/ui/outline-status-badge";
import { SettingRow } from "@/shared/ui/settings-page";

import { formatSince, lastRunAt, nextRunLabel, runStatusMeta, systemJobHref } from "../lib";
import type { AlertChannel } from "../model";
import { AlertChannelToggles } from "./alert-channel-toggles";
import { ScopedLink } from "@/shared/ui";

type SystemJobRowProps = {
  job: SystemJobRead;
  canRun: boolean;
  isStarting: boolean;
  onRunNow: (job: SystemJobRead) => void;
  onToggleChannel: (job: SystemJobRead, channel: AlertChannel) => void;
};

const Meta = ({ label, children }: { label: string; children: ReactNode }) => (
  <span className="inline-flex items-center gap-1.5">
    <span className="text-label-tertiary">{label}</span>
    <span className="text-label">{children}</span>
  </span>
);

/** One always-on job: what it does, schedule, last / next run, last event, alerts, Run now. */
export function SystemJobRow({
  job,
  canRun,
  isStarting,
  onRunNow,
  onToggleChannel,
}: SystemJobRowProps) {
  const lastRun = job.last_run;
  const lastRunWhen = formatSince(lastRunAt(job));
  const status = lastRun ? runStatusMeta(job.running ? "running" : lastRun.status) : null;
  const nextRun = nextRunLabel(job);
  const lastEvent = formatSince(job.last_event_at);
  const href = systemJobHref(job.link);
  const busy = job.running || isStarting;

  return (
    <SettingRow
      label={job.title}
      description={job.description}
      control={
        canRun && job.can_run_now ? (
          <Button
            variant="outline"
            size="sm"
            disabled={busy}
            onClick={() => onRunNow(job)}
            aria-label={`Run ${job.title} now`}
          >
            {busy ? <Spinner className="size-4" /> : <IconPlay className="size-4" aria-hidden />}
            {busy ? "Running…" : "Run now"}
          </Button>
        ) : null
      }
    >
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs leading-[18px]">
        <Meta label="Schedule">{job.schedule_text}</Meta>
        <Meta label="Last run">
          {lastRun ? (
            <span className="inline-flex items-center gap-1.5">
              {lastRunWhen ?? "—"}
              {status ? (
                <OutlineStatusBadge label={status.label} className={status.className} />
              ) : null}
              {lastRun.manual ? <span className="text-label-tertiary">(run by hand)</span> : null}
            </span>
          ) : (
            "Not yet"
          )}
        </Meta>
        {nextRun ? <Meta label="Next run">{nextRun}</Meta> : null}
        {job.last_event_at !== undefined && job.last_event_at !== null ? (
          <Meta label="Last event">{lastEvent ?? "—"}</Meta>
        ) : null}
        {href ? (
          <ScopedLink href={href} className="font-medium text-accent-blue hover:underline">
            Open
          </ScopedLink>
        ) : null}
      </div>
      {lastRun?.status === "failed" && lastRun.error && !job.running ? (
        <p className="text-xs leading-[18px] text-accent-red">{lastRun.error}</p>
      ) : lastRun?.summary && !job.running ? (
        <p className="text-xs leading-[18px] text-label-secondary">{lastRun.summary}</p>
      ) : null}
      <AlertChannelToggles
        job={job}
        canEdit={canRun}
        onToggle={(channel) => onToggleChannel(job, channel)}
      />
    </SettingRow>
  );
}
