import { ThumbsDown, ThumbsUp, type LucideIcon } from "lucide-react";

import { FeedbackType } from "./types";

export interface FeedbackTypeInfo {
  label: string;
  icon: LucideIcon;
  /** Solid accent color used for chips and counters. */
  color: string;
  /** Tailwind text utility for badge labels. */
  textClass: string;
  /** Tailwind background utility for badge surface. */
  bgClass: string;
}

export const FEEDBACK_TYPE_CONFIG: Record<FeedbackType, FeedbackTypeInfo> = {
  [FeedbackType.positive]: {
    label: "Positive",
    icon: ThumbsUp,
    color: "#10b981",
    textClass: "text-emerald-700 dark:text-emerald-300",
    bgClass: "bg-emerald-100 dark:bg-emerald-900/30",
  },
  [FeedbackType.negative]: {
    label: "Negative",
    icon: ThumbsDown,
    color: "#f43f5e",
    textClass: "text-rose-700 dark:text-rose-300",
    bgClass: "bg-rose-100 dark:bg-rose-900/30",
  },
};
