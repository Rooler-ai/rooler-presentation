import type { BatchStatus } from "./types";

export interface BatchStatusInfo {
  label: string;
  /** Token bg class for the table's status dot (`TableStatusDot`) — agrees with `textClass`. */
  color: string;
  /** Text colour for the outline status pill on the batch page header. */
  textClass: string;
  isActive: boolean;
}

export const BATCH_STATUS_CONFIG: Record<BatchStatus, BatchStatusInfo> = {
  queued: {
    label: "Queued",
    color: "bg-label-tertiary",
    textClass: "text-label-tertiary",
    isActive: true,
  },
  dialing: {
    label: "Dialing",
    color: "bg-accent-orange",
    textClass: "text-accent-orange",
    isActive: true,
  },
  in_progress: {
    label: "In progress",
    color: "bg-primary",
    textClass: "text-primary",
    isActive: true,
  },
  completed: {
    label: "Completed",
    color: "bg-accent-green",
    textClass: "text-accent-green",
    isActive: false,
  },
  partially_failed: {
    label: "Partially failed",
    color: "bg-accent-orange",
    textClass: "text-accent-orange",
    isActive: false,
  },
  failed: {
    label: "Failed",
    color: "bg-accent-red",
    textClass: "text-accent-red",
    isActive: false,
  },
  canceled: {
    label: "Canceled",
    color: "bg-label-tertiary",
    textClass: "text-label-tertiary",
    isActive: false,
  },
};

const UNKNOWN_STATUS: Omit<BatchStatusInfo, "label"> = {
  color: "bg-label-tertiary",
  textClass: "text-label-tertiary",
  isActive: false,
};

export function getBatchStatusInfo(status: BatchStatus): BatchStatusInfo {
  return BATCH_STATUS_CONFIG[status] ?? { label: status, ...UNKNOWN_STATUS };
}
