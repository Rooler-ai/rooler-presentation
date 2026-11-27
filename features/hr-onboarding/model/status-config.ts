import {
  Ban,
  CheckCircle2,
  CircleDashed,
  CirclePlay,
  ShieldAlert,
  type LucideIcon,
} from "lucide-react";

import { OnboardingStatus, OnboardingTaskStatus } from "./types";

export interface StatusInfo {
  label: string;
  /** Tailwind tint classes for the badge. */
  badge: string;
  icon: LucideIcon;
}

/** Process-level lifecycle (not_started → in_progress → completed). */
export const ONBOARDING_STATUS_INFO: Record<OnboardingStatus, StatusInfo> = {
  [OnboardingStatus.not_started]: {
    label: "Not started",
    badge: "bg-muted text-muted-foreground",
    icon: CircleDashed,
  },
  [OnboardingStatus.in_progress]: {
    label: "In progress",
    badge: "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300",
    icon: CirclePlay,
  },
  [OnboardingStatus.blocked]: {
    label: "Blocked",
    badge: "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300",
    icon: ShieldAlert,
  },
  [OnboardingStatus.completed]: {
    label: "Completed",
    badge: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300",
    icon: CheckCircle2,
  },
  [OnboardingStatus.cancelled]: {
    label: "Cancelled",
    badge: "bg-rose-100 text-rose-700 dark:bg-rose-900/30 dark:text-rose-300",
    icon: Ban,
  },
};

export const ONBOARDING_STATUS_OPTIONS = Object.entries(ONBOARDING_STATUS_INFO).map(
  ([value, info]) => ({ value: value as OnboardingStatus, label: info.label }),
);

/** Task-instance lifecycle (pending → in_progress → completed / skipped / blocked). */
export const TASK_STATUS_INFO: Record<OnboardingTaskStatus, StatusInfo> = {
  [OnboardingTaskStatus.pending]: {
    label: "Pending",
    badge: "bg-muted text-muted-foreground",
    icon: CircleDashed,
  },
  [OnboardingTaskStatus.in_progress]: {
    label: "In progress",
    badge: "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300",
    icon: CirclePlay,
  },
  [OnboardingTaskStatus.awaiting_approval]: {
    label: "Awaiting approval",
    badge: "bg-violet-100 text-violet-700 dark:bg-violet-900/30 dark:text-violet-300",
    icon: ShieldAlert,
  },
  [OnboardingTaskStatus.blocked]: {
    label: "Blocked",
    badge: "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300",
    icon: ShieldAlert,
  },
  [OnboardingTaskStatus.completed]: {
    label: "Completed",
    badge: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300",
    icon: CheckCircle2,
  },
  [OnboardingTaskStatus.skipped]: {
    label: "Skipped",
    badge: "bg-slate-100 text-slate-700 dark:bg-slate-900/30 dark:text-slate-300",
    icon: Ban,
  },
};
