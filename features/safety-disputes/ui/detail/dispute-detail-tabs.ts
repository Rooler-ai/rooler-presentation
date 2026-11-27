import type { SafetyRecordTab } from "@/entities/safety";
import { IconFile06, IconPieChart01, IconSignal01 } from "@/shared/ui/icons";

/**
 * The dispute page's tabs (Figma 6258:103007), Main first and the default
 * (`useSafetyRecordTab`, `?tab=`); Activity and Documents as the claim page has
 * them.
 */
export const DISPUTE_DETAIL_TABS = [
  { value: "main", label: "Main", icon: IconPieChart01 },
  { value: "activity", label: "Activity", icon: IconSignal01 },
  { value: "documents", label: "Documents", icon: IconFile06 },
] as const satisfies readonly SafetyRecordTab<string>[];
