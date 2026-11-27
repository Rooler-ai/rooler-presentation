import { formatDistanceStrict } from "date-fns";

import type { SystemJobRead } from "@/shared/api/generated/models";
import { formatRelativeDayTime } from "@/shared/lib/format-relative-day-time";

import { ALERT_CHANNELS, ALERT_CHANNEL_LABELS, NO_ALERTS_TEXT, type AlertChannel } from "../model";

export type RunStatusMeta = {
  label: string;
  /** Text colour class for `OutlineStatusBadge`. */
  className: string;
};

const RUN_STATUS_META: Record<string, RunStatusMeta> = {
  running: { label: "Running", className: "text-accent-blue" },
  succeeded: { label: "OK", className: "text-accent-green" },
  failed: { label: "Failed", className: "text-accent-red" },
};

/** `last_run.status` → pill label + tone (unknown statuses render as-is, neutral). */
export const runStatusMeta = (status: string): RunStatusMeta =>
  RUN_STATUS_META[status] ?? { label: status, className: "text-label-secondary" };

const parse = (value: string | null | undefined): Date | null => {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
};

/** ISO → "5 minutes ago" / "in 3 hours"; null when missing or unreadable. */
export const formatSince = (
  value: string | null | undefined,
  now: Date = new Date(),
): string | null => {
  const date = parse(value);
  return date ? formatDistanceStrict(date, now, { addSuffix: true }) : null;
};

/** When the last run happened — its finish, else its start. */
export const lastRunAt = (job: Pick<SystemJobRead, "last_run">): string | null =>
  job.last_run?.finished_at ?? job.last_run?.started_at ?? null;

/** "Next run" text: the backend's own wording ("Always listening") or "Today, 10:00 PM". */
export const nextRunLabel = (
  job: Pick<SystemJobRead, "next_run_text" | "next_run_at">,
  now: Date = new Date(),
): string | null => {
  if (job.next_run_text) return job.next_run_text;
  return parse(job.next_run_at) ? formatRelativeDayTime(job.next_run_at, now) : null;
};

export const isAlertChannel = (value: string): value is AlertChannel =>
  (ALERT_CHANNELS as readonly string[]).includes(value);

/** Turn one channel on/off; the result keeps the display order and drops unknowns. */
export const toggleAlertChannel = (
  channels: readonly string[] | undefined,
  channel: AlertChannel,
): AlertChannel[] => {
  const current = new Set((channels ?? []).filter(isAlertChannel));
  if (current.has(channel)) current.delete(channel);
  else current.add(channel);
  return ALERT_CHANNELS.filter((c) => current.has(c));
};

/** "In app, Email" or the "No alerts" sentence. */
export const alertChannelsSummary = (channels: readonly string[] | undefined): string => {
  const known = ALERT_CHANNELS.filter((c) => channels?.includes(c));
  return known.length ? known.map((c) => ALERT_CHANNEL_LABELS[c]).join(", ") : NO_ALERTS_TEXT;
};

/** Whether the caller may pick this channel (Telegram stays off until it's connected). */
export const isChannelAvailable = (
  job: Pick<SystemJobRead, "channels_available">,
  channel: AlertChannel,
): boolean => job.channels_available[channel] !== false;

const LINK_PATHS: Record<string, string> = {
  compliance: "safety/compliance",
  inspections: "safety/inspection",
  signatures: "esign",
};

/** `SystemJobRead.link` (a module key) → the in-app page its results live on. */
export const systemJobHref = (link: string): string | null => {
  const path = LINK_PATHS[link];
  return path ? `/${path}` : null;
};

export const anyJobRunning = (jobs: readonly Pick<SystemJobRead, "running">[] | undefined) =>
  Boolean(jobs?.some((job) => job.running));

/** The toast for a run-now that just finished (`null` while it's still running). */
export const finishedRunToast = (
  job: Pick<SystemJobRead, "title" | "running" | "last_run">,
): { tone: "success" | "error"; message: string } | null => {
  if (job.running || !job.last_run || job.last_run.status === "running") return null;
  if (job.last_run.status === "failed") {
    const reason = job.last_run.error?.trim();
    return { tone: "error", message: `${job.title} failed${reason ? `: ${reason}` : "."}` };
  }
  const summary = job.last_run.summary?.trim();
  return { tone: "success", message: `${job.title} finished${summary ? `: ${summary}` : "."}` };
};
