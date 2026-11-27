import type { ComponentType, SVGProps } from "react";

import { InterviewStatus, InterviewType } from "@/shared/api/generated/models";
import {
  IconMarkerPin01,
  IconPhone,
  IconTruck01,
  IconUsers01,
  IconVideoRecorder,
} from "@/shared/ui/icons";

export interface InterviewTypeInfo {
  label: string;
  icon: ComponentType<SVGProps<SVGSVGElement>>;
}

export const INTERVIEW_TYPE_CONFIG: Record<InterviewType, InterviewTypeInfo> = {
  [InterviewType.phone]: { label: "Phone", icon: IconPhone },
  [InterviewType.video]: { label: "Video", icon: IconVideoRecorder },
  [InterviewType.zoom]: { label: "Zoom", icon: IconVideoRecorder },
  [InterviewType.in_person]: { label: "In person", icon: IconMarkerPin01 },
  [InterviewType.road_test]: { label: "Road test", icon: IconTruck01 },
  [InterviewType.orientation]: { label: "Orientation", icon: IconUsers01 },
  [InterviewType.other]: { label: "Other", icon: IconVideoRecorder },
};

export interface InterviewStatusInfo {
  label: string;
  /** Token text-color class — colors the status pill's label (Figma 2796:44686). */
  textClassName: string;
}

export const INTERVIEW_STATUS_CONFIG: Record<InterviewStatus, InterviewStatusInfo> = {
  [InterviewStatus.scheduled]: { label: "Scheduled", textClassName: "text-primary" },
  [InterviewStatus.completed]: { label: "Completed", textClassName: "text-accent-green" },
  [InterviewStatus.cancelled]: { label: "Cancelled", textClassName: "text-label-tertiary" },
  [InterviewStatus.rescheduled]: { label: "Rescheduled", textClassName: "text-accent-orange" },
  [InterviewStatus.no_show]: { label: "No show", textClassName: "text-status-red" },
};
