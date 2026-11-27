import type { GroupSettingsUpdate } from "@/shared/api/generated/models";

/** The `notify_*` switches of a connected group (`GroupSettingsUpdate`). */
export type GroupNotifyKey = Exclude<keyof GroupSettingsUpdate, "language">;

export type GroupNotifyOption = {
  key: GroupNotifyKey;
  label: string;
  description: string;
};

/** Every switch, in the order the Telegram page shows them. */
export const GROUP_NOTIFY_OPTIONS: readonly GroupNotifyOption[] = [
  { key: "notify_loads", label: "Loads", description: "Loads dispatched, appointment changes" },
  {
    key: "notify_requests",
    label: "Driver requests",
    description: "Status-change requests created or decided",
  },
  { key: "notify_issues", label: "Issues", description: "Issues reported or assigned" },
  { key: "notify_pti", label: "PTI", description: "PTI reminders and failed-step alerts" },
  {
    key: "notify_safety_events",
    label: "Safety events",
    description: "Telematics safety events, with review buttons",
  },
];

/**
 * What a connect code is for (`GroupConnectCodeCreate.purpose`; the backend's
 * `CONNECT_PURPOSES`). `null` = a regular group: loads, requests, issues, PTI.
 * `safety_events` also needs `safety_event:read`; a group new to Rooler then
 * gets safety events only.
 */
export type GroupConnectPurpose = "safety_events" | null;

/** A group as the connect dialog watches it — `GroupRead` or `SafetyGroupRead`. */
export type WatchedGroup = {
  uuid: string;
  title?: string | null;
  connected_at?: string | null;
};
