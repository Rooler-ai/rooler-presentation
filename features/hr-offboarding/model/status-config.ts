import {
  Ban,
  CheckCircle2,
  CircleDashed,
  CirclePlay,
  ShieldAlert,
  type LucideIcon,
} from "lucide-react";

import { OffboardingStatus, OffboardingTaskStatus } from "./types";

export interface StatusInfo {
  label: string;
  /** Tailwind tint classes for the badge. */
  badge: string;
  icon: LucideIcon;
}

/** Process-level lifecycle (not_started → in_progress → completed). */
export const OFFBOARDING_STATUS_INFO: Record<OffboardingStatus, StatusInfo> = {
  [OffboardingStatus.not_started]: {
    label: "Not started",
    badge: "bg-muted text-muted-foreground",
    icon: CircleDashed,
  },
  [OffboardingStatus.in_progress]: {
    label: "In progress",
    badge: "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300",
    icon: CirclePlay,
  },
  [OffboardingStatus.blocked]: {
    label: "Blocked",
    badge: "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300",
    icon: ShieldAlert,
  },
  [OffboardingStatus.completed]: {
    label: "Completed",
    badge: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300",
    icon: CheckCircle2,
  },
  [OffboardingStatus.cancelled]: {
    label: "Cancelled",
    badge: "bg-rose-100 text-rose-700 dark:bg-rose-900/30 dark:text-rose-300",
    icon: Ban,
  },
};

export const OFFBOARDING_STATUS_OPTIONS = Object.entries(OFFBOARDING_STATUS_INFO).map(
  ([value, info]) => ({ value: value as OffboardingStatus, label: info.label }),
);

/** Task-instance lifecycle (pending → in_progress → completed / skipped / blocked). */
export const TASK_STATUS_INFO: Record<OffboardingTaskStatus, StatusInfo> = {
  [OffboardingTaskStatus.pending]: {
    label: "Pending",
    badge: "bg-muted text-muted-foreground",
    icon: CircleDashed,
  },
  [OffboardingTaskStatus.in_progress]: {
    label: "In progress",
    badge: "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300",
    icon: CirclePlay,
  },
  [OffboardingTaskStatus.awaiting_approval]: {
    label: "Awaiting approval",
    badge: "bg-violet-100 text-violet-700 dark:bg-violet-900/30 dark:text-violet-300",
    icon: ShieldAlert,
  },
  [OffboardingTaskStatus.blocked]: {
    label: "Blocked",
    badge: "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300",
    icon: ShieldAlert,
  },
  [OffboardingTaskStatus.completed]: {
    label: "Completed",
    badge: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300",
    icon: CheckCircle2,
  },
  [OffboardingTaskStatus.skipped]: {
    label: "Skipped",
    badge: "bg-slate-100 text-slate-700 dark:bg-slate-900/30 dark:text-slate-300",
    icon: Ban,
  },
};
