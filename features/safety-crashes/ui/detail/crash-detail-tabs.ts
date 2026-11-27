import type { SafetyRecordTab } from "@/entities/safety";
import {
  IconClipboard,
  IconFile06,
  IconFolder,
  IconPieChart01,
  IconSignal01,
} from "@/shared/ui/icons";

/**
 * The crash page's tabs (Figma 6159:97064), Main first and the default
 * (`useSafetyRecordTab`, `?tab=`), then Crash file (a link to the crash file
 * page, FRONTEND-321 — not a tab of this page), Activity (since the backend
 * logs crash activity, BAC-496), Tasks and Documents — the frame's order.
 */
export const CRASH_DETAIL_TABS = [
  { value: "main", label: "Main", icon: IconPieChart01 },
  { value: "file", label: "Crash file", icon: IconFolder },
  { value: "activity", label: "Activity", icon: IconSignal01 },
  { value: "tasks", label: "Tasks", icon: IconClipboard },
  { value: "documents", label: "Documents", icon: IconFile06 },
] as const satisfies readonly SafetyRecordTab<string>[];

export type CrashDetailTab = (typeof CRASH_DETAIL_TABS)[number]["value"];
