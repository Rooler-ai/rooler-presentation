/**
 * System jobs domain constants. The DTOs are the generated `SystemJobRead` /
 * `SystemJobRunRead` (`@/shared/api/generated/models`).
 */

/** "Alerts go to" channels, in display order (`SystemJobAlertsUpdate.channels`). */
export const ALERT_CHANNELS = ["in_app", "telegram", "email"] as const;

export type AlertChannel = (typeof ALERT_CHANNELS)[number];

export const ALERT_CHANNEL_LABELS: Record<AlertChannel, string> = {
  in_app: "In app",
  telegram: "Telegram",
  email: "Email",
};

/** `alert_channels: []` — the backend's wording. */
export const NO_ALERTS_TEXT = "No alerts. Results still show in Tasks.";

/** `SystemJobRunRead.status`. */
export type SystemJobRunStatus = "running" | "succeeded" | "failed";

/** How often the list refetches while a job is running. */
export const RUNNING_POLL_MS = 5_000;
