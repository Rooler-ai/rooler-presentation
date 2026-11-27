import type { SafetyRecordTab } from "@/entities/safety";
import { IconClipboard, IconFile06, IconPieChart01, IconSignal01 } from "@/shared/ui/icons";

/**
 * The inspection page's tabs (Figma 5985:72617) — the claim page's four, Main
 * first and the default (`useSafetyRecordTab`, `?tab=`).
 */
export const INSPECTION_DETAIL_TABS = [
  { value: "main", label: "Main", icon: IconPieChart01 },
  { value: "activity", label: "Activity", icon: IconSignal01 },
  { value: "tasks", label: "Tasks", icon: IconClipboard },
  { value: "documents", label: "Documents", icon: IconFile06 },
] as const satisfies readonly SafetyRecordTab<string>[];
