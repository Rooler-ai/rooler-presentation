import { GraduationCap, MapPin, Phone, Truck, Video, type LucideIcon } from "lucide-react";

import { InterviewStatus, InterviewType } from "@/shared/api/generated/models";
import { capitalize } from "@/shared/lib/format";

export interface InterviewTypeInfo {
  label: string;
  icon: LucideIcon;
}

/**
 * Kind of meeting → label + glyph for the header tile. `Partial` so the file
 * survives the backend adding new enum members on a regen (e.g. zoom /
 * google_meet) — unknown members fall back via {@link getInterviewTypeInfo}.
 */
export const INTERVIEW_TYPE_CONFIG: Partial<Record<InterviewType, InterviewTypeInfo>> = {
  [InterviewType.phone]: { label: "Phone", icon: Phone },
  [InterviewType.video]: { label: "Video", icon: Video },
  [InterviewType.in_person]: { label: "In person", icon: MapPin },
  [InterviewType.road_test]: { label: "Road test", icon: Truck },
  [InterviewType.orientation]: { label: "Orientation", icon: GraduationCap },
  [InterviewType.other]: { label: "Other", icon: Video },
  [InterviewType.zoom]: { label: "Zoom", icon: Video },
};

/**
 * Pre-staged labels/glyphs for meeting providers the backend may still add to
 * the `InterviewType` enum. They render correctly the moment a regen brings the
 * values in — no further frontend change needed. Keyed by string since they
 * aren't `InterviewType` members yet.
 */
const FUTURE_TYPE_CONFIG: Record<string, InterviewTypeInfo> = {
  google_meet: { label: "Google Meet", icon: Video },
};

/** "in_person" → "In person". */
function humanizeType(value: string): string {
  const spaced = value.replace(/_/g, " ");
  return capitalize(spaced);
}

/** Resolve label + glyph for any type, with a safe fallback for unknown members. */
export function getInterviewTypeInfo(type: InterviewType | string): InterviewTypeInfo {
  return (
    INTERVIEW_TYPE_CONFIG[type as InterviewType] ??
    FUTURE_TYPE_CONFIG[type] ?? { label: humanizeType(type), icon: Video }
  );
}

export interface InterviewStatusInfo {
  label: string;
  /** Accent hex — drives the header tint, rail and status pill. */
  color: string;
}

/** Lifecycle status → label + accent. Shared palette with the candidate view. */
export const INTERVIEW_STATUS_CONFIG: Record<InterviewStatus, InterviewStatusInfo> = {
  [InterviewStatus.scheduled]: { label: "Scheduled", color: "#6366f1" }, // indigo
  [InterviewStatus.completed]: { label: "Completed", color: "#10b981" }, // emerald
  [InterviewStatus.cancelled]: { label: "Cancelled", color: "#94a3b8" }, // slate
  [InterviewStatus.rescheduled]: { label: "Rescheduled", color: "#f59e0b" }, // amber
  [InterviewStatus.no_show]: { label: "No show", color: "#f43f5e" }, // rose
};

export const INTERVIEW_TYPE_OPTIONS = Object.values(InterviewType).map((value) => ({
  value,
  label: getInterviewTypeInfo(value).label,
}));

export const INTERVIEW_STATUS_OPTIONS = Object.values(InterviewStatus).map((value) => ({
  value,
  label: INTERVIEW_STATUS_CONFIG[value].label,
}));
