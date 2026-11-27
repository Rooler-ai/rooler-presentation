/**
 * Autonomous agents — scheduled runs (triggers) and the inbox they report to. The
 * generated DTOs under the feature's own names. Contract: docs/guides/ai-autonomy.md.
 */
import type {
  AiAutonomyListInboxParams,
  AiAutonomyListTriggersParams,
  InboxCounts,
  InboxItemRead,
  TriggerCreate,
  TriggerRead,
  TriggerRunRead,
  TriggerUpdate,
} from "@/shared/api/generated/models";

export type Trigger = TriggerRead;
export type TriggerCreateBody = TriggerCreate;
export type TriggerUpdateBody = TriggerUpdate;
export type TriggerRun = TriggerRunRead;
export type InboxItem = InboxItemRead;
export type InboxCountsRead = InboxCounts;
export type TriggersListParams = AiAutonomyListTriggersParams;
export type InboxListParams = AiAutonomyListInboxParams;

/** `active` · `paused` · `blocked` (`last_error` says why) · `expired` (renew for 30 more days). */
export type TriggerStatus = "active" | "paused" | "blocked" | "expired";
/** `notify` (a report) · `question` (answer in the conversation) · `review` (approve / reject). */
export type InboxKind = "notify" | "question" | "review";
