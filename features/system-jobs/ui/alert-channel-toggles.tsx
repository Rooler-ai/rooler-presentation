"use client";

import type { SystemJobRead } from "@/shared/api/generated/models";
import { cn } from "@/shared/lib/cn";
import { IconCheck } from "@/shared/ui/icons";

import { alertChannelsSummary, isAlertChannel, isChannelAvailable } from "../lib";
import { ALERT_CHANNELS, ALERT_CHANNEL_LABELS, NO_ALERTS_TEXT, type AlertChannel } from "../model";

type AlertChannelTogglesProps = {
  job: SystemJobRead;
  /** Without `system_job:run` the row shows where alerts go, read-only. */
  canEdit: boolean;
  onToggle: (channel: AlertChannel) => void;
};

/** "Alerts go to": In app / Telegram / Email pills, each one saved on click. */
export function AlertChannelToggles({ job, canEdit, onToggle }: AlertChannelTogglesProps) {
  const selected = new Set((job.alert_channels ?? []).filter(isAlertChannel));
  const labelId = `system-job-${job.key}-alerts`;

  if (!canEdit) {
    return (
      <p className="text-xs leading-[18px] text-label-secondary">
        <span className="font-medium text-label">Alerts go to: </span>
        {alertChannelsSummary(job.alert_channels)}
      </p>
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <span id={labelId} className="text-xs leading-[18px] font-medium text-label">
        Alerts go to
      </span>
      <div role="group" aria-labelledby={labelId} className="flex flex-wrap gap-1.5">
        {ALERT_CHANNELS.map((channel) => {
          const on = selected.has(channel);
          const available = isChannelAvailable(job, channel);
          // A channel that's on stays clickable so it can still be turned off.
          const disabled = !available && !on;
          return (
            <button
              key={channel}
              type="button"
              aria-pressed={on}
              disabled={disabled}
              title={available ? undefined : "Connect Telegram first"}
              onClick={() => onToggle(channel)}
              className={cn(
                "inline-flex h-7 items-center gap-1 rounded-full border px-2.5 text-xs font-medium transition-colors",
                "focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none",
                "disabled:cursor-not-allowed disabled:opacity-50",
                on
                  ? "border-accent-blue bg-accent-blue/10 text-accent-blue"
                  : "border-line bg-surface text-label-secondary hover:bg-surface-secondary",
              )}
            >
              {on ? <IconCheck className="size-3.5" aria-hidden /> : null}
              {ALERT_CHANNEL_LABELS[channel]}
            </button>
          );
        })}
      </div>
      {selected.size === 0 ? (
        <span className="text-xs leading-[18px] text-label-tertiary">{NO_ALERTS_TEXT}</span>
      ) : null}
    </div>
  );
}
