import type { CallStatus } from "./types";

export interface CallStatusInfo {
  label: string;
  /** Token bg class for the table's status dot (`TableStatusDot`) — agrees with `textClass`. */
  color: string;
  /** Text colour for an outline status pill ({@link CallStatusBadge}). */
  textClass: string;
  /** True while the call can still change — drives polling and the pill's colour. */
  isActive: boolean;
}

export const CALL_STATUS_CONFIG: Record<CallStatus, CallStatusInfo> = {
  queued: {
    label: "Queued",
    color: "bg-label-tertiary",
    textClass: "text-accent-orange",
    isActive: true,
  },
  ringing: {
    label: "Ringing",
    color: "bg-accent-orange",
    textClass: "text-accent-orange",
    isActive: true,
  },
  in_progress: {
    label: "In progress",
    color: "bg-accent-orange",
    textClass: "text-accent-orange",
    isActive: true,
  },
  ended: {
    label: "Ended",
    color: "bg-accent-green",
    textClass: "text-accent-green",
    isActive: false,
  },
  failed: {
    label: "Failed",
    color: "bg-accent-red",
    textClass: "text-accent-red",
    isActive: false,
  },
};

const UNKNOWN_STATUS: Omit<CallStatusInfo, "label"> = {
  color: "bg-label-tertiary",
  textClass: "text-label-tertiary",
  isActive: false,
};

/** Widened to `string`: `VoiceCallRead.status` arrives untyped from the API. */
export function getCallStatusInfo(status: string): CallStatusInfo {
  return CALL_STATUS_CONFIG[status as CallStatus] ?? { label: status, ...UNKNOWN_STATUS };
}
