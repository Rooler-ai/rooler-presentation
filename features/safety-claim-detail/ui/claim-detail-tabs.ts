import type { SafetyRecordTab } from "@/entities/safety";
import { IconClipboard, IconFile06, IconPieChart01, IconSignal01 } from "@/shared/ui/icons";

/**
 * The claim page's tabs (Figma 5874:93250; Main from 5928:96245), Main first
 * and the default (`useSafetyRecordTab`, `?tab=`).
 */
export const CLAIM_DETAIL_TABS = [
  { value: "main", label: "Main", icon: IconPieChart01 },
  { value: "activity", label: "Activity", icon: IconSignal01 },
  { value: "tasks", label: "Tasks", icon: IconClipboard },
  { value: "documents", label: "Documents", icon: IconFile06 },
] as const satisfies readonly SafetyRecordTab<string>[];
